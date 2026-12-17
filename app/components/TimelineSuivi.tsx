import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../constants/theme';
import { HistoriqueDossier } from '../types';
import { formatDateTime } from '../utils/formatters';

interface TimelineSuiviProps {
  historiques: HistoriqueDossier[];
}

function getActionMeta(action: string): {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
} {
  switch (action) {
    case 'DEPOT_DOSSIER':
      return {
        title: 'Dossier déposé par le citoyen',
        icon: 'paper-plane-outline',
        color: COLORS.blue600,
      };
    case 'PRISE_EN_CHARGE':
      return {
        title: "Prise en charge par l'agent instructeur",
        icon: 'person-outline',
        color: COLORS.sky700,
      };
    case 'TRANSFERT_INTER_SERVICE':
      return {
        title: 'Transfert vers un autre service compétent',
        icon: 'swap-horizontal-outline',
        color: COLORS.amber600,
      };
    case 'VALIDATION':
      return {
        title: 'Dossier validé et certifié conforme',
        icon: 'checkmark-circle-outline',
        color: COLORS.emerald600,
      };
    case 'REJET':
      return {
        title: 'Dossier rejeté',
        icon: 'alert-circle-outline',
        color: COLORS.rose600,
      };
    case 'RETRAIT':
      return {
        title: 'Document officiel retiré',
        icon: 'document-text-outline',
        color: COLORS.slate700,
      };
    case 'PAIEMENT_CONFIRME':
      return {
        title: 'Paiement des droits légaux confirmé',
        icon: 'receipt-outline',
        color: COLORS.emerald700,
      };
    case 'PAIEMENT_ECHOUE':
      return {
        title: 'Tentative de paiement échouée',
        icon: 'card-outline',
        color: COLORS.rose600,
      };
    default:
      return {
        title: action,
        icon: 'time-outline',
        color: COLORS.slate500,
      };
  }
}

export const TimelineSuivi: React.FC<TimelineSuiviProps> = ({ historiques }) => {
  if (!historiques || historiques.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Ionicons name="time-outline" size={24} color={COLORS.slate400} />
        <Text style={styles.emptyText}>
          Aucun événement d'instruction enregistré pour ce dossier.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {historiques.map((item, idx) => {
        const isLatest = idx === 0;
        const isLast = idx === historiques.length - 1;
        const meta = getActionMeta(item.actionEffectuee);
        const isRejection = item.nouveauStatut === 'REJETE';

        return (
          <View key={item.id || idx} style={styles.row}>
            <View style={styles.railCol}>
              <View
                style={[
                  styles.dot,
                  {
                    borderColor: isLatest ? meta.color : COLORS.slate300,
                    backgroundColor: isLatest ? COLORS.white : COLORS.slate50,
                  },
                ]}
              >
                <Ionicons name={meta.icon} size={14} color={meta.color} />
              </View>
              {!isLast ? <View style={styles.line} /> : null}
            </View>

            <View
              style={[
                styles.card,
                isLatest ? styles.cardLatest : styles.cardDefault,
              ]}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{meta.title}</Text>
                <Text style={styles.timestamp}>{formatDateTime(item.timestamp)}</Text>
              </View>

              <View style={styles.actorRow}>
                <Text style={styles.actorText}>
                  Acteur : {item.agentNom || 'Système CIVICA'}
                </Text>
                {item.serviceCibleNom ? (
                  <View style={styles.destBadge}>
                    <Text style={styles.destText}>
                      Service : {item.serviceCibleNom}
                    </Text>
                  </View>
                ) : null}
              </View>

              {item.commentaire ? (
                <View
                  style={[
                    styles.commentBox,
                    isRejection ? styles.commentReject : styles.commentNormal,
                  ]}
                >
                  <Text
                    style={[
                      styles.commentText,
                      isRejection && styles.commentRejectText,
                    ]}
                  >
                    <Text style={styles.commentLabel}>Observation : </Text>
                    {item.commentaire}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  emptyText: {
    fontSize: 12.5,
    color: COLORS.slate500,
    textAlign: 'center',
  },
  list: {
    gap: 0,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  railCol: {
    alignItems: 'center',
    width: 28,
  },
  dot: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  line: {
    flex: 1,
    width: 2,
    backgroundColor: COLORS.slate200,
    marginVertical: 2,
  },
  card: {
    flex: 1,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
    gap: 6,
  },
  cardLatest: {
    backgroundColor: COLORS.blue50,
    borderColor: COLORS.blue100,
  },
  cardDefault: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.slate200,
  },
  cardHeader: {
    gap: 2,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.slate900,
  },
  timestamp: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: COLORS.slate500,
  },
  actorRow: {
    gap: 5,
  },
  actorText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.slate700,
  },
  destBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.amber50,
    borderWidth: 1,
    borderColor: COLORS.amber100,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  destText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.amber600,
  },
  commentBox: {
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    padding: 9,
    marginTop: 2,
  },
  commentNormal: {
    backgroundColor: COLORS.slate50,
    borderColor: COLORS.slate200,
  },
  commentReject: {
    backgroundColor: COLORS.rose50,
    borderColor: COLORS.rose100,
  },
  commentLabel: {
    fontWeight: '700',
  },
  commentText: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.slate700,
  },
  commentRejectText: {
    color: COLORS.rose700,
  },
});
