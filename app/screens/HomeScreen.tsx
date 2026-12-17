import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircuitSimulatorModal } from '../components/CircuitSimulatorModal';
import { triggerCivicaIaAsk } from '../components/CivicaIaAssistant';
import { CivicaLogo } from '../components/CivicaLogo';
import { InfoBanner } from '../components/InfoBanner';
import { KeyboardSafeScrollView } from '../components/KeyboardSafeScrollView';
import { TricolorBar } from '../components/TricolorBar';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { citoyenService } from '../services/citoyenService';
import { demarcheService } from '../services/demarcheService';
import { financeService } from '../services/financeService';
import { BaremePaiement, Demarche, Dossier } from '../types';
import { getPiecesRequisesByDemarche } from '../utils/demarchePresets';
import { extractApiErrorMessage, formatXaf } from '../utils/formatters';

type HomeNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const FAQ_ITEMS = [
  {
    q: 'Qui peut utiliser l’application mobile CIVICA ?',
    a: 'Cette application est exclusivement dédiée aux citoyens pour déposer, payer et suivre leurs démarches administratives.',
  },
  {
    q: 'Comment numériser mes pièces justificatives ?',
    a: 'Utilisez directement votre caméra, votre galerie photo (JPEG/PNG) ou importez un fichier PDF jusqu’à 20 Mo.',
  },
  {
    q: 'Comment suivre un dossier sans me connecter ?',
    a: 'Saisissez votre numéro unique (ex: CIVICA-2026-04-12-DOS-001) dans la barre de recherche en haut de l’accueil.',
  },
];

function getDemarcheIcon(code: string): keyof typeof Ionicons.glyphMap {
  if (code.includes('CNI')) return 'id-card-outline';
  if (code.includes('NAISS')) return 'document-text-outline';
  if (code.includes('CASIER')) return 'shield-checkmark-outline';
  return 'folder-open-outline';
}

