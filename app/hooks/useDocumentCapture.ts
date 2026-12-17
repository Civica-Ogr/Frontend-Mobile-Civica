import { useState } from 'react';
import { Platform } from 'react-native';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { SelectedMobileFile } from '../types';
import { MAX_UPLOAD_BYTES } from '../utils/demarchePresets';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
  'image/heif': '.heif',
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function getExtensionFromPath(pathOrName?: string | null): string {
  if (!pathOrName) return '';
  const clean = pathOrName.split('?')[0].split('#')[0];
  const lastSegment = clean.split('/').pop() || clean;
  const dotIdx = lastSegment.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === lastSegment.length - 1) return '';
  const ext = lastSegment.slice(dotIdx).toLowerCase();
  return /^\.[a-z0-9]{1,8}$/.test(ext) ? ext : '';
}

function normalizeMimeType(
  rawMime: string | null | undefined,
  fileName: string,
  uri: string,
  fallback: string
): string {
  const base = (rawMime || '').split(';')[0].trim().toLowerCase();
  const mapped =
    base === 'image/jpg' || base === 'image/pjpeg'
      ? 'image/jpeg'
      : base === 'image/x-png'
        ? 'image/png'
        : base;

  if (
    mapped.includes('/') &&
    !mapped.endsWith('/*') &&
    mapped !== 'application/octet-stream' &&
    mapped !== 'binary/octet-stream'
  ) {
    return mapped;
  }

  const ext = getExtensionFromPath(fileName) || getExtensionFromPath(uri);
  if (ext && EXT_TO_MIME[ext]) {
    return EXT_TO_MIME[ext];
  }

  return fallback;
}

function sanitizeFileName(
  rawName: string | null | undefined,
  uri: string,
  mimeType: string,
  prefix: string
): string {
  const rawSegment = (rawName || '').trim() || decodeURIComponent(uri.split('?')[0].split('/').pop() || '');
  const ascii = rawSegment
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const existingExt = getExtensionFromPath(ascii) || getExtensionFromPath(uri);
  const targetExt = existingExt || MIME_TO_EXT[mimeType] || '.jpg';
  const stem = existingExt && ascii.toLowerCase().endsWith(existingExt)
    ? ascii.slice(0, -existingExt.length)
    : ascii;
  const safeStem = (stem || `${prefix}-${Date.now()}`).slice(0, 80);

  return `${safeStem}${targetExt}`;
}

async function materializePickedFile(
  rawUri: string,
  safeName: string,
  reportedSize?: number
): Promise<{ uri: string; size?: number }> {
  if (Platform.OS === 'web') {
    return { uri: rawUri, size: reportedSize };
  }

  try {
    const baseCache = LegacyFileSystem.cacheDirectory;
    if (baseCache) {
      const piecesDir = `${baseCache.replace(/\/*$/, '')}/civica_pieces/`;
      await LegacyFileSystem.makeDirectoryAsync(piecesDir, { intermediates: true });
      const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName}`;
      const destUri = `${piecesDir}${uniqueName}`;
      await LegacyFileSystem.copyAsync({ from: rawUri, to: destUri });
      const info = await LegacyFileSystem.getInfoAsync(destUri);
      if (info.exists) {
        const fileSize = typeof info.size === 'number' && info.size > 0 ? info.size : reportedSize;
        return { uri: destUri, size: fileSize };
      }
    }
  } catch (copyErr) {
    console.warn('[CIVICA CAPTURE] Copie locale ignorée, utilisation URI source:', copyErr);
  }

  try {
    const fallbackInfo = await LegacyFileSystem.getInfoAsync(rawUri);
    if (fallbackInfo.exists && typeof fallbackInfo.size === 'number' && fallbackInfo.size > 0) {
      return { uri: rawUri, size: fallbackInfo.size };
    }
  } catch {
    // Ignore info lookup error on opaque content:// URIs
  }

  return { uri: rawUri, size: reportedSize };
}

export function useDocumentCapture() {
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const clearError = () => setCaptureError(null);

  const validateSize = (size?: number): boolean => {
    if (typeof size === 'number' && size > MAX_UPLOAD_BYTES) {
      setCaptureError('Le fichier dépasse la limite maximale autorisée de 20 Mo.');
      return false;
    }
    return true;
  };

  const pickFromCamera = async (): Promise<SelectedMobileFile | null> => {
    setCaptureError(null);
    setBusy(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setCaptureError(
          "L'autorisation d'accès à la caméra est nécessaire pour numériser votre pièce."
        );
        return null;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: false,
      });

      if (result.canceled || !result.assets?.[0]) {
        return null;
      }

      const asset = result.assets[0];
      if (!validateSize(asset.fileSize)) {
        return null;
      }

      const prelimName = asset.fileName || `scan-${Date.now()}.jpg`;
      const mimeType = normalizeMimeType(
        asset.mimeType,
        prelimName,
        asset.uri,
        'image/jpeg'
      );
      const fileName = sanitizeFileName(asset.fileName, asset.uri, mimeType, 'scan');
      const localFile = await materializePickedFile(
        asset.uri,
        fileName,
        asset.fileSize
      );
      if (!validateSize(localFile.size)) {
        return null;
      }

      return {
        uri: localFile.uri,
        name: fileName,
        mimeType,
        size: localFile.size,
        webFile: (asset as { file?: File }).file,
      };
    } catch {
      setCaptureError("Impossible d'ouvrir la caméra sur cet appareil.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const pickFromGallery = async (): Promise<SelectedMobileFile | null> => {
    setCaptureError(null);
    setBusy(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setCaptureError(
          "L'autorisation d'accès à votre galerie photo est requise pour importer une pièce."
        );
        return null;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: false,
      });

      if (result.canceled || !result.assets?.[0]) {
        return null;
      }

      const asset = result.assets[0];
      if (!validateSize(asset.fileSize)) {
        return null;
      }

      const prelimName = asset.fileName || `photo-${Date.now()}.jpg`;
      const mimeType = normalizeMimeType(
        asset.mimeType,
        prelimName,
        asset.uri,
        'image/jpeg'
      );
      const fileName = sanitizeFileName(asset.fileName, asset.uri, mimeType, 'photo');
      const localFile = await materializePickedFile(
        asset.uri,
        fileName,
        asset.fileSize
      );
      if (!validateSize(localFile.size)) {
        return null;
      }

      return {
        uri: localFile.uri,
        name: fileName,
        mimeType,
        size: localFile.size,
        webFile: (asset as { file?: File }).file,
      };
    } catch {
      setCaptureError("Impossible d'accéder à la galerie photo.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const pickDocument = async (): Promise<SelectedMobileFile | null> => {
    setCaptureError(null);
    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png', 'image/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.[0]) {
        return null;
      }

      const asset = result.assets[0];
      if (!validateSize(asset.size)) {
        return null;
      }

      const prelimName = asset.name || `document-${Date.now()}.pdf`;
      const mimeType = normalizeMimeType(
        asset.mimeType,
        prelimName,
        asset.uri,
        'application/pdf'
      );
      const fileName = sanitizeFileName(asset.name, asset.uri, mimeType, 'document');
      const localFile = await materializePickedFile(asset.uri, fileName, asset.size);
      if (!validateSize(localFile.size)) {
        return null;
      }

      return {
        uri: localFile.uri,
        name: fileName,
        mimeType,
        size: localFile.size,
        webFile: (asset as { file?: File }).file,
      };
    } catch {
      setCaptureError('Impossible de sélectionner ce document.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  return {
    busy,
    captureError,
    clearError,
    pickFromCamera,
    pickFromGallery,
    pickDocument,
  };
}

