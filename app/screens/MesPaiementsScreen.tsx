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
import { exportReceiptDocument } from '../components/PaymentPanel';
import { PaymentMethodIcon } from '../components/PaymentMethodIcon';
import { StatusBadge } from '../components/StatusBadge';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { financeService } from '../services/financeService';
import { Paiement } from '../types';
import { formatModePaiementLabel } from '../utils/demarchePresets';
import {
  extractApiErrorMessage,
  formatDateTime,
  formatXaf,
} from '../utils/formatters';

type PaiementsNavProp = NativeStackNavigationProp<RootStackParamList, 'MesPaiements'>;

export const MesPaiementsScreen: React.FC = () => {
  const navigation = useNavigation<PaiementsNavProp>();
  const { isAuthenticated } = useAuth();

  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const loadPaiements = useCallback(
    async (silent = false) => {
      if (!isAuthenticated) {
        setPaiements([]);
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      try {
        const list = await financeService.getMesPaiements();
        const sorted = [...list].sort(
          (a, b) =>
            new Date(b.confirmedAt || b.createdAt).getTime() -
            new Date(a.confirmedAt || a.createdAt).getTime()
        );
        setPaiements(sorted);
      } catch (err) {
        setError(
          extractApiErrorMessage(err, 'Impossible de charger votre historique de paiements.')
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
      loadPaiements(paiements.length > 0);
    }, [loadPaiements, paiements.length])
  );

  const totals = useMemo(() => {
    const confirmed = paiements.filter((p) => p.statut === 'CONFIRME');
    const sum = confirmed.reduce((acc, p) => acc + (p.montantTotal || 0), 0);
    return { countConfirmed: confirmed.length, sumConfirmed: sum };
  }, [paiements]);

  const handleExportReceipt = async (p: Paiement) => {
    setExportError(null);
    try {
      await exportReceiptDocument(p);
    } catch {
      setExportError("Impossible d'exporter cette quittance sur cet appareil.");
    }
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.authWrap}>
        <InfoBanner
          variant="info"
          title="Connexion requise"
          message="Connectez-vous à votre compte citoyen pour consulter vos quittances et règlements officiels."
        />
        <TouchableOpacity
          style={styles.loginBtn}
          onPress={() => navigation.navigate('Login', { redirectTo: 'MesPaiements' })}
        >
          <Ionicons name="log-in-outline" size={18} color={COLORS.white} />
          <Text style={styles.loginBtnText}>Se connecter</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading && paiements.length === 0) {
    return <LoadingView message="Chargement de vos quittances..." />;
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={paiements}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadPaiements(true);
            }}
            tintColor={COLORS.navy900}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={[styles.summaryCard, SHADOWS.card]}>
              <View>
                <Text style={styles.summaryEyebrow}>TOTAL RÉGLÉ (CONFIRMÉ)</Text>
                <Text style={styles.summaryAmount}>
                  {formatXaf(totals.sumConfirmed)}
                </Text>
              </View>
              <View style={styles.summaryPill}>
                <Ionicons name="receipt-outline" size={16} color={COLORS.emerald700} />
                <Text style={styles.summaryPillText}>
                  {totals.countConfirmed} quittance{totals.countConfirmed > 1 ? 's' : ''}
                </Text>
              </View>
            </View>
            {error ? <InfoBanner variant="error" message={error} /> : null}
            {exportError ? <InfoBanner variant="warning" message={exportError} /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.card, SHADOWS.card]}>
            <View style={styles.topRow}>
              <Text style={styles.refText}>
                {item.quittanceNumero || item.referenceTransaction}
              </Text>
              <StatusBadge statut={item.statut} size="sm" />
            </View>

            <Text style={styles.demarcheTitle}>{item.demarcheTitre}</Text>
            <Text style={styles.amountText}>{formatXaf(item.montantTotal)}</Text>

            <View style={styles.modeBanner}>
              <PaymentMethodIcon mode={item.modePaiement} size={36} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.modeBannerTitle}>
                  {formatModePaiementLabel(item.modePaiement)}
                </Text>
                <Text style={styles.metaText}>
                  {item.instrumentMasque ? `${item.instrumentMasque} · ` : ''}
                  {formatDateTime(item.confirmedAt || item.createdAt)}
                </Text>
              </View>
            </View>

            {item.allocations && item.allocations.length > 0 ? (
              <View style={styles.allocBox}>
                <Text style={styles.allocTitle}>Répartition multi-institutions</Text>
                {item.allocations.map((alloc) => (
                  <View key={alloc.id} style={styles.allocRow}>
                    <Text style={styles.allocOrg} numberOfLines={1}>
                      {alloc.organisationNom} ({alloc.pourcentage}%)
                    </Text>
                    <Text style={styles.allocVal}>{formatXaf(alloc.montantAlloue)}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.dossierLinkBtn}
                onPress={() =>
                  navigation.navigate('DossierDetail', { numeroSuivi: item.numeroSuivi })
                }
              >
                <Ionicons name="folder-open-outline" size={15} color={COLORS.navy900} />
                <Text style={styles.dossierLinkText}>{item.numeroSuivi}</Text>
              </TouchableOpacity>

              {item.statut === 'CONFIRME' ? (
                <TouchableOpacity
                  style={styles.receiptBtn}
                  onPress={() => handleExportReceipt(item)}
                >
                  <Ionicons name="share-outline" size={15} color={COLORS.white} />
                  <Text style={styles.receiptBtnText}>Quittance</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={[styles.emptyCard, SHADOWS.card]}>
            <Ionicons name="wallet-outline" size={34} color={COLORS.slate400} />
            <Text style={styles.emptyTitle}>Aucun paiement enregistré</Text>
            <Text style={styles.emptySub}>
              Vos paiements MTN MoMo, Orange Money, Carte Bancaire ou Compte Bancaire et leurs quittances apparaîtront ici.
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
    gap: 12,
    marginBottom: 14,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.navy950,
    borderRadius: RADIUS.lg,
    padding: 16,
  },
  summaryEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: '#93c5fd',
    letterSpacing: 0.6,
  },
  summaryAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.white,
    marginTop: 2,
  },
  summaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.emerald50,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  summaryPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.emerald700,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    marginBottom: 12,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  refText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  demarcheTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  amountText: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.emerald700,
  },
  modeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: RADIUS.md,
    padding: 10,
  },
  modeBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.slate600,
  },
  allocBox: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: RADIUS.md,
    padding: 10,
    gap: 4,
  },
  allocTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.slate500,
  },
  allocRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  allocOrg: {
    flex: 1,
    fontSize: 11,
    color: COLORS.slate700,
  },
  allocVal: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  dossierLinkBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.blue50,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  dossierLinkText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  receiptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.emerald600,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  receiptBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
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

