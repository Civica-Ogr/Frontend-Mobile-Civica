import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { DossierCard } from '../components/DossierCard';
import { InfoBanner } from '../components/InfoBanner';
import { KeyboardSafeScrollView } from '../components/KeyboardSafeScrollView';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { citoyenService } from '../services/citoyenService';
import { Dossier } from '../types';
import { extractApiErrorMessage } from '../utils/formatters';
import { storage } from '../utils/storage';

type SuiviNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Suivi'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export const SuiviScreen: React.FC = () => {
  const navigation = useNavigation<SuiviNavProp>();
  const route = useRoute<RouteProp<MainTabParamList, 'Suivi'>>();
  const { isAuthenticated } = useAuth();

  const [numero, setNumero] = useState(route.params?.prefillNumero || '');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentNumbers, setRecentNumbers] = useState<string[]>([]);
  const [myRecentDossiers, setMyRecentDossiers] = useState<Dossier[]>([]);

  useEffect(() => {
    if (route.params?.prefillNumero) {
      setNumero(route.params.prefillNumero);
    }
  }, [route.params?.prefillNumero]);

  const loadLocalState = useCallback(async () => {
    const recents = await storage.getRecentTrackingNumbers();
    setRecentNumbers(recents);

    if (isAuthenticated) {
      try {
        const list = await citoyenService.getMesDossiers();
        setMyRecentDossiers(list.slice(0, 3));
      } catch {
        setMyRecentDossiers([]);
      }
    } else {
      setMyRecentDossiers([]);
    }
  }, [isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      loadLocalState();
    }, [loadLocalState])
  );

  const performLookup = async (targetNumber?: string) => {
    const clean = (targetNumber ?? numero).trim().toUpperCase();
    if (!clean) {
      setError('Veuillez saisir un numéro de suivi valide (ex: CIVICA-2026-04-12-DOS-001).');
      return;
    }

    setSearching(true);
    setError(null);
    try {
      const dossier = await citoyenService.suivreDossierPublic(clean);
      const updatedRecents = await storage.addRecentTrackingNumber(dossier.numeroSuivi);
      setRecentNumbers(updatedRecents);
      navigation.navigate('DossierDetail', { numeroSuivi: dossier.numeroSuivi });
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Aucun dossier trouvé pour ce numéro de suivi. Vérifiez le code saisi.'
        )
      );
    } finally {
      setSearching(false);
    }
  };

  const handleClearRecents = async () => {
    await storage.clearRecentTrackingNumbers();
    setRecentNumbers([]);
  };

  return (
    <KeyboardSafeScrollView
      containerStyle={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* En-tête de recherche */}
      <View style={[styles.searchCard, SHADOWS.card]}>
        <View style={styles.iconCircle}>
          <Ionicons name="qr-code-outline" size={26} color={COLORS.navy900} />
        </View>
        <Text style={styles.title}>Suivi public de dossier</Text>
        <Text style={styles.subtitle}>
          Consultez l’état d’avancement, les pièces validées et la quittance financière grâce à votre numéro de suivi unique.
        </Text>

        <View style={styles.inputWrap}>
          <Ionicons name="document-text-outline" size={18} color={COLORS.slate400} />
          <TextInput
            style={styles.input}
            placeholder="CIVICA-YYYY-MM-DD-DOS-XXX"
            placeholderTextColor={COLORS.slate400}
            value={numero}
            onChangeText={(txt) => {
              setNumero(txt);
              if (error) setError(null);
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => performLookup()}
          />
          {numero ? (
            <TouchableOpacity onPress={() => setNumero('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={COLORS.slate400} />
            </TouchableOpacity>
          ) : null}
        </View>

        {error ? <InfoBanner variant="error" message={error} /> : null}

        <TouchableOpacity
          style={[styles.searchBtn, searching && styles.btnDisabled]}
          onPress={() => performLookup()}
          disabled={searching}
          activeOpacity={0.85}
        >
          {searching ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Ionicons name="search" size={18} color={COLORS.white} />
          )}
          <Text style={styles.searchBtnText}>
            {searching ? 'Recherche en cours...' : 'Consulter le dossier'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Recherches récentes */}
      {recentNumbers.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recherches récentes</Text>
            <TouchableOpacity onPress={handleClearRecents}>
              <Text style={styles.clearLink}>Effacer</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.chipWrap}>
            {recentNumbers.map((code) => (
              <TouchableOpacity
                key={code}
                style={styles.recentChip}
                onPress={() => {
                  setNumero(code);
                  performLookup(code);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="time-outline" size={14} color={COLORS.navy900} />
                <Text style={styles.recentChipText}>{code}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

      {/* Raccourci mes dossiers si connecté */}
      {isAuthenticated && myRecentDossiers.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Mes derniers dossiers</Text>
            <TouchableOpacity onPress={() => navigation.navigate('MesDossiers')}>
              <Text style={styles.moreLink}>Voir tout</Text>
            </TouchableOpacity>
          </View>
          <View style={{ gap: 12 }}>
            {myRecentDossiers.map((dossier) => (
              <DossierCard
                key={dossier.id}
                dossier={dossier}
                onPress={() =>
                  navigation.navigate('DossierDetail', { numeroSuivi: dossier.numeroSuivi })
                }
              />
            ))}
          </View>
        </View>
      ) : null}

      <InfoBanner
        variant="info"
        title="Où trouver mon numéro ?"
        message="Votre identifiant CIVICA est généré automatiquement dès le dépôt de votre dossier et reste visible dans l’onglet « Mes dossiers »."
      />
    </KeyboardSafeScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.surfaceBlue,
  },
  content: {
    padding: 16,
    paddingBottom: 96,
    gap: 18,
  },
  searchCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 12,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.slate600,
    lineHeight: 19,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    gap: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.slate900,
  },
  searchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy900,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  searchBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.white,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  clearLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.rose700,
  },
  moreLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.blue700,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  recentChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy900,
  },
});

