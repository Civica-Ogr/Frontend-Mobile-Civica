import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { CivicaLogo } from '../components/CivicaLogo';
import { InfoBanner } from '../components/InfoBanner';
import { KeyboardSafeScrollView } from '../components/KeyboardSafeScrollView';
import { TricolorBar } from '../components/TricolorBar';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { authService, CitizenOnlyRoleError } from '../services/authService';
import { extractApiErrorMessage } from '../utils/formatters';

type LoginNavProp = NativeStackNavigationProp<RootStackParamList, 'Login'>;

export const LoginScreen: React.FC = () => {
  const navigation = useNavigation<LoginNavProp>();
  const route = useRoute<RouteProp<RootStackParamList, 'Login'>>();
  const { login } = useAuth();

  const [identifiant, setIdentifiant] = useState(route.params?.prefillEmail || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [staffBlockedMsg, setStaffBlockedMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    const cleanId = identifiant.trim();
    if (!cleanId || !password) {
      setErrorMsg('Veuillez saisir votre e-mail (ou téléphone) et votre mot de passe.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setStaffBlockedMsg(null);
    try {
      const jwtData = await authService.signin({
        identifiant: cleanId,
        password,
      });
      await login(jwtData);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

      const target = route.params?.redirectTo;
      if (target === 'DeposerDossier') {
        navigation.replace('DeposerDossier');
      } else if (target === 'Notifications') {
        navigation.replace('Notifications');
      } else if (target === 'MesPaiements') {
        navigation.replace('MesPaiements');
      } else if (target === 'MesDossiers') {
        navigation.replace('MainTabs', { screen: 'MesDossiers' });
      } else if (navigation.canGoBack()) {
        navigation.goBack();
      } else {
        navigation.replace('MainTabs', { screen: 'Home' });
      }
    } catch (err) {
      if (err instanceof CitizenOnlyRoleError) {
        setStaffBlockedMsg(err.message);
        return;
      }

      const axiosErr = err as {
        response?: {
          status?: number;
          data?: { message?: string; email?: string };
        };
      };

      if (axiosErr?.response?.status === 403 && axiosErr.response.data?.email) {
        navigation.navigate('VerifyEmail', {
          email: axiosErr.response.data.email,
        });
        return;
      }

      setErrorMsg(
        extractApiErrorMessage(
          err,
          'Identifiants incorrects ou serveur inaccessible. Vérifiez vos accès.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCitizen = () => {
    setIdentifiant('citoyen.demo@civica.cm');
    setPassword('Citoyen@Civica2026!');
    setErrorMsg(null);
    setStaffBlockedMsg(null);
  };

  return (
    <View style={styles.screen}>
      <TricolorBar height={3} />
      <KeyboardSafeScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.brandHeader}>
            <View style={styles.logoWrap}>
              <CivicaLogo size={42} />
            </View>
            <Text style={styles.title}>Connexion Citoyen</Text>
            <Text style={styles.subtitle}>
              Accédez à vos dossiers administratifs, paiements et quittances CIVICA.
            </Text>
          </View>

          {staffBlockedMsg ? (
            <InfoBanner
              variant="warning"
              title="Application réservée aux citoyens"
              message={staffBlockedMsg}
            />
          ) : null}

          {errorMsg ? <InfoBanner variant="error" message={errorMsg} /> : null}

          <View style={styles.field}>
            <Text style={styles.label}>E-mail ou téléphone</Text>
            <View style={styles.inputRow}>
              <Ionicons name="person-outline" size={18} color={COLORS.slate400} />
              <TextInput
                style={styles.input}
                placeholder="ex: citoyen@exemple.cm ou +2376..."
                placeholderTextColor={COLORS.slate400}
                value={identifiant}
                onChangeText={setIdentifiant}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                returnKeyType="next"
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Mot de passe</Text>
            <View style={styles.inputRow}>
              <Ionicons name="lock-closed-outline" size={18} color={COLORS.slate400} />
              <TextInput
                style={styles.input}
                placeholder="Votre mot de passe"
                placeholderTextColor={COLORS.slate400}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={8}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={COLORS.slate500}
                />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.loginBtn, loading && styles.btnDisabled]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="log-in-outline" size={19} color={COLORS.white} />
            )}
            <Text style={styles.loginBtnText}>
              {loading ? 'Connexion...' : 'Se connecter à mon espace citoyen'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.demoBtn} onPress={fillDemoCitizen}>
            <Ionicons name="sparkles-outline" size={15} color={COLORS.navy900} />
            <Text style={styles.demoBtnText}>
              Remplir le compte citoyen de démonstration
            </Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Nouvel usager CIVICA ?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={styles.footerLink}>Créer un compte citoyen</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardSafeScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.surfaceBlue,
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 14,
  },
  brandHeader: {
    alignItems: 'center',
    gap: 6,
  },
  logoWrap: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 21,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.slate600,
    textAlign: 'center',
    lineHeight: 19,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate700,
  },
  inputRow: {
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
    color: COLORS.slate900,
  },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy900,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    marginTop: 2,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  loginBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.blue50,
    borderWidth: 1,
    borderColor: COLORS.blue100,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
  },
  demoBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.slate100,
    marginVertical: 2,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  footerText: {
    fontSize: 13,
    color: COLORS.slate600,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.blue700,
  },
});

