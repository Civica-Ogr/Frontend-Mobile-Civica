import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../constants/theme';
import { StatutDossier, StatutPaiement, StatutPiece } from '../types';

interface StatusBadgeProps {
  statut: StatutDossier | StatutPiece | StatutPaiement | string;
  size?: 'sm' | 'md' | 'lg';
}

interface StatusStyle {
  label: string;
  bg: string;
  border: string;
  text: string;
  icon: keyof typeof Ionicons.glyphMap;
}

function getStatusConfig(statut: string): StatusStyle {
  switch (statut) {
    case 'SOUMIS':
      return {
        label: 'Soumis',
        bg: COLORS.blue50,
        border: COLORS.blue100,
        text: COLORS.navy900,
        icon: 'time-outline',
      };
    case 'EN_VERIFICATION':
      return {
        label: 'En vérification',
        bg: COLORS.sky50,
        border: COLORS.sky100,
        text: COLORS.sky700,
        icon: 'search-outline',
      };
    case 'TRANSFERE':
      return {
        label: 'Transféré',
        bg: COLORS.amber50,
        border: COLORS.amber100,
        text: COLORS.amber600,
        icon: 'swap-horizontal-outline',
      };
    case 'VALIDE':
      return {
        label: 'Validé',
        bg: COLORS.emerald50,
        border: COLORS.emerald100,
        text: COLORS.emerald700,
        icon: 'checkmark-circle-outline',
      };
    case 'REJETE':
      return {
        label: 'Rejeté',
        bg: COLORS.rose50,
        border: COLORS.rose100,
        text: COLORS.rose700,
        icon: 'alert-circle-outline',
      };
    case 'RETIRE':
      return {
        label: 'Retiré',
        bg: COLORS.slate100,
        border: COLORS.slate300,
        text: COLORS.slate700,
        icon: 'document-text-outline',
      };
    case 'BROUILLON':
      return {
        label: 'Brouillon',
        bg: COLORS.slate100,
        border: COLORS.slate200,
        text: COLORS.slate600,
        icon: 'create-outline',
      };
    case 'EN_ATTENTE':
      return {
        label: 'En attente',
        bg: COLORS.slate50,
        border: COLORS.slate200,
        text: COLORS.slate600,
        icon: 'hourglass-outline',
      };
    case 'CONFORME':
      return {
        label: 'Conforme',
        bg: COLORS.emerald50,
        border: COLORS.emerald100,
        text: COLORS.emerald700,
        icon: 'shield-checkmark-outline',
      };
    case 'NON_CONFORME':
      return {
        label: 'Non conforme',
        bg: COLORS.rose50,
        border: COLORS.rose100,
        text: COLORS.rose700,
        icon: 'close-circle-outline',
      };
    case 'CONFIRME':
      return {
        label: 'Confirmé',
        bg: COLORS.emerald50,
        border: COLORS.emerald100,
        text: COLORS.emerald700,
        icon: 'checkmark-done-circle-outline',
      };
    case 'ECHOUE':
      return {
        label: 'Échoué',
        bg: COLORS.rose50,
        border: COLORS.rose100,
        text: COLORS.rose700,
        icon: 'close-circle-outline',
      };
    default:
      return {
        label: statut,
        bg: COLORS.slate100,
        border: COLORS.slate200,
        text: COLORS.slate700,
        icon: 'information-circle-outline',
      };
  }
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ statut, size = 'md' }) => {
  const cfg = getStatusConfig(statut);
  const iconSize = size === 'sm' ? 12 : size === 'lg' ? 16 : 13;

  return (
    <View
      style={[
        styles.pill,
        size === 'sm' && styles.pillSm,
        size === 'lg' && styles.pillLg,
        { backgroundColor: cfg.bg, borderColor: cfg.border },
      ]}
    >
      <Ionicons name={cfg.icon} size={iconSize} color={cfg.text} />
      <Text
        style={[
          styles.label,
          size === 'sm' && styles.labelSm,
          size === 'lg' && styles.labelLg,
          { color: cfg.text },
        ]}
        numberOfLines={1}
      >
        {cfg.label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  pillSm: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  pillLg: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  labelSm: {
    fontSize: 11,
  },
  labelLg: {
    fontSize: 13,
    fontWeight: '700',
  },
});

