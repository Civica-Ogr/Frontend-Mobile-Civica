import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { Dossier } from '../types';
import { formatDateShort } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';

interface DossierCardProps {
  dossier: Dossier;
  onPress: () => void;
  onPressPay?: () => void;
}

export const DossierCard: React.FC<DossierCardProps> = ({
  dossier,
  onPress,
  onPressPay,
}) => {
  const isUrgent = dossier.priorite === 'URGENTE';

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[styles.card, SHADOWS.card]}
    >
      <View style={styles.topRow}>
        <View style={styles.trackingPill}>
          <Text style={styles.trackingText}>{dossier.numeroSuivi}</Text>
        </View>
        <StatusBadge statut={dossier.statut} size="sm" />
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {dossier.demarcheTitre}
      </Text>

      <View style={styles.metaList}>
        <View style={styles.metaItem}>
          <Ionicons name="business-outline" size={14} color={COLORS.slate500} />
          <Text style={styles.metaText} numberOfLines={1}>
            {dossier.serviceCourantNom || 'Orientation automatique en attente'}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="calendar-outline" size={14} color={COLORS.slate500} />
            <Text style={styles.metaText}>
              Déposé le {formatDateShort(dossier.createdAt)}
            </Text>
          </View>
          {isUrgent ? (
            <View style={styles.urgentBadge}>
              <Ionicons name="flash" size={11} color={COLORS.amber600} />
              <Text style={styles.urgentText}>Urgente</Text>
            </View>
          ) : null}
        </View>
      </View>

      {dossier.motifRejet ? (
        <View style={styles.rejectSnippet}>
          <Text style={styles.rejectText} numberOfLines={2}>
            Motif : {dossier.motifRejet}
          </Text>
        </View>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.piecesInfo}>
          <Ionicons name="attach-outline" size={14} color={COLORS.slate400} />
          <Text style={styles.piecesText}>
            {dossier.pieces?.length || 0} pièce(s)
          </Text>
        </View>

        <View style={styles.actionsRow}>
          {onPressPay ? (
            <TouchableOpacity
              onPress={onPressPay}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.payLink}
            >
              <Ionicons name="card-outline" size={14} color={COLORS.emerald700} />
              <Text style={styles.payLinkText}>Paiement</Text>
            </TouchableOpacity>
          ) : null}
          <View style={styles.detailLink}>
            <Text style={styles.detailLinkText}>Suivi</Text>
            <Ionicons name="chevron-forward" size={14} color={COLORS.navy900} />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 15,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  trackingPill: {
    backgroundColor: COLORS.blue50,
    borderWidth: 1,
    borderColor: COLORS.blue100,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    flexShrink: 1,
  },
  trackingText: {
    fontFamily: 'monospace',
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.navy900,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.slate900,
    lineHeight: 20,
  },
  metaList: {
    gap: 5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.slate500,
    flexShrink: 1,
  },
  urgentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.amber50,
    borderWidth: 1,
    borderColor: COLORS.amber100,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  urgentText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.amber600,
  },
  rejectSnippet: {
    backgroundColor: COLORS.rose50,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.rose100,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  rejectText: {
    fontSize: 11.5,
    color: COLORS.rose700,
    fontWeight: '500',
  },
  footer: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  piecesInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  piecesText: {
    fontSize: 11.5,
    color: COLORS.slate500,
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  payLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  payLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.emerald700,
  },
  detailLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  detailLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy900,
  },
});

