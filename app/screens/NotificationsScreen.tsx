import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { InfoBanner } from '../components/InfoBanner';
import { LoadingView } from '../components/LoadingView';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { citoyenService } from '../services/citoyenService';
import { extractApiErrorMessage, formatDateTime } from '../utils/formatters';
import { storage } from '../utils/storage';

type NotifNavProp = NativeStackNavigationProp<RootStackParamList, 'Notifications'>;

interface ActivityAlert {
  alertId: string;
  numeroSuivi: string;
  demarcheTitre: string;
  action: string;
  commentaire?: string;
  serviceNom?: string;
  timestamp: string;
}

function getAlertVisual(action: string): {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
} {
  switch (action) {
    case 'DEPOT_DOSSIER':
      return {
        title: 'Dossier enregistré',
        icon: 'paper-plane-outline',
        color: COLORS.blue600,
        bg: COLORS.blue50,
      };
    case 'PRISE_EN_CHARGE':
      return {
        title: 'Prise en charge par un service',
        icon: 'person-outline',
        color: COLORS.sky700,
        bg: COLORS.sky50,
      };
    case 'TRANSFERT_INTER_SERVICE':
      return {
        title: 'Transfert inter-services',
        icon: 'swap-horizontal-outline',
        color: COLORS.amber600,
        bg: COLORS.amber50,
      };
    case 'VALIDATION':
      return {
        title: 'Dossier validé !',
        icon: 'checkmark-circle',
        color: COLORS.emerald600,
        bg: COLORS.emerald50,
      };
    case 'REJET':
      return {
        title: 'Action requise — Rejet',
        icon: 'alert-circle',
        color: COLORS.rose600,
        bg: COLORS.rose50,
      };
    case 'RETRAIT':
      return {
        title: 'Document retiré / clôturé',
        icon: 'archive-outline',
        color: COLORS.emerald700,
        bg: COLORS.emerald50,
      };
    case 'PAIEMENT_CONFIRME':
      return {
        title: 'Paiement confirmé',
        icon: 'receipt-outline',
        color: COLORS.emerald600,
        bg: COLORS.emerald50,
      };
    case 'PAIEMENT_ECHOUE':
      return {
        title: 'Échec de paiement',
        icon: 'warning-outline',
        color: COLORS.rose600,
        bg: COLORS.rose50,
      };
    default:
      return {
        title: action,
        icon: 'notifications-outline',
        color: COLORS.navy900,
        bg: COLORS.blue50,
      };
  }
}

