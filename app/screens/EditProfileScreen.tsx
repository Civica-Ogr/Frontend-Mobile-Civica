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
import * as Haptics from 'expo-haptics';
import { InfoBanner } from '../components/InfoBanner';
import { KeyboardSafeScrollView } from '../components/KeyboardSafeScrollView';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { profilService } from '../services/profilService';
import {
  evaluatePasswordStrength,
  extractApiErrorMessage,
} from '../utils/formatters';

export const EditProfileScreen: React.FC = () => {
  const { user, refreshUser } = useAuth();

  const [nom, setNom] = useState(user?.nom || '');
  const [prenom, setPrenom] = useState(user?.prenom || '');
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    variant: 'success' | 'error';
    message: string;
  } | null>(null);

  const [ancienMotDePasse, setAncienMotDePasse] = useState('');
  const [nouveauMotDePasse, setNouveauMotDePasse] = useState('');
  const [confirmationMotDePasse, setConfirmationMotDePasse] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{
    variant: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setNom(user.nom || '');
      setPrenom(user.prenom || '');
      setTelephone(user.telephone || '');
    }
  }, [user]);

  const strength = evaluatePasswordStrength(nouveauMotDePasse);

  const handleSaveProfile = async () => {
    const cleanNom = nom.trim();
    const cleanPrenom = prenom.trim();
    const cleanPhone = telephone.replace(/[\s-]/g, '').trim();

    if (!cleanNom || !cleanPrenom) {
      setProfileFeedback({
        variant: 'error',
        message: 'Le nom et le prénom ne peuvent pas être vides.',
      });
      return;
    }
    if (cleanPhone && !/^(\+?237)?[62]\d{8}$/.test(cleanPhone)) {
      setProfileFeedback({
        variant: 'error',
        message: 'Format de téléphone camerounais invalide (ex: +237677889900).',
      });
      return;
    }

    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      await profilService.updateProfil({
        nom: cleanNom,
        prenom: cleanPrenom,
        telephone: cleanPhone || undefined,
      });
      await refreshUser();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setProfileFeedback({
        variant: 'success',
        message: 'Vos informations citoyennes ont été mises à jour.',
      });
    } catch (err) {
      setProfileFeedback({
        variant: 'error',
        message: extractApiErrorMessage(err, 'Impossible de mettre à jour votre profil.'),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (!ancienMotDePasse || !nouveauMotDePasse) {
      setPwdFeedback({
        variant: 'error',
        message: 'Veuillez renseigner l’ancien et le nouveau mot de passe.',
      });
      return;
    }
    if (nouveauMotDePasse.length < 6) {
      setPwdFeedback({
        variant: 'error',
        message: 'Le nouveau mot de passe doit comporter au moins 6 caractères.',
      });
      return;
    }
    if (nouveauMotDePasse !== confirmationMotDePasse) {
      setPwdFeedback({
        variant: 'error',
        message: 'La confirmation ne correspond pas au nouveau mot de passe.',
      });
      return;
    }

    setSavingPwd(true);
    setPwdFeedback(null);
    try {
      const res = await profilService.changePassword({
        ancienMotDePasse,
        nouveauMotDePasse,
        confirmationMotDePasse,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setAncienMotDePasse('');
      setNouveauMotDePasse('');
      setConfirmationMotDePasse('');
      setPwdFeedback({
        variant: 'success',
        message: res.message || 'Mot de passe modifié avec succès.',
      });
    } catch (err) {
      setPwdFeedback({
        variant: 'error',
        message: extractApiErrorMessage(
          err,
          "Impossible de changer le mot de passe. Vérifiez l'ancien mot de passe."
        ),
      });
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <KeyboardSafeScrollView
      containerStyle={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
        {/* Informations personnelles */}
        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.sectionTitle}>Identité citoyenne</Text>

          {profileFeedback ? (
            <InfoBanner
              variant={profileFeedback.variant}
              message={profileFeedback.message}
            />
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Adresse e-mail (identifiant)</Text>
            <View style={styles.readOnlyBox}>
              <Ionicons name="mail-outline" size={16} color={COLORS.slate500} />
              <Text style={styles.readOnlyText}>{user?.email || '—'}</Text>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Nom</Text>
            <TextInput
              style={styles.input}
              value={nom}
              onChangeText={setNom}
              placeholder="Nom de famille"
              placeholderTextColor={COLORS.slate400}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Prénom</Text>
            <TextInput
              style={styles.input}
              value={prenom}
              onChangeText={setPrenom}
              placeholder="Prénom"
              placeholderTextColor={COLORS.slate400}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Téléphone</Text>
            <TextInput
              style={styles.input}
              value={telephone}
              onChangeText={setTelephone}
              placeholder="+237 6XX XX XX XX"
              placeholderTextColor={COLORS.slate400}
              keyboardType="phone-pad"
            />
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, savingProfile && styles.btnDisabled]}
            onPress={handleSaveProfile}
            disabled={savingProfile}
          >
            {savingProfile ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="save-outline" size={18} color={COLORS.white} />
            )}
            <Text style={styles.primaryBtnText}>
              {savingProfile ? 'Enregistrement...' : 'Enregistrer mes informations'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Sécurité & Mot de passe */}
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.headerRow}>
            <Text style={styles.sectionTitle}>Sécurité du compte</Text>
            <TouchableOpacity onPress={() => setShowPasswords((v) => !v)}>
              <Text style={styles.togglePwdText}>
                {showPasswords ? 'Masquer' : 'Afficher'}
              </Text>
            </TouchableOpacity>
          </View>

          {pwdFeedback ? (
            <InfoBanner variant={pwdFeedback.variant} message={pwdFeedback.message} />
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Mot de passe actuel</Text>
            <TextInput
              style={styles.input}
              value={ancienMotDePasse}
              onChangeText={setAncienMotDePasse}
              placeholder="Votre mot de passe actuel"
              placeholderTextColor={COLORS.slate400}
              secureTextEntry={!showPasswords}
              autoCapitalize="none"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Nouveau mot de passe</Text>
            <TextInput
              style={styles.input}
              value={nouveauMotDePasse}
              onChangeText={setNouveauMotDePasse}
              placeholder="Minimum 6 caractères"
              placeholderTextColor={COLORS.slate400}
              secureTextEntry={!showPasswords}
              autoCapitalize="none"
            />
            {nouveauMotDePasse ? (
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
            <Text style={styles.label}>Confirmer le nouveau mot de passe</Text>
            <TextInput
              style={styles.input}
              value={confirmationMotDePasse}
              onChangeText={setConfirmationMotDePasse}
              placeholder="Répétez le nouveau mot de passe"
              placeholderTextColor={COLORS.slate400}
              secureTextEntry={!showPasswords}
              autoCapitalize="none"
            />
          </View>

          <TouchableOpacity
            style={[styles.secondaryActionBtn, savingPwd && styles.btnDisabled]}
            onPress={handleChangePassword}
            disabled={savingPwd}
          >
            {savingPwd ? (
              <ActivityIndicator size="small" color={COLORS.navy900} />
            ) : (
              <Ionicons name="key-outline" size={18} color={COLORS.navy900} />
            )}
            <Text style={styles.secondaryActionText}>
              {savingPwd ? 'Modification...' : 'Modifier mon mot de passe'}
            </Text>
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
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  togglePwdText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.blue700,
  },
  field: {
    gap: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate700,
  },
  readOnlyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.slate100,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  readOnlyText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.slate600,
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
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy900,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    marginTop: 2,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryActionBtn: {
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
  secondaryActionText: {
    color: COLORS.navy900,
    fontSize: 14,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.6,
  },
});

