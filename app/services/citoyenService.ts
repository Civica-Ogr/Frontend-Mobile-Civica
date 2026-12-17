import { Platform } from 'react-native';
import {
  File as ExpoFile,
  UploadTask,
  UploadType,
} from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import { getActiveApiBaseUrl } from '../config/apiConfig';
import {
  DepotDossierRequest,
  Dossier,
  PieceJustificative,
  SelectedMobileFile,
} from '../types';
import {
  apiClient,
  getAuthTokenFromClient,
  triggerUnauthorized,
} from './apiClient';

interface UploadError extends Error {
  status?: number;
}

function createUploadError(message: string, status?: number): UploadError {
  const err = new Error(message) as UploadError;
  if (typeof status === 'number') {
    err.status = status;
  }
  return err;
}

function parseJsonSafe(rawText?: string): unknown {
  if (!rawText) return null;
  try {
    return JSON.parse(rawText);
  } catch {
    return null;
  }
}

function normalizeUploadMime(mime?: string, name?: string): string {
  const clean = (mime || '').split(';')[0].trim().toLowerCase();
  const mapped =
    clean === 'image/jpg' || clean === 'image/pjpeg'
      ? 'image/jpeg'
      : clean === 'image/x-png'
        ? 'image/png'
        : clean;

  if (
    mapped.includes('/') &&
    !mapped.endsWith('/*') &&
    mapped !== 'application/octet-stream'
  ) {
    return mapped;
  }

  const lowerName = (name || '').toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.heic') || lowerName.endsWith('.heif')) {
    return 'image/heic';
  }
  return 'image/jpeg';
}

function normalizeUploadFilename(name?: string, mime?: string): string {
  const base = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const hasExt = /\.[a-z0-9]{1,8}$/i.test(base);
  if (hasExt && base) return base;

  const ext =
    mime === 'application/pdf'
      ? '.pdf'
      : mime === 'image/png'
        ? '.png'
        : mime === 'image/webp'
          ? '.webp'
          : mime === 'image/heic' || mime === 'image/heif'
            ? '.heic'
            : '.jpg';
  return `${base || `piece-${Date.now()}`}${ext}`;
}

function buildUploadFailureMessage(status: number, bodyText?: string): string {
  const parsed = parseJsonSafe(bodyText) as
    | { message?: string; error?: string; errors?: Record<string, string> }
    | null;

  if (parsed?.message) return parsed.message;
  if (parsed?.errors) {
    const first = Object.values(parsed.errors)[0];
    if (first) return first;
  }
  if (status === 413) {
    return 'Le fichier dépasse la taille maximale autorisée (20 Mo).';
  }
  if (status === 403) {
    return "Accès refusé pour téléverser une pièce sur ce dossier.";
  }
  if (status === 404) {
    return 'Dossier introuvable pour y joindre cette pièce.';
  }
  if (parsed?.error) return `${parsed.error} (${status})`;
  return `Erreur serveur lors du téléversement (${status}).`;
}

function handleHttpUploadResponse(status: number, bodyText?: string): PieceJustificative {
  if (status === 401) {
    triggerUnauthorized();
    throw createUploadError(
      'Votre session a expiré. Veuillez vous reconnecter.',
      401
    );
  }

  if (status < 200 || status >= 300) {
    throw createUploadError(
      buildUploadFailureMessage(status, bodyText),
      status
    );
  }

  const parsed = parseJsonSafe(bodyText);
  if (!parsed || typeof parsed !== 'object') {
    throw createUploadError(
      'Réponse serveur invalide après téléversement.',
      status
    );
  }
  return parsed as PieceJustificative;
}

async function prepareNativeUploadFile(
  uri: string,
  safeName: string
): Promise<{ uploadUri: string; cleanup?: () => Promise<void> }> {
  const expectedExt = safeName.slice(safeName.lastIndexOf('.')).toLowerCase();
  const cleanName = decodeURIComponent(uri.split('?')[0].split('/').pop() || '').toLowerCase();
  if (uri.startsWith('file://') && cleanName.endsWith(expectedExt)) {
    try {
      const info = await LegacyFileSystem.getInfoAsync(uri);
      if (info.exists) {
        return { uploadUri: uri };
      }
    } catch {
      // Try copying below
    }
  }

  try {
    const baseCache = LegacyFileSystem.cacheDirectory;
    if (baseCache) {
      const uploadDir = `${baseCache.replace(/\/*$/, '')}/civica_uploads/`;
      await LegacyFileSystem.makeDirectoryAsync(uploadDir, { intermediates: true });
      const tempUri = `${uploadDir}${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName}`;
      await LegacyFileSystem.copyAsync({ from: uri, to: tempUri });
      const info = await LegacyFileSystem.getInfoAsync(tempUri);
      if (info.exists) {
        return {
          uploadUri: tempUri,
          cleanup: async () => {
            try {
              await LegacyFileSystem.deleteAsync(tempUri, { idempotent: true });
            } catch {
              // Best effort cache cleanup
            }
          },
        };
      }
    }
  } catch (prepErr) {
    console.warn('[CIVICA UPLOAD] Préparation fichier local ignorée, utilisation URI source:', prepErr);
  }

  return { uploadUri: uri };
}