export const NotificationsScreen: React.FC = () => {
  const navigation = useNavigation<NotifNavProp>();
  const { isAuthenticated } = useAuth();

  const [alerts, setAlerts] = useState<ActivityAlert[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadActivities = useCallback(
    async (silent = false) => {
      if (!isAuthenticated) {
        setAlerts([]);
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      try {
        const [dossiers, storedRead] = await Promise.all([
          citoyenService.getMesDossiers(),
          storage.getReadAlertIds(),
        ]);

        const items: ActivityAlert[] = [];
        for (const d of dossiers) {
          for (const h of d.historiques || []) {
            items.push({
              alertId: `${d.numeroSuivi}::${h.id}`,
              numeroSuivi: d.numeroSuivi,
              demarcheTitre: d.demarcheTitre,
              action: h.actionEffectuee,
              commentaire: h.commentaire,
              serviceNom: h.serviceCibleNom || h.serviceSourceNom,
              timestamp: h.timestamp,
            });
          }
        }

        items.sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );

        setAlerts(items);
        setReadIds(new Set(storedRead));
      } catch (err) {
        setError(
          extractApiErrorMessage(err, 'Impossible de récupérer votre fil d’activité.')
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated]
  );

  useFocusEffect(
    useCallback(() => {
      loadActivities(alerts.length > 0);
    }, [loadActivities, alerts.length])
  );

  const unreadCount = useMemo(
    () => alerts.filter((a) => !readIds.has(a.alertId)).length,
    [alerts, readIds]
  );

  const handleOpenAlert = async (item: ActivityAlert) => {
    if (!readIds.has(item.alertId)) {
      const next = new Set(readIds);
      next.add(item.alertId);
      setReadIds(next);
      await storage.markAlertIdsRead([item.alertId]);
    }
    navigation.navigate('DossierDetail', { numeroSuivi: item.numeroSuivi });
  };

  const handleMarkAllRead = async () => {
    const allIds = alerts.map((a) => a.alertId);
    setReadIds(new Set(allIds));
    await storage.markAlertIdsRead(allIds);
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.authWrap}>
        <InfoBanner
          variant="info"
          title="Connexion requise"
          message="Connectez-vous pour suivre l’historique d’activité de tous vos dossiers."
        />
        <TouchableOpacity
          style={styles.loginBtn}
          onPress={() => navigation.navigate('Login', { redirectTo: 'Notifications' })}
        >
          <Ionicons name="log-in-outline" size={18} color={COLORS.white} />
          <Text style={styles.loginBtnText}>Se connecter</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading && alerts.length === 0) {
    return <LoadingView message="Chargement de vos activités..." />;
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={alerts}
        keyExtractor={(item) => item.alertId}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadActivities(true);
            }}
            tintColor={COLORS.navy900}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.headerRow}>
              <Text style={styles.headerSummary}>
                {unreadCount > 0
                  ? `${unreadCount} événement${unreadCount > 1 ? 's' : ''} non lu${unreadCount > 1 ? 's' : ''}`
                  : 'Tout est à jour'}
              </Text>
              {unreadCount > 0 ? (
                <TouchableOpacity onPress={handleMarkAllRead}>
                  <Text style={styles.markAllText}>Tout marquer lu</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {error ? <InfoBanner variant="error" message={error} /> : null}
          </View>
        }
        renderItem={({ item }) => {
          const visual = getAlertVisual(item.action);
          const unread = !readIds.has(item.alertId);
          return (
            <TouchableOpacity
              style={[
                styles.card,
                SHADOWS.card,
                unread && styles.cardUnread,
              ]}
              onPress={() => handleOpenAlert(item)}
              activeOpacity={0.85}
            >
              <View style={[styles.iconWrap, { backgroundColor: visual.bg }]}>
                <Ionicons name={visual.icon} size={20} color={visual.color} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={styles.titleRow}>
                  <Text style={styles.alertTitle}>{visual.title}</Text>
                  {unread ? <View style={styles.unreadDot} /> : null}
                </View>
                <Text style={styles.alertSub} numberOfLines={1}>
                  {item.demarcheTitre} · {item.numeroSuivi}
                </Text>
                {item.commentaire ? (
                  <Text style={styles.alertComment} numberOfLines={2}>
                    {item.commentaire}
                  </Text>
                ) : null}
                <Text style={styles.alertTime}>
                  {formatDateTime(item.timestamp)}
                  {item.serviceNom ? ` · ${item.serviceNom}` : ''}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={[styles.emptyCard, SHADOWS.card]}>
            <Ionicons name="notifications-off-outline" size={34} color={COLORS.slate400} />
            <Text style={styles.emptyTitle}>Aucune activité enregistrée</Text>
            <Text style={styles.emptySub}>
              Les validations, paiements et changements d’étape de vos dossiers s’afficheront ici automatiquement.
            </Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.slate50,
  },
  authWrap: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    gap: 14,
    backgroundColor: COLORS.slate50,
  },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy900,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
  },
  loginBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  headerBlock: {
    gap: 10,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSummary: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.slate700,
  },
  markAllText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.blue700,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    marginBottom: 10,
  },
  cardUnread: {
    borderColor: COLORS.blue600,
    backgroundColor: '#f8fbff',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  alertTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.blue600,
  },
  alertSub: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy900,
  },
  alertComment: {
    fontSize: 12,
    color: COLORS.slate600,
    lineHeight: 17,
  },
  alertTime: {
    fontSize: 11,
    color: COLORS.slate500,
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.slate800,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.slate500,
    textAlign: 'center',
    lineHeight: 19,
  },
});

