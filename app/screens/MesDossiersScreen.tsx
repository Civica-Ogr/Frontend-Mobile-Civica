import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  CompositeNavigationProp,
  useFocusEffect,
  useNavigation,
} from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { DossierCard } from '../components/DossierCard';
import { InfoBanner } from '../components/InfoBanner';
import { LoadingView } from '../components/LoadingView';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { citoyenService } from '../services/citoyenService';
import { Dossier } from '../types';
import { extractApiErrorMessage } from '../utils/formatters';

type MesDossiersNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'MesDossiers'>,
  NativeStackNavigationProp<RootStackParamList>
>;

type FilterTab = 'ALL' | 'EN_COURS' | 'VALIDE' | 'REJETE';

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'ALL', label: 'Tous' },
  { key: 'EN_COURS', label: 'En cours' },
  { key: 'VALIDE', label: 'Validés' },
  { key: 'REJETE', label: 'Rejetés' },
];

export const MesDossiersScreen: React.FC = () => {
  const navigation = useNavigation<MesDossiersNavProp>();
  const { isAuthenticated } = useAuth();

  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterTab>('ALL');

  const fetchDossiers = useCallback(
    async (silent = false) => {
      if (!isAuthenticated) {
        setDossiers([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      try {
        const list = await citoyenService.getMesDossiers();
        const sorted = [...list].sort(
          (a, b) =>
            new Date(b.updatedAt || b.createdAt).getTime() -
            new Date(a.updatedAt || a.createdAt).getTime()
        );
        setDossiers(sorted);
      } catch (err) {
        setError(
          extractApiErrorMessage(err, 'Impossible de récupérer vos dossiers citoyens.')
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
      fetchDossiers(dossiers.length > 0);
    }, [fetchDossiers, dossiers.length])
  );

  const stats = useMemo(() => {
    const enCours = dossiers.filter(
      (d) =>
        d.statut === 'SOUMIS' ||
        d.statut === 'EN_VERIFICATION' ||
        d.statut === 'TRANSFERE'
    ).length;
    const valides = dossiers.filter(
      (d) => d.statut === 'VALIDE' || d.statut === 'RETIRE'
    ).length;
    const rejetes = dossiers.filter((d) => d.statut === 'REJETE').length;
    return { total: dossiers.length, enCours, valides, rejetes };
  }, [dossiers]);

  const filteredDossiers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dossiers.filter((d) => {
      if (filter === 'EN_COURS') {
        if (
          d.statut !== 'SOUMIS' &&
          d.statut !== 'EN_VERIFICATION' &&
          d.statut !== 'TRANSFERE'
        ) {
          return false;
        }
      } else if (filter === 'VALIDE') {
        if (d.statut !== 'VALIDE' && d.statut !== 'RETIRE') return false;
      } else if (filter === 'REJETE') {
        if (d.statut !== 'REJETE') return false;
      }

      if (!q) return true;
      return (
        d.numeroSuivi.toLowerCase().includes(q) ||
        d.demarcheTitre.toLowerCase().includes(q) ||
        (d.serviceCourantNom || '').toLowerCase().includes(q)
      );
    });
  }, [dossiers, filter, search]);

  if (!isAuthenticated) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.guestContent}
      >
        <View style={[styles.guestCard, SHADOWS.card]}>
          <View style={styles.guestIconWrap}>
            <Ionicons name="folder-open-outline" size={32} color={COLORS.navy900} />
          </View>
          <Text style={styles.guestTitle}>Votre espace dossiers citoyen</Text>
          <Text style={styles.guestSubtitle}>
            Connectez-vous avec votre compte citoyen pour déposer une demande, numériser vos pièces par caméra et accéder à vos quittances officielles.
          </Text>

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() =>
              navigation.navigate('Login', { redirectTo: 'MesDossiers' })
            }
            activeOpacity={0.85}
          >
            <Ionicons name="log-in-outline" size={18} color={COLORS.white} />
            <Text style={styles.primaryBtnText}>Se connecter</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('Register')}
            activeOpacity={0.85}
          >
            <Ionicons name="person-add-outline" size={18} color={COLORS.navy900} />
            <Text style={styles.secondaryBtnText}>Créer un compte citoyen</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  if (loading && dossiers.length === 0) {
    return <LoadingView message="Chargement de vos dossiers citoyens..." />;
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={filteredDossiers}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets={true}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchDossiers(true);
            }}
            tintColor={COLORS.navy900}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            {/* Bouton Nouveau Dépôt */}
            <TouchableOpacity
              style={[styles.newDepotBtn, SHADOWS.card]}
              onPress={() => navigation.navigate('DeposerDossier')}
              activeOpacity={0.85}
            >
              <Ionicons name="add-circle" size={20} color={COLORS.white} />
              <Text style={styles.newDepotText}>Déposer un nouveau dossier</Text>
            </TouchableOpacity>

            {/* KPI Citoyen */}
            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, SHADOWS.card]}>
                <Text style={[styles.kpiNum, { color: COLORS.navy900 }]}>
                  {stats.total}
                </Text>
                <Text style={styles.kpiLabel}>Total</Text>
              </View>
              <View style={[styles.kpiCard, SHADOWS.card]}>
                <Text style={[styles.kpiNum, { color: COLORS.sky700 }]}>
                  {stats.enCours}
                </Text>
                <Text style={styles.kpiLabel}>En cours</Text>
              </View>
              <View style={[styles.kpiCard, SHADOWS.card]}>
                <Text style={[styles.kpiNum, { color: COLORS.emerald600 }]}>
                  {stats.valides}
                </Text>
                <Text style={styles.kpiLabel}>Validés</Text>
              </View>
              <View style={[styles.kpiCard, SHADOWS.card]}>
                <Text style={[styles.kpiNum, { color: COLORS.rose600 }]}>
                  {stats.rejetes}
                </Text>
                <Text style={styles.kpiLabel}>Rejetés</Text>
              </View>
            </View>

            {/* Recherche */}
            <View style={styles.searchBar}>
              <Ionicons name="search-outline" size={18} color={COLORS.slate400} />
              <TextInput
                style={styles.searchInput}
                placeholder="Rechercher par numéro, démarche, service..."
                placeholderTextColor={COLORS.slate400}
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
              />
              {search ? (
                <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={COLORS.slate400} />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Filtres */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => setFilter(tab.key)}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        active && styles.filterPillTextActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {error ? <InfoBanner variant="error" message={error} /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <View style={{ marginBottom: 12 }}>
            <DossierCard
              dossier={item}
              onPress={() =>
                navigation.navigate('DossierDetail', { numeroSuivi: item.numeroSuivi })
              }
              onPressPay={() =>
                navigation.navigate('DossierDetail', { numeroSuivi: item.numeroSuivi })
              }
            />
          </View>
        )}
        ListEmptyComponent={
          <View style={[styles.emptyCard, SHADOWS.card]}>
            <Ionicons name="documents-outline" size={34} color={COLORS.slate400} />
            <Text style={styles.emptyTitle}>
              {dossiers.length === 0
                ? 'Aucun dossier déposé pour le moment'
                : 'Aucun dossier ne correspond à votre filtre'}
            </Text>
            <Text style={styles.emptySub}>
              {dossiers.length === 0
                ? 'Démarrez votre première démarche administrative en moins de deux minutes.'
                : 'Modifiez votre recherche ou réinitialisez le filtre actif.'}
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
    backgroundColor: COLORS.surfaceBlue,
  },
  guestContent: {
    padding: 20,
    paddingTop: 32,
  },
  guestCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 12,
  },
  guestIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.slate900,
    textAlign: 'center',
  },
  guestSubtitle: {
    fontSize: 13,
    color: COLORS.slate600,
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy900,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    marginTop: 6,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.blue50,
    borderWidth: 1,
    borderColor: COLORS.blue100,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
  },
  secondaryBtnText: {
    color: COLORS.navy900,
    fontSize: 14,
    fontWeight: '800',
  },
  listContent: {
    padding: 16,
    paddingBottom: 96,
  },
  headerBlock: {
    gap: 12,
    marginBottom: 14,
  },
  newDepotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.emerald600,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
  },
  newDepotText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.white,
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  kpiNum: {
    fontSize: 20,
    fontWeight: '900',
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.slate500,
    marginTop: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 13,
    color: COLORS.slate900,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  filterPillActive: {
    backgroundColor: COLORS.navy900,
    borderColor: COLORS.navy900,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate600,
  },
  filterPillTextActive: {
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
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.slate500,
    textAlign: 'center',
    lineHeight: 19,
  },
});