export const citoyenService = {
  deposerDossier: async (data: DepotDossierRequest): Promise<Dossier> => {
    const res = await apiClient.post<Dossier>('/api/citoyen/dossiers/depot', data);
    return res.data;
  },

  ajouterPiece: async (
    numeroSuivi: string,
    intitule: string,
    file: SelectedMobileFile
  ): Promise<PieceJustificative> => {
    const safeMime = normalizeUploadMime(file.mimeType, file.name);
    const safeName = normalizeUploadFilename(file.name, safeMime);
    const cleanIntitule = intitule?.trim() || safeName;

    const baseUrl = (
      apiClient.defaults.baseURL || getActiveApiBaseUrl()
    ).replace(/\/+$/, '');
    const url = `${baseUrl}/api/citoyen/dossiers/${encodeURIComponent(
      numeroSuivi.trim()
    )}/pieces`;

    const token = getAuthTokenFromClient();
    const defaultAuth = apiClient.defaults.headers.common?.Authorization;
    const authorizationHeader = token
      ? `Bearer ${token}`
      : typeof defaultAuth === 'string' && defaultAuth
        ? defaultAuth
        : undefined;

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (authorizationHeader) {
      headers.Authorization = authorizationHeader;
    }

    if (Platform.OS === 'web') {
      const formData = new FormData();
      if (file.webFile) {
        formData.append('file', file.webFile, safeName);
      } else {
        const blobRes = await fetch(file.uri);
        const blob = await blobRes.blob();
        formData.append('file', blob, safeName);
      }
      formData.append('intitule', cleanIntitule);

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
      });

      const text = await response.text();
      return handleHttpUploadResponse(response.status, text);
    }

    let tempCleanup: (() => Promise<void>) | undefined;
    let lastError: unknown = null;

    try {
      const prepared = await prepareNativeUploadFile(file.uri, safeName);
      tempCleanup = prepared.cleanup;
      const effectiveUri = prepared.uploadUri;

      // 1) Méthode native prioritaire : expo-file-system/legacy uploadAsync (multipart OkHttp / NSURLSession)
      if (effectiveUri.startsWith('file://')) {
        try {
          const legacyResult = await LegacyFileSystem.uploadAsync(url, effectiveUri, {
            httpMethod: 'POST',
            uploadType: LegacyFileSystem.FileSystemUploadType.MULTIPART,
            fieldName: 'file',
            mimeType: safeMime,
            parameters: {
              intitule: cleanIntitule,
            },
            headers,
            sessionType: LegacyFileSystem.FileSystemSessionType.FOREGROUND,
          });
          return handleHttpUploadResponse(legacyResult.status, legacyResult.body);
        } catch (err) {
          if ((err as UploadError)?.status !== undefined) {
            throw err;
          }
          lastError = err;
          console.warn('[CIVICA UPLOAD] Echec Legacy uploadAsync, repli sur UploadTask:', err);
        }
      }

      // 2) Repli natif SDK 58 : UploadTask (supporte également content:// si copie impossible)
      try {
        const task = new UploadTask(new ExpoFile(effectiveUri), url, {
          httpMethod: 'POST',
          uploadType: UploadType.MULTIPART,
          fieldName: 'file',
          mimeType: safeMime,
          parameters: {
            intitule: cleanIntitule,
          },
          headers,
          sessionType: 'foreground',
        });
        const result = await task.uploadAsync();
        return handleHttpUploadResponse(result.status, result.body);
      } catch (err) {
        if ((err as UploadError)?.status !== undefined) {
          throw err;
        }
        lastError = err;
        console.warn('[CIVICA UPLOAD] Echec UploadTask, repli sur fetch FormData:', err);
      }

      // 3) Dernier repli : FormData React Native via fetch
      try {
        const formData = new FormData();
        formData.append('intitule', cleanIntitule);
        formData.append('file', {
          uri: effectiveUri,
          name: safeName,
          type: safeMime,
        } as unknown as Blob);

        const response = await fetch(url, {
          method: 'POST',
          headers,
          body: formData,
        });

        const text = await response.text();
        return handleHttpUploadResponse(response.status, text);
      } catch (fetchErr) {
        console.warn('[CIVICA UPLOAD] Echec fetch FormData:', fetchErr);
        throw fetchErr instanceof Error
          ? fetchErr
          : lastError instanceof Error
            ? lastError
            : createUploadError("Échec de l'envoi de la pièce justificative.");
      }
    } finally {
      if (tempCleanup) {
        await tempCleanup();
      }
    }
  },

  suivreDossierPublic: async (numeroSuivi: string): Promise<Dossier> => {
    const res = await apiClient.get<Dossier>(
      `/api/citoyen/dossiers/suivi/${encodeURIComponent(numeroSuivi.trim())}`
    );
    return res.data;
  },

  getMesDossiers: async (): Promise<Dossier[]> => {
    const res = await apiClient.get<Dossier[]>('/api/citoyen/dossiers');
    return res.data;
  },
};

