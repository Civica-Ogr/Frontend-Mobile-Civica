import React from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../constants/theme';
import { useDocumentCapture } from '../hooks/useDocumentCapture';
import { SelectedMobileFile } from '../types';
import { formatFileSize } from '../utils/formatters';
import { InfoBanner } from './InfoBanner';

interface PieceUploadCardProps {
  intitule: string;
  description?: string;
  obligatoire?: boolean;
  selectedFile?: SelectedMobileFile | null;
  editableIntitule?: boolean;
  onChangeIntitule?: (val: string) => void;
  onSelectFile: (file: SelectedMobileFile) => void;
  onRemoveFile?: () => void;
  disabled?: boolean;
}

export const PieceUploadCard: React.FC<PieceUploadCardProps> = ({
  intitule,
  description = 'Photo nette ou fichier PDF (max 20 Mo)',
  obligatoire = false,
  selectedFile = null,
  editableIntitule = false,
  onChangeIntitule,
  onSelectFile,
  onRemoveFile,
  disabled = false,
}) => {
  const {
    busy,
    captureError,
    pickFromCamera,
    pickFromGallery,
    pickDocument,
  } = useDocumentCapture();

  const handleAction = async (
    picker: () => Promise<SelectedMobileFile | null>
  ) => {
    if (disabled || busy) return;
    const picked = await picker();
    if (picked) {
      onSelectFile(picked);
    }
  };

  const isImage = selectedFile?.mimeType?.startsWith('image/');

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          {editableIntitule ? (
            <TextInput
              value={intitule}
              onChangeText={onChangeIntitule}
              placeholder="Intitulé de la pièce (ex : Quittance de timbre)"
              placeholderTextColor={COLORS.slate400}
              editable={!disabled}
              style={styles.intituleInput}
            />
          ) : (
            <Text style={styles.title}>
              {intitule}
              {obligatoire ? <Text style={styles.required}> *</Text> : null}
            </Text>
          )}
          <Text style={styles.subtitle}>{description}</Text>
        </View>
        {selectedFile ? (
          <View style={styles.readyBadge}>
            <Ionicons name="checkmark-circle" size={13} color={COLORS.emerald700} />
            <Text style={styles.readyText}>Prêt</Text>
          </View>
        ) : null}
      </View>

      {selectedFile ? (
        <View style={styles.previewBox}>
          <View style={styles.previewLeft}>
            {isImage ? (
              <Image source={{ uri: selectedFile.uri }} style={styles.thumb} />
            ) : (
              <View style={styles.docThumb}>
                <Ionicons name="document-text" size={22} color={COLORS.navy900} />
              </View>
            )}
            <View style={styles.fileMeta}>
              <Text style={styles.fileName} numberOfLines={1}>
                {selectedFile.name}
              </Text>
              <Text style={styles.fileSize}>
                {selectedFile.size ? formatFileSize(selectedFile.size) : 'Fichier prêt'}
              </Text>
            </View>
          </View>
          {!disabled && onRemoveFile ? (
            <TouchableOpacity
              onPress={onRemoveFile}
              style={styles.removeBtn}
              accessibilityLabel="Retirer cette pièce"
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.rose600} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <View style={styles.actionsGrid}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.cameraBtn, (disabled || busy) && styles.disabledBtn]}
            onPress={() => handleAction(pickFromCamera)}
            disabled={disabled || busy}
          >
            {busy ? (
              <ActivityIndicator size="small" color={COLORS.navy900} />
            ) : (
              <Ionicons name="camera-outline" size={18} color={COLORS.navy900} />
            )}
            <Text style={styles.cameraBtnText}>Scanner</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, (disabled || busy) && styles.disabledBtn]}
            onPress={() => handleAction(pickFromGallery)}
            disabled={disabled || busy}
          >
            <Ionicons name="images-outline" size={18} color={COLORS.slate700} />
            <Text style={styles.actionBtnText}>Galerie</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, (disabled || busy) && styles.disabledBtn]}
            onPress={() => handleAction(pickDocument)}
            disabled={disabled || busy}
          >
            <Ionicons name="document-attach-outline" size={18} color={COLORS.slate700} />
            <Text style={styles.actionBtnText}>PDF / Doc</Text>
          </TouchableOpacity>
        </View>
      )}

      {captureError ? <InfoBanner variant="error" message={captureError} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 14,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  headerTextCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.slate900,
    lineHeight: 18,
  },
  required: {
    color: COLORS.rose600,
  },
  subtitle: {
    fontSize: 11.5,
    color: COLORS.slate500,
  },
  intituleInput: {
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.slate900,
    backgroundColor: COLORS.slate50,
    marginBottom: 4,
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.emerald50,
    borderWidth: 1,
    borderColor: COLORS.emerald100,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  readyText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.emerald700,
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    backgroundColor: COLORS.slate50,
  },
  cameraBtn: {
    backgroundColor: COLORS.blue50,
    borderColor: COLORS.blue100,
  },
  cameraBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy900,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.slate700,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  previewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: RADIUS.md,
    padding: 10,
    gap: 10,
  },
  previewLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.slate200,
  },
  docThumb: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileMeta: {
    flex: 1,
    gap: 2,
  },
  fileName: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.slate800,
  },
  fileSize: {
    fontSize: 11,
    color: COLORS.slate500,
  },
  removeBtn: {
    padding: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.rose50,
  },
});

