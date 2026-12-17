import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../constants/theme';

type BannerVariant = 'error' | 'success' | 'warning' | 'info';

interface InfoBannerProps {
  variant?: BannerVariant;
  title?: string;
  message: string;
}

const VARIANT_MAP: Record<
  BannerVariant,
  { bg: string; border: string; text: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  error: {
    bg: COLORS.rose50,
    border: COLORS.rose100,
    text: COLORS.rose700,
    icon: 'alert-circle',
  },
  success: {
    bg: COLORS.emerald50,
    border: COLORS.emerald100,
    text: COLORS.emerald700,
    icon: 'checkmark-circle',
  },
  warning: {
    bg: COLORS.amber50,
    border: COLORS.amber100,
    text: COLORS.amber600,
    icon: 'warning',
  },
  info: {
    bg: COLORS.blue50,
    border: COLORS.blue100,
    text: COLORS.navy900,
    icon: 'information-circle',
  },
};

export const InfoBanner: React.FC<InfoBannerProps> = ({
  variant = 'info',
  title,
  message,
}) => {
  const cfg = VARIANT_MAP[variant];

  return (
    <View style={[styles.box, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
      <Ionicons name={cfg.icon} size={18} color={cfg.text} style={styles.icon} />
      <View style={styles.content}>
        {title ? <Text style={[styles.title, { color: cfg.text }]}>{title}</Text> : null}
        <Text style={[styles.message, { color: cfg.text }]}>{message}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  icon: {
    marginTop: 1,
  },
  content: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  message: {
    fontSize: 12.5,
    lineHeight: 18,
  },
});

