import React from 'react';
import { Platform, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CivicaIaFloatingAssistant } from '../components/CivicaIaAssistant';
import { LoadingView } from '../components/LoadingView';
import { COLORS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { DeposerDossierScreen } from '../screens/DeposerDossierScreen';
import { DossierDetailScreen } from '../screens/DossierDetailScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { MesDossiersScreen } from '../screens/MesDossiersScreen';
import { MesPaiementsScreen } from '../screens/MesPaiementsScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { SuiviScreen } from '../screens/SuiviScreen';
import { VerifyEmailScreen } from '../screens/VerifyEmailScreen';
import { MainTabParamList, RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const NAV_THEME = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: COLORS.slate50,
    card: COLORS.white,
    text: COLORS.slate900,
    border: COLORS.slate200,
    primary: COLORS.navy900,
  },
};

const MainTabsNavigator: React.FC = () => {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 8);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: {
          backgroundColor: COLORS.navy950,
        },
        headerTintColor: COLORS.white,
        headerTitleStyle: {
          fontWeight: '800',
          fontSize: 16,
        },
        headerShadowVisible: false,
        tabBarActiveTintColor: COLORS.navy900,
        tabBarInactiveTintColor: COLORS.slate400,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopColor: COLORS.slate200,
          borderTopWidth: 1,
          height: 56 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home-outline';
          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Suivi') {
            iconName = focused ? 'search' : 'search-outline';
          } else if (route.name === 'MesDossiers') {
            iconName = focused ? 'folder-open' : 'folder-open-outline';
          } else if (route.name === 'Compte') {
            iconName = focused ? 'person-circle' : 'person-circle-outline';
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: 'Accueil',
          headerShown: false,
        }}
      />
      <Tab.Screen
        name="Suivi"
        component={SuiviScreen}
        options={{
          title: 'Suivi',
          headerTitle: 'Suivi public de dossier',
        }}
      />
      <Tab.Screen
        name="MesDossiers"
        component={MesDossiersScreen}
        options={{
          title: 'Mes dossiers',
          headerTitle: 'Mes dossiers citoyens',
        }}
      />
      <Tab.Screen
        name="Compte"
        component={ProfileScreen}
        options={{
          title: 'Compte',
          headerTitle: 'Mon compte citoyen',
        }}
      />
    </Tab.Navigator>
  );
};

export const AppNavigator: React.FC = () => {
  const { isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return <LoadingView message="Initialisation de votre espace citoyen CIVICA..." />;
  }

  return (
    <View style={{ flex: 1 }}>
      <NavigationContainer theme={NAV_THEME}>
        <Stack.Navigator
          screenOptions={{
            headerStyle: {
              backgroundColor: COLORS.navy950,
            },
            headerTintColor: COLORS.white,
            headerTitleStyle: {
              fontWeight: '800',
              fontSize: 16,
            },
            headerShadowVisible: false,
            contentStyle: {
              backgroundColor: COLORS.slate50,
            },
          }}
        >
          <Stack.Screen
            name="MainTabs"
            component={MainTabsNavigator}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="DossierDetail"
            component={DossierDetailScreen}
            options={({ route }) => ({
              title: route.params?.numeroSuivi || 'Détail du dossier',
            })}
          />
          <Stack.Screen
            name="DeposerDossier"
            component={DeposerDossierScreen}
            options={{
              title: 'Déposer une démarche',
            }}
          />
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{
              title: 'Connexion Citoyen',
            }}
          />
          <Stack.Screen
            name="Register"
            component={RegisterScreen}
            options={{
              title: 'Créer un compte citoyen',
            }}
          />
          <Stack.Screen
            name="VerifyEmail"
            component={VerifyEmailScreen}
            options={{
              title: 'Vérification e-mail',
            }}
          />
          <Stack.Screen
            name="EditProfile"
            component={EditProfileScreen}
            options={{
              title: 'Profil & sécurité',
            }}
          />
          <Stack.Screen
            name="MesPaiements"
            component={MesPaiementsScreen}
            options={{
              title: 'Paiements & quittances',
            }}
          />
          <Stack.Screen
            name="Notifications"
            component={NotificationsScreen}
            options={{
              title: 'Alertes & activités',
            }}
          />
        </Stack.Navigator>
      </NavigationContainer>
      <CivicaIaFloatingAssistant />
    </View>
  );
};

