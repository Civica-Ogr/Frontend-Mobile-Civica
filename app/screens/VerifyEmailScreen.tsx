import React, { useEffect, useState } from 'react';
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
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { authService, CitizenOnlyRoleError } from '../services/authService';
import { extractApiErrorMessage } from '../utils/formatters';

type VerifyNavProp = NativeStackNavigationProp<RootStackParamList, 'VerifyEmail'>;

export const VerifyEmailScreen: React.FC = () => {
  const navigation = useNavigation<VerifyNavProp>();
  const route = useRoute<RouteProp<RootStackParamList, 'VerifyEmail'>>();
  const { login } = useAuth();

  const [email, setEmail] = useState(route.params?.email || '');
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(
    'Un code de validation à 6 chiffres vient d’être envoyé à votre adresse e-mail.'
  );

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.replace(/\D/g, '').trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Veuillez renseigner une adresse e-mail valide.');
      return;
    }
    if (cleanCode.length !== 6) {
      setError('Veuillez saisir le code exact à 6 chiffres reçu par e-mail.');
      return;
    }

    setVerifying(true);
    setError(null);
    setInfoMessage(null);
    try {
      const jwt = await authService.verifyEmail({
        email: cleanEmail,
        code: cleanCode,
      });
      await login(jwt);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      navigation.reset({
        index: 0,
        routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
      });
    } catch (err) {
      if (err instanceof CitizenOnlyRoleError) {
        setError(err.message);
      } else {
        setError(
          extractApiErrorMessage(
            err,
            'Code invalide ou expiré. Vérifiez votre saisie ou demandez un nouveau code.'
          )
        );
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Renseignez votre adresse e-mail avant de renvoyer le code.');
      return;
    }

    setResending(true);
    setError(null);
    try {
      const res = await authService.resendCode({ email: cleanEmail });
      setInfoMessage(res.message || 'Un nouveau code de confirmation a été envoyé.');
      setCooldown(60);
    } catch (err) {
      setError(
        extractApiErrorMessage(err, "Impossible de renvoyer le code d'activation.")
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <KeyboardSafeScrollView
      containerStyle={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.headerCenter}>
            <View style={styles.logoWrap}>
              <CivicaLogo size={42} />
            </View>
            <Text style={styles.title}>Vérification de votre e-mail</Text>
            <Text style={styles.subtitle}>
              Confirmez votre identité citoyenne pour activer votre espace personnel CIVICA.
            </Text>
          </View>

          {infoMessage ? <InfoBanner variant="info" message={infoMessage} /> : null}
          {error ? <InfoBanner variant="error" message={error} /> : null}

          <View style={styles.field}>
            <Text style={styles.label}>Adresse e-mail</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="citoyen@exemple.cm"
              placeholderTextColor={COLORS.slate400}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Code à 6 chiffres (OTP)</Text>
            <TextInput
              style={styles.otpInput}
              value={code}
              onChangeText={(txt) => setCode(txt.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              placeholderTextColor={COLORS.slate300}
              keyboardType="number-pad"
              maxLength={6}
              textAlign="center"
            />
          </View>

          <TouchableOpacity
            style={[styles.verifyBtn, verifying && styles.btnDisabled]}
            onPress={handleVerify}
            disabled={verifying}
            activeOpacity={0.85}
          >
            {verifying ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="checkmark-circle-outline" size={19} color={COLORS.white} />
            )}
            <Text style={styles.verifyBtnText}>
              {verifying ? 'Validation en cours...' : 'Valider et accéder à mon compte'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.resendBtn,
              (resending || cooldown > 0) && styles.btnDisabled,
            ]}
            onPress={handleResend}
            disabled={resending || cooldown > 0}
          >
            {resending ? (
              <ActivityIndicator size="small" color={COLORS.navy900} />
            ) : (
              <Ionicons name="mail-unread-outline" size={16} color={COLORS.navy900} />
            )}
            <Text style={styles.resendBtnText}>
              {cooldown > 0
                ? `Renvoyer le code dans ${cooldown}s`
                : 'Renvoyer le code de validation'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backLink}
            onPress={() => navigation.navigate('Login', { prefillEmail: email })}
          >
            <Text style={styles.backLinkText}>Retour à la connexion</Text>
          </TouchableOpacity>
        </View>
    </KeyboardSafeScrollView>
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
  headerCenter: {
    alignItems: 'center',
    gap: 8,
  },
  logoWrap: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.slate900,
    textAlign: 'center',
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
  input: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.slate900,
  },
  otpInput: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1.5,
    borderColor: COLORS.navy900,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 10,
    color: COLORS.navy900,
  },
  verifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.emerald600,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  verifyBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.white,
  },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.blue50,
    borderWidth: 1,
    borderColor: COLORS.blue100,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
  },
  resendBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  backLink: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  backLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.blue700,
  },
});

