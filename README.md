# Frontend Mobile CIVICA — Application Citoyen

Application mobile multiplateforme (**Android**, **iOS** via Expo Go, et **Web**) dédiée **exclusivement aux comptes citoyens (`ROLE_CITOYEN`)** de la plateforme **CIVICA** (dépôt de démarches administratives au Cameroun, numérisation caméra/PDF des pièces justificatives, suivi temps réel, simulateur EBNF Acte de Naissance, paiements simulés Mobile Money / Carte / Trésor et quittances exportables).

> **Périmètre strictement citoyen :** les comptes administratifs (`ROLE_AGENT`, `ROLE_SOUS_RESPONSABLE`, `ROLE_RESPONSABLE`, `ROLE_SUPER_ADMIN`) sont bloqués sur mobile avec invitation à utiliser le portail Web CIVICA (`Frontend-Web-Civica`).

---

## Prérequis & Lancement

1. Démarrer le backend **Spring Boot** (`Backend-Civica`, port `8080` par défaut).
2. Installer les dépendances et lancer Expo :

```bash
cd Frontend-Mobile-Civica
npm install
npm start
```

Scripts utiles :

- `npm start` : lance Expo Dev Server (QR Code pour Expo Go Android/iOS).
- `npm run web` : lance l'application dans le navigateur.
- `npm run android` / `npm run ios` : ouvre directement sur émulateur/simulateur.
- `npm run typecheck` : exécute la vérification TypeScript (`tsc --noEmit`).

---

## Configuration de l'adresse API Backend

L'application détecte automatiquement l'URL du backend dans `app/config/apiConfig.ts` :

- **Web (`localhost`)** : `http://localhost:8080`
- **Téléphone physique via Expo Go** : reprend automatiquement l'IP LAN du serveur Expo (`http://<IP_LAN>:8080`)
- **Émulateur Android** : `http://10.0.2.2:8080`
- **Variable d'environnement optionnelle** : `EXPO_PUBLIC_API_BASE_URL`

Vous pouvez également modifier et tester l'URL API en direct depuis l'application via **Compte > Serveur backend API** (ou le bouton **Serveur** en haut de l'Accueil).

---

## Architecture du projet

```text
Frontend-Mobile-Civica/
├── App.tsx
├── index.ts
├── app.json
├── package.json
├── tsconfig.json
├── assets/
│   ├── icon.png
│   ├── adaptive-icon.png
│   ├── splash-icon.png
│   └── favicon.png
└── app/
    ├── components/          # UI réutilisable (Logo, StatusBadge, PieceUploadCard, PaymentPanel, CircuitSimulatorModal, TimelineSuivi, CivicaIaAssistant...)
    ├── config/              # Détection & surcharge de l'URL backend (apiConfig.ts)
    ├── constants/           # Charte graphique CIVICA (theme.ts)
    ├── context/             # AuthContext citoyen (session JWT persistée & filtrage ROLE_CITOYEN)
    ├── hooks/               # Capture caméra/galerie/PDF & vérification santé API
    ├── navigation/          # AppNavigator (Bottom Tabs + Native Stack) & types
    ├── screens/             # Écrans citoyen (Accueil, Suivi, Détail dossier, Dépôt 4 étapes, Mes dossiers, Paiements, Notifications, Profil, Connexion/Inscription/OTP, Serveur)
    ├── services/            # Clients REST alignés sur Backend-Civica
    ├── types/               # Interfaces TypeScript synchronisées avec les DTOs Java
    └── utils/               # Stockage sécurisé, formatteurs FCFA/dates, presets pièces/tarifs
```
