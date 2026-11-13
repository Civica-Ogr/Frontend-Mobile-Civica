# 📱 CIVICA — Application Mobile Citoyenne

> **Application Mobile citoyenne : dépôt, numérisation de pièces et suivi en mobilité**  
> *Composant de la plateforme CIVICA (INF4027 — Master 1 Informatique · Université de Yaoundé I)*

---

## 🛠️ Stack Technologique

* **Framework :** React Native 0.76+
* **Écosystème & Outillage :** Expo SDK 52
* **Langage :** TypeScript
* **Client HTTP :** Axios
* **Fonctionnalités matérielles prévues :** 
  * Caméra pour scan de pièces justificatives
  * Notifications Push

---

## 📁 Structure du Projet

```text
├── App.tsx             # Écran d'accueil et racine applicative
├── app/
│   ├── screens/        # Écrans mobiles (Accueil, Suivi rapide, Dépôt)
│   ├── components/     # Composants visuels mobiles (Cartes de statut, Badges)
│   ├── services/       # Appels API REST Spring Boot
│   └── hooks/          # Gestion caméra et état réseau
├── assets/             # Icônes et logos de l'application
├── package.json        # Dépendances Expo et scripts
└── tsconfig.json       # Configuration TypeScript
```

---

## 🚀 Démarrage & Démonstration

### 1. Prérequis
* Node.js v18+ ou v20+
* Application **Expo Go** installée sur smartphone Android ou iOS (disponible sur Google Play Store et App Store)

### 2. Installation des dépendances
```bash
npm install
```

### 3. Lancer l'environnement Expo
```bash
npx expo start
```

### 4. Tester l'application
* Scannez le **QR Code** affiché dans le terminal avec l'appareil photo (iOS) ou via l'application **Expo Go** (Android).
* Ou appuyez sur `a` dans le terminal pour lancer sur un émulateur Android connecté.
* Ou appuyez sur `w` pour tester directement dans le navigateur Web.
