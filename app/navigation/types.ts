import { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  Home: undefined;
  Suivi: { prefillNumero?: string } | undefined;
  MesDossiers: undefined;
  Compte: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  DossierDetail: { numeroSuivi: string };
  DeposerDossier:
    | {
        demarcheCode?: string;
        varianteCircuit?: string;
      }
    | undefined;
  Login:
    | {
        prefillEmail?: string;
        redirectTo?: 'DeposerDossier' | 'MesDossiers' | 'Notifications' | 'MesPaiements';
      }
    | undefined;
  Register: undefined;
  VerifyEmail: { email: string };
  EditProfile: undefined;
  MesPaiements: undefined;
  Notifications: undefined;
};

