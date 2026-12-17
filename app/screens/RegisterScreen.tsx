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
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { InfoBanner } from '../components/InfoBanner';
import { KeyboardSafeScrollView } from '../components/KeyboardSafeScrollView';
import { TricolorBar } from '../components/TricolorBar';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { RootStackParamList } from '../navigation/types';
import { authService } from '../services/authService';
import {
  evaluatePasswordStrength,
  extractApiErrorMessage,
} from '../utils/formatters';

type RegisterNavProp = NativeStackNavigationProp<RootStackParamList, 'Register'>;

export const RegisterScreen: React.FC = () => {
  const navigation = useNavigation<RegisterNavProp>();

  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const strength = evaluatePasswordStrength(password);

  const handleSignup = async () => {
    const cleanNom = nom.trim();
    const cleanPrenom = prenom.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = telephone.replace(/[\s-]/g, '').trim();

    if (!cleanNom || !cleanPrenom) {
      setErrorMsg('Veuillez renseigner votre nom et votre prénom.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Veuillez saisir une adresse e-mail valide.');
      return;
    }
    if (cleanPhone && !/^(\+?237)?[62]\d{8}$/.test(cleanPhone)) {
      setErrorMsg(
        'Numéro de téléphone invalide. Exemple attendu : +237677889900 ou 677889900.'
      );
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      await authService.signup({
        nom: cleanNom,
        prenom: cleanPrenom,
        email: cleanEmail,
        telephone: cleanPhone || undefined,
        password,
      });
      navigation.replace('VerifyEmail', { email: cleanEmail });
    } catch (err) {
      setErrorMsg(
        extractApiErrorMessage(err, "Impossible de finaliser l'inscription citoyenne.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <TricolorBar height={3} />
      <KeyboardSafeScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.headerBox}>
            <View style={styles.badgePill}>
              <Ionicons name="shield-checkmark" size={14} color={COLORS.emerald700} />
              <Text style={styles.badgeText}>COMPTE CITOYEN UNIQUEMENT</Text>
            </View>
            <Text style={styles.title}>Créer un compte citoyen</Text>
            <Text style={styles.subtitle}>
              Un code à 6 chiffres vous sera envoyé par e-mail pour activer votre espace personnel.
            </Text>
          </View>

          {errorMsg ? <InfoBanner variant="error" message={errorMsg} /> : null}

          <View style={styles.rowFields}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>Nom *</Text>
              <TextInput
                style={styles.input}
                placeholder="Mbarga"
                placeholderTextColor={COLORS.slate400}
                value={nom}
                onChangeText={setNom}
              />
            </View>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>Prénom *</Text>
              <TextInput
                style={styles.input}
                placeholder="Nadine"
                placeholderTextColor={COLORS.slate400}
                value={prenom}
                onChangeText={setPrenom}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Adresse e-mail *</Text>
            <TextInput
              style={styles.input}
              placeholder="nadine.mbarga@exemple.cm"
              placeholderTextColor={COLORS.slate400}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Téléphone Cameroun (optionnel)</Text>
            <TextInput
              style={styles.input}
              placeholder="+237 6XX XX XX XX"
              placeholderTextColor={COLORS.slate400}
              value={telephone}
              onChangeText={setTelephone}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Mot de passe *</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Minimum 6 caractères"
                placeholderTextColor={COLORS.slate400}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={COLORS.slate500}
                />
              </TouchableOpacity>
            </View>

            {password ? (
              <View style={styles.strengthRow}>
                <View style={styles.strengthTrack}>
                  {[1, 2, 3, 4].map((lvl) => (
                    <View
                      key={lvl}
                      style={[
                        styles.strengthBar,
                        {
                          backgroundColor:
                            strength.score >= lvl ? strength.color : COLORS.slate200,
                        },
                      ]}
                    />
                  ))}
                </View>
                <Text style={[styles.strengthLabel, { color: strength.color }]}>
                  {strength.label}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Confirmer le mot de passe *</Text>
            <TextInput
              style={styles.input}
              placeholder="Répétez votre mot de passe"
              placeholderTextColor={COLORS.slate400}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
          </View>

          <TouchableOpacity
            style={[styles.submitBtn, loading && styles.btnDisabled]}
            onPress={handleSignup}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="person-add-outline" size={18} color={COLORS.white} />
            )}
            <Text style={styles.submitBtnText}>
              {loading ? 'Création du compte...' : 'Créer mon compte citoyen'}
            </Text>
          </TouchableOpacity>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Vous avez déjà un compte ?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.footerLink}>Se connecter</Text>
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
    gap: 13,
  },
  headerBox: {
    gap: 6,
  },
  badgePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.emerald50,
    borderWidth: 1,
    borderColor: COLORS.emerald100,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.emerald700,
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 21,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.slate600,
    lineHeight: 18,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 10,
  },
  field: {
    gap: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate700,
  },
  input: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.slate900,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    gap: 8,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.slate900,
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  strengthTrack: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  strengthLabel: {
    fontSize: 11,
    fontWeight: '800',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.emerald600,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    marginTop: 4,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  submitBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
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