export const HomeScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<HomeNavProp>();
  const { isAuthenticated, user } = useAuth();

  const [trackingQuery, setTrackingQuery] = useState('');
  const [trackingError, setTrackingError] = useState<string | null>(null);

  const [demarches, setDemarches] = useState<Demarche[]>([]);
  const [baremes, setBaremes] = useState<BaremePaiement[]>([]);
  const [mesDossiers, setMesDossiers] = useState<Dossier[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [simVisible, setSimVisible] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingCatalog(true);
      setCatalogError(null);
      try {
        const [demRes, barRes] = await Promise.allSettled([
          demarcheService.getDemarches(),
          financeService.getCatalogueBaremes(),
        ]);

        if (demRes.status === 'fulfilled') {
          setDemarches(demRes.value.filter((d) => d.actif !== false));
        } else {
          setCatalogError(
            extractApiErrorMessage(
              demRes.reason,
              'Impossible de charger le catalogue des démarches.'
            )
          );
        }

        if (barRes.status === 'fulfilled') {
          setBaremes(barRes.value);
        }

        if (isAuthenticated) {
          try {
            const list = await citoyenService.getMesDossiers();
            setMesDossiers(list);
          } catch {
            // Session éventuellement expirée : ignoré sur l'accueil
          }
        } else {
          setMesDossiers([]);
        }
      } finally {
        setLoadingCatalog(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated]
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) {
        citoyenService
          .getMesDossiers()
          .then(setMesDossiers)
          .catch(() => {});
      } else {
        setMesDossiers([]);
      }
    }, [isAuthenticated])
  );

  const handleQuickTrack = () => {
    const clean = trackingQuery.trim().toUpperCase();
    if (!clean) {
      setTrackingError('Saisissez votre numéro de suivi (ex: CIVICA-2026-04-12-DOS-001).');
      return;
    }
    setTrackingError(null);
    navigation.navigate('DossierDetail', { numeroSuivi: clean });
  };

  const handleStartDemarche = (demarcheCode?: string, varianteCircuit?: string) => {
    if (!isAuthenticated) {
      navigation.navigate('Login', { redirectTo: 'DeposerDossier' });
      return;
    }
    navigation.navigate('DeposerDossier', { demarcheCode, varianteCircuit });
  };

  const getFeeLabelForDemarche = (code: string): string => {
    const matches = baremes.filter((b) => b.demarcheCode === code);
    if (matches.length === 0) return 'Tarif officiel';
    const amounts = matches.map((m) => m.montantTotal || 0);
    const min = Math.min(...amounts);
    const max = Math.max(...amounts);
    if (min === max) {
      return min === 0 ? 'Gratuit (0 FCFA)' : formatXaf(min);
    }
    return `${min === 0 ? '0 FCFA' : formatXaf(min)} - ${formatXaf(max)}`;
  };

  const totalDossiers = mesDossiers.length;
  const enCoursCount = mesDossiers.filter(
    (d) =>
      d.statut === 'SOUMIS' ||
      d.statut === 'EN_VERIFICATION' ||
      d.statut === 'TRANSFERE'
  ).length;
  const validesCount = mesDossiers.filter(
    (d) => d.statut === 'VALIDE' || d.statut === 'RETIRE'
  ).length;

  return (
    <View style={styles.screen}>
      <TricolorBar height={3.5} />
      <KeyboardSafeScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData(true);
            }}
            tintColor={COLORS.blue900}
            colors={[COLORS.blue900, COLORS.blue600]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* ─── BANNIÈRE BLEUE INSTITUTIONNELLE PLEINE LARGEUR (STYLE WEB) ─── */}
        <LinearGradient
          colors={['#172554', '#1e3a8a', '#1d4ed8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.heroBand,
            { paddingTop: Math.max(insets.top, 14) + 6 },
          ]}
        >
          {/* En-tête épuré */}
          <View style={styles.topNavRow}>
            <View style={styles.brandRow}>
              <View style={styles.logoBadge}>
                <CivicaLogo size={26} />
              </View>
              <View>
                <View style={styles.brandTitleRow}>
                  <Text style={styles.brandTitle}>CIVICA</Text>
                  <View style={styles.portalPill}>
                    <Text style={styles.portalPillText}>CITOYEN</Text>
                  </View>
                </View>
                <Text style={styles.countryTag}>République du Cameroun</Text>
              </View>
            </View>
          </View>

          {/* Titre & Accroche */}
          <View style={styles.heroCopy}>
            <Text style={styles.heroHeading}>
              Vos démarches administratives simples et sécurisées
            </Text>
            <Text style={styles.heroLead}>
              CNI, Acte de Naissance et Casier Judiciaire en ligne, sans intermédiaire.
            </Text>
          </View>

          {/* Recherche rapide de suivi */}
          <View style={styles.searchShell}>
            <Ionicons name="search-outline" size={18} color={COLORS.blue700} />
            <TextInput
              style={styles.searchInput}
              placeholder="N° de suivi (CIVICA-2026-...)"
              placeholderTextColor={COLORS.slate400}
              value={trackingQuery}
              onChangeText={(txt) => {
                setTrackingQuery(txt);
                if (trackingError) setTrackingError(null);
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={handleQuickTrack}
            />
            <TouchableOpacity
              style={styles.searchSubmitBtn}
              onPress={handleQuickTrack}
              activeOpacity={0.85}
            >
              <Text style={styles.searchSubmitText}>Suivre</Text>
              <Ionicons name="arrow-forward" size={14} color={COLORS.white} />
            </TouchableOpacity>
          </View>

          {trackingError ? (
            <Text style={styles.trackingErrorText}>{trackingError}</Text>
          ) : null}

          {/* Action principale compte citoyen */}
          {isAuthenticated && user ? (
            <View style={styles.connectedBar}>
              <View style={styles.connectedInfo}>
                <Text style={styles.connectedEyebrow}>Espace citoyen actif</Text>
                <Text style={styles.connectedName} numberOfLines={1}>
                  {user.prenom} {user.nom}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.heroWhiteBtn}
                onPress={() => handleStartDemarche()}
                activeOpacity={0.85}
              >
                <Ionicons name="add-circle-outline" size={17} color={COLORS.blue900} />
                <Text style={styles.heroWhiteBtnText}>Déposer</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.authCtaRow}>
              <TouchableOpacity
                style={[styles.heroWhiteBtn, { flex: 1, justifyContent: 'center' }]}
                onPress={() => navigation.navigate('Login')}
                activeOpacity={0.85}
              >
                <Ionicons name="log-in-outline" size={17} color={COLORS.blue900} />
                <Text style={styles.heroWhiteBtnText}>Se connecter</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.heroOutlineBtn, { flex: 1, justifyContent: 'center' }]}
                onPress={() => navigation.navigate('Register')}
                activeOpacity={0.85}
              >
                <Ionicons name="person-add-outline" size={16} color={COLORS.white} />
                <Text style={styles.heroOutlineBtnText}>Créer un compte</Text>
              </TouchableOpacity>
            </View>
          )}
        </LinearGradient>

        {/* ─── CONTENU STRUCTURÉ SUR FOND BLEUTÉ LÉGER ─── */}
        <View style={styles.bodyContainer}>
          {/* 1. Résumé citoyen unifié (si connecté) */}
          {isAuthenticated ? (
            <View style={[styles.surfaceCard, SHADOWS.card]}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardHeading}>Mon activité citoyenne</Text>
                <TouchableOpacity onPress={() => navigation.navigate('MesDossiers')}>
                  <Text style={styles.blueLinkText}>Voir mes dossiers →</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.kpiStrip}>
                <TouchableOpacity
                  style={styles.kpiCell}
                  onPress={() => navigation.navigate('MesDossiers')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.kpiNumber, { color: COLORS.blue900 }]}>
                    {totalDossiers}
                  </Text>
                  <Text style={styles.kpiCaption}>Dossiers</Text>
                </TouchableOpacity>

                <View style={styles.kpiDivider} />

                <TouchableOpacity
                  style={styles.kpiCell}
                  onPress={() => navigation.navigate('MesDossiers')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.kpiNumber, { color: COLORS.blue600 }]}>
                    {enCoursCount}
                  </Text>
                  <Text style={styles.kpiCaption}>En cours</Text>
                </TouchableOpacity>

                <View style={styles.kpiDivider} />

                <TouchableOpacity
                  style={styles.kpiCell}
                  onPress={() => navigation.navigate('MesDossiers')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.kpiNumber, { color: COLORS.emerald600 }]}>
                    {validesCount}
                  </Text>
                  <Text style={styles.kpiCaption}>Validés</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.shortcutsDivider} />

              <View style={styles.shortcutRow}>
                <TouchableOpacity
                  style={styles.shortcutItem}
                  onPress={() => navigation.navigate('MesPaiements')}
                  activeOpacity={0.75}
                >
                  <View style={styles.shortcutIconCircle}>
                    <Ionicons name="receipt-outline" size={17} color={COLORS.blue800} />
                  </View>
                  <Text style={styles.shortcutLabel}>Quittances</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.shortcutItem}
                  onPress={() => navigation.navigate('Notifications')}
                  activeOpacity={0.75}
                >
                  <View style={styles.shortcutIconCircle}>
                    <Ionicons name="notifications-outline" size={17} color={COLORS.blue800} />
                  </View>
                  <Text style={styles.shortcutLabel}>Alertes</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.shortcutItem}
                  onPress={() =>
                    triggerCivicaIaAsk({
                      question: 'Quelles démarches puis-je effectuer et quels sont les délais ?',
                      pageContexte: 'home-citizen',
                    })
                  }
                  activeOpacity={0.75}
                >
                  <View style={styles.shortcutIconCircle}>
                    <Ionicons name="sparkles-outline" size={17} color={COLORS.blue800} />
                  </View>
                  <Text style={styles.shortcutLabel}>Civica IA</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {/* 2. Démarches disponibles */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeadRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Démarches disponibles</Text>
                <Text style={styles.sectionSubtitle}>
                  Services officiels en ligne &amp; tarification légale
                </Text>
              </View>
              <TouchableOpacity
                style={styles.headerActionChip}
                onPress={() => handleStartDemarche()}
                activeOpacity={0.85}
              >
                <Ionicons name="add" size={15} color={COLORS.blue800} />
                <Text style={styles.headerActionChipText}>Déposer</Text>
              </TouchableOpacity>
            </View>

            {loadingCatalog ? (
              <View style={[styles.surfaceCard, styles.centerLoadingCard]}>
                <ActivityIndicator size="small" color={COLORS.blue800} />
                <Text style={styles.loadingCaption}>
                  Chargement des démarches officielles...
                </Text>
              </View>
            ) : catalogError ? (
              <View style={{ gap: 10 }}>
                <InfoBanner
                  variant="error"
                  title="Catalogue temporairement indisponible"
                  message={catalogError}
                />
                <TouchableOpacity
                  style={styles.outlineBlueBtn}
                  onPress={() => void loadData(false)}
                >
                  <Ionicons name="refresh-outline" size={16} color={COLORS.blue800} />
                  <Text style={styles.outlineBlueBtnText}>Réessayer</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.cardsStack}>
                {demarches.map((dem) => {
                  const piecesCount = getPiecesRequisesByDemarche(dem.code).length;
                  return (
                    <TouchableOpacity
                      key={dem.code}
                      style={[styles.demarcheCard, SHADOWS.card]}
                      onPress={() => handleStartDemarche(dem.code)}
                      activeOpacity={0.88}
                    >
                      <View style={styles.demarcheHeader}>
                        <View style={styles.demarcheIconWell}>
                          <Ionicons
                            name={getDemarcheIcon(dem.code)}
                            size={20}
                            color={COLORS.blue800}
                          />
                        </View>
                        <Text style={styles.demarcheTitle} numberOfLines={2}>
                          {dem.titre}
                        </Text>
                        <View style={styles.delayPill}>
                          <Text style={styles.delayPillText}>
                            ~{dem.delaiIndicatifJours} j
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.demarcheDesc} numberOfLines={2}>
                        {dem.description}
                      </Text>

                      <View style={styles.demarcheFooter}>
                        <View style={styles.demarcheFacts}>
                          <Text style={styles.demarchePrice}>
                            {getFeeLabelForDemarche(dem.code)}
                          </Text>
                          <Text style={styles.demarcheDot}>•</Text>
                          <Text style={styles.demarchePieces}>
                            {piecesCount} pièces
                          </Text>
                        </View>

                        <View style={styles.demarcheCta}>
                          <Text style={styles.demarcheCtaText}>Commencer</Text>
                          <Ionicons name="arrow-forward" size={14} color={COLORS.white} />
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* 3. Outil Simulateur Acte de Naissance (harmonisé en bleu) */}
          <TouchableOpacity
            style={[styles.simulatorBanner, SHADOWS.card]}
            onPress={() => setSimVisible(true)}
            activeOpacity={0.88}
          >
            <View style={styles.simulatorIconWell}>
              <Ionicons name="git-branch-outline" size={22} color={COLORS.blue800} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.simulatorEyebrow}>SIMULATEUR ACTE DE NAISSANCE</Text>
              <Text style={styles.simulatorTitle}>
                Déterminer mon circuit compétent
              </Text>
              <Text style={styles.simulatorCaption} numberOfLines={2}>
                Mairie (≤ 90 j), Parquet (91–365 j) ou Tribunal (&gt; 365 j)
              </Text>
            </View>
            <View style={styles.simulatorArrow}>
              <Ionicons name="chevron-forward" size={18} color={COLORS.blue800} />
            </View>
          </TouchableOpacity>

          {/* 4. Questions fréquentes regroupées proprement */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Questions fréquentes</Text>
            <View style={[styles.faqGroupCard, SHADOWS.card]}>
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                const isLast = idx === FAQ_ITEMS.length - 1;
                return (
                  <View
                    key={item.q}
                    style={!isLast ? styles.faqItemDivider : undefined}
                  >
                    <TouchableOpacity
                      style={styles.faqRow}
                      onPress={() => setOpenFaqIndex(isOpen ? null : idx)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.faqQuestion}>{item.q}</Text>
                      <Ionicons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={17}
                        color={COLORS.blue700}
                      />
                    </TouchableOpacity>
                    {isOpen ? (
                      <Text style={styles.faqAnswer}>{item.a}</Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>

          {/* 5. Encart Assistance (aligné Web : carte bleue claire) */}
          <View style={styles.supportCard}>
            <View style={{ gap: 4 }}>
              <Text style={styles.supportTitle}>Besoin d&apos;aide ?</Text>
              <Text style={styles.supportDesc}>
                Posez vos questions à Civica IA ou contactez notre assistance citoyenne.
              </Text>
            </View>

            <View style={styles.supportBtnRow}>
              <TouchableOpacity
                style={styles.supportPrimaryBtn}
                onPress={() =>
                  triggerCivicaIaAsk({
                    question: 'Aidez-moi à préparer mon dossier administratif CIVICA.',
                    pageContexte: 'home-support',
                  })
                }
                activeOpacity={0.85}
              >
                <Ionicons name="sparkles-outline" size={16} color={COLORS.white} />
                <Text style={styles.supportPrimaryText}>Civica IA</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.supportSecondaryBtn}
                onPress={() => Linking.openURL('https://wa.me/237696731837')}
                activeOpacity={0.85}
              >
                <Ionicons name="logo-whatsapp" size={16} color={COLORS.emerald700} />
                <Text style={styles.supportSecondaryText}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.footerNotice}>
            CIVICA · République du Cameroun · Portail mobile citoyen
          </Text>
        </View>
      </KeyboardSafeScrollView>

      <CircuitSimulatorModal
        visible={simVisible}
        onClose={() => setSimVisible(false)}
        onStartDemarche={(variante) => {
          setSimVisible(false);
          handleStartDemarche('DEM-ACTE-NAISS', variante);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.surfaceBlue,
  },
  scrollContent: {
    paddingBottom: 96,
  },
  heroBand: {
    paddingHorizontal: 18,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    gap: 16,
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.white,
    letterSpacing: 0.6,
  },
  portalPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.28)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  portalPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.blue200,
    letterSpacing: 0.8,
  },
  countryTag: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.blue200,
    marginTop: 1,
  },
  heroCopy: {
    gap: 6,
  },
  heroHeading: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.white,
    lineHeight: 28,
    letterSpacing: -0.2,
  },
  heroLead: {
    fontSize: 13.5,
    color: COLORS.blue200,
    lineHeight: 19,
  },
  searchShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    paddingLeft: 12,
    paddingRight: 5,
    paddingVertical: 5,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate900,
    paddingVertical: 8,
  },
  searchSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.blue800,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  searchSubmitText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.white,
  },
  trackingErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fecdd3',
    marginTop: -8,
  },
  connectedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.24)',
    borderRadius: RADIUS.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  connectedInfo: {
    flex: 1,
  },
  connectedEyebrow: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.blue200,
  },
  connectedName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.white,
    marginTop: 1,
  },
  authCtaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  heroWhiteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  heroWhiteBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.blue900,
  },
  heroOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.34)',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  heroOutlineBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 22,
  },
  surfaceCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.blue100,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  blueLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.blue700,
  },
  kpiStrip: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  kpiCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  kpiDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.blue100,
  },
  kpiNumber: {
    fontSize: 22,
    fontWeight: '900',
  },
  kpiCaption: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.slate500,
    marginTop: 2,
  },
  shortcutsDivider: {
    height: 1,
    backgroundColor: COLORS.blue50,
    marginVertical: 12,
  },
  shortcutRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  shortcutItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  shortcutIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.blue900,
  },
  sectionBlock: {
    gap: 12,
  },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.slate900,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 12.5,
    color: COLORS.slate500,
    marginTop: 2,
  },
  headerActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.blue50,
    borderWidth: 1,
    borderColor: COLORS.blue200,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  headerActionChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.blue800,
  },
  centerLoadingCard: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 10,
  },
  loadingCaption: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.slate500,
  },
  outlineBlueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.blue200,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
  },
  outlineBlueBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.blue800,
  },
  cardsStack: {
    gap: 12,
  },
  demarcheCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.blue100,
    gap: 10,
  },
  demarcheHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  demarcheIconWell: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demarcheTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.slate900,
    lineHeight: 20,
  },
  delayPill: {
    backgroundColor: COLORS.blue50,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  delayPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.blue700,
  },
  demarcheDesc: {
    fontSize: 13,
    color: COLORS.slate600,
    lineHeight: 18.5,
  },
  demarcheFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.blue50,
  },
  demarcheFacts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    paddingRight: 8,
  },
  demarchePrice: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.blue900,
  },
  demarcheDot: {
    color: COLORS.slate300,
    fontSize: 12,
  },
  demarchePieces: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.slate500,
  },
  demarcheCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.blue900,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
  },
  demarcheCtaText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
  },
  simulatorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.blue200,
  },
  simulatorIconWell: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simulatorEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.blue600,
    letterSpacing: 0.7,
  },
  simulatorTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  simulatorCaption: {
    fontSize: 12,
    color: COLORS.slate500,
    lineHeight: 17,
  },
  simulatorArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faqGroupCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.blue100,
  },
  faqItemDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.blue50,
  },
  faqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 14,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.slate900,
  },
  faqAnswer: {
    fontSize: 12.5,
    color: COLORS.slate600,
    lineHeight: 18,
    paddingBottom: 14,
    marginTop: -4,
  },
  supportCard: {
    backgroundColor: COLORS.blue50,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.blue200,
    gap: 12,
  },
  supportTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.blue950,
  },
  supportDesc: {
    fontSize: 12.5,
    color: COLORS.slate600,
    lineHeight: 18,
  },
  supportBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  supportPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.blue900,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  supportPrimaryText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.white,
  },
  supportSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.blue200,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  supportSecondaryText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.blue900,
  },
  footerNotice: {
    fontSize: 11,
    color: COLORS.slate400,
    textAlign: 'center',
    marginTop: 2,
  },
});
