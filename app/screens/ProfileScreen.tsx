import React, { useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CivicaLogo } from '../components/CivicaLogo';
import { InfoBanner } from '../components/InfoBanner';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { MainTabParamList, RootStackParamList } from '../navigation/types';

type ProfileNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Compte'>,
  NativeStackNavigationProp<RootStackParamList>
>;

interface MenuRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  iconColor?: string;
  onPress: () => void;
}

const MenuRow: React.FC<MenuRowProps> = ({
  icon,
  title,
  subtitle,
  iconColor = COLORS.navy900,
  onPress,
}) => (
  <TouchableOpacity style={styles.menuRow} onPress={onPress} activeOpacity={0.8}>
    <View style={styles.menuIconWrap}>
      <Ionicons name={icon} size={20} color={iconColor} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={styles.menuTitle}>{title}</Text>
      {subtitle ? (
        <Text style={styles.menuSub} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </View>
    <Ionicons name="chevron-forward" size={18} color={COLORS.slate400} />
  </TouchableOpacity>
);

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<ProfileNavProp>();
  const { isAuthenticated, user, logout } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);

  const initials = user
    ? `${user.prenom?.charAt(0) || ''}${user.nom?.charAt(0) || ''}`.toUpperCase()
    : 'CI';

  const handleLogout = async () => {
    setConfirmLogout(false);
    await logout();
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {isAuthenticated && user ? (
        <>
          {/* Carte Profil Citoyen */}
          <View style={[styles.profileHero, SHADOWS.card]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials || 'CI'}</Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.rolePill}>
                <Ionicons name="shield-checkmark" size={12} color={COLORS.emerald700} />
                <Text style={styles.rolePillText}>Compte Citoyen vérifié</Text>
              </View>
              <Text style={styles.fullName}>
                {user.prenom} {user.nom}
              </Text>
              <Text style={styles.contactLine}>{user.email}</Text>
              {user.telephone ? (
                <Text style={styles.contactLine}>{user.telephone}</Text>
              ) : null}
            </View>
          </View>

          {/* Actions compte citoyen */}
          <View style={[styles.menuCard, SHADOWS.card]}>
            <MenuRow
              icon="person-outline"
              title="Modifier mon profil & mot de passe"
              subtitle="Nom, prénom, téléphone et sécurité"
              onPress={() => navigation.navigate('EditProfile')}
            />
            <View style={styles.divider} />
            <MenuRow
              icon="receipt-outline"
              title="Mes quittances & paiements"
              subtitle="Historique MoMo, Orange Money, Carte & RIB"
              iconColor={COLORS.emerald700}
              onPress={() => navigation.navigate('MesPaiements')}
            />
            <View style={styles.divider} />
            <MenuRow
              icon="notifications-outline"
              title="Alertes & activités de mes dossiers"
              subtitle="Validations, transferts et compléments"
              iconColor={COLORS.blue700}
              onPress={() => navigation.navigate('Notifications')}
            />
            <View style={styles.divider} />
            <MenuRow
              icon="add-circle-outline"
              title="Déposer un nouveau dossier"
              subtitle="Assistant guidé avec scan caméra"
              iconColor={COLORS.emerald600}
              onPress={() => navigation.navigate('DeposerDossier')}
            />
          </View>
        </>
      ) : (
        <View style={[styles.guestCard, SHADOWS.card]}>
          <View style={styles.logoWrap}>
            <CivicaLogo size={42} />
          </View>
          <Text style={styles.guestTitle}>Espace Citoyen CIVICA</Text>
          <Text style={styles.guestSub}>
            Connectez-vous ou créez votre compte citoyen pour déposer vos demandes administratives et recevoir vos quittances.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => navigation.navigate('Login')}
          >
            <Ionicons name="log-in-outline" size={18} color={COLORS.white} />
            <Text style={styles.primaryBtnText}>Se connecter</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('Register')}
          >
            <Ionicons name="person-add-outline" size={18} color={COLORS.navy900} />
            <Text style={styles.secondaryBtnText}>Créer un compte citoyen</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Assistance citoyenne */}
      <View style={[styles.menuCard, SHADOWS.card]}>
        <MenuRow
          icon="logo-whatsapp"
          title="Support citoyen WhatsApp"
          subtitle="+237 696 73 18 37"
          iconColor="#16a34a"
          onPress={() => Linking.openURL('https://wa.me/237696731837')}
        />
      </View>

      <InfoBanner
        variant="info"
        title="Périmètre strictement citoyen"
        message="Cette application mobile est dédiée aux démarches des usagers citoyens. Les agents instructeurs et responsables doivent utiliser l'application Web CIVICA."
      />

      {isAuthenticated ? (
        confirmLogout ? (
          <View style={[styles.confirmBox, SHADOWS.card]}>
            <Text style={styles.confirmText}>
              Voulez-vous vraiment vous déconnecter de cet appareil ?
            </Text>
            <View style={styles.confirmRow}>
              <TouchableOpacity
                style={[styles.cancelBtn, { flex: 1 }]}
                onPress={() => setConfirmLogout(false)}
              >
                <Text style={styles.cancelBtnText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.logoutConfirmBtn, { flex: 1 }]}
                onPress={handleLogout}
              >
                <Text style={styles.logoutConfirmText}>Déconnecter</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() => setConfirmLogout(true)}
          >
            <Ionicons name="log-out-outline" size={18} color={COLORS.rose700} />
            <Text style={styles.logoutBtnText}>Se déconnecter</Text>
          </TouchableOpacity>
        )
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.slate50,
  },
  content: {
    padding: 16,
    paddingBottom: 96,
    gap: 14,
  },
  profileHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.navy950,
    borderRadius: RADIUS.xl,
    padding: 18,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.cmGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.navy950,
  },
  rolePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.emerald50,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  rolePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.emerald700,
  },
  fullName: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.white,
  },
  contactLine: {
    fontSize: 12,
    color: '#cbd5e1',
  },
  menuCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.slate50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  menuSub: {
    fontSize: 12,
    color: COLORS.slate500,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.slate100,
    marginHorizontal: 14,
  },
  guestCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
  },
  logoWrap: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  guestSub: {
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
    marginTop: 4,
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
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.rose50,
    borderWidth: 1,
    borderColor: COLORS.rose100,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
  },
  logoutBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.rose700,
  },
  confirmBox: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.rose100,
    borderRadius: RADIUS.lg,
    padding: 14,
    gap: 10,
  },
  confirmText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate800,
    textAlign: 'center',
  },
  confirmRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    backgroundColor: COLORS.slate100,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.slate700,
  },
  logoutConfirmBtn: {
    backgroundColor: COLORS.rose600,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
    alignItems: 'center',
  },
  logoutConfirmText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.white,
  },
});

