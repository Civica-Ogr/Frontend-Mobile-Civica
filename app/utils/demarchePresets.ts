import { ModePaiement } from '../types';

export interface PieceSuggestion {
  intitule: string;
  description: string;
  obligatoire: boolean;
}

export function getPiecesRequisesByDemarche(
  demarcheCode: string,
  varianteCircuit?: string
): PieceSuggestion[] {
  if (demarcheCode === 'DEM-ACTE-NAISS') {
    if (varianteCircuit === 'NORMALE') {
      return [
        {
          intitule: 'Attestation ou déclaration de naissance (hôpital / maternité)',
          description: 'Signée par le médecin ou la sage-femme',
          obligatoire: true,
        },
        {
          intitule: 'Copies des CNI des deux parents',
          description: 'Documents d’identité lisibles (recto/verso)',
          obligatoire: true,
        },
        {
          intitule: 'Copies des CNI de deux témoins majeurs',
          description: 'Obligatoire pour l’enregistrement sur registre',
          obligatoire: true,
        },
      ];
    }
    if (varianteCircuit === 'TARDIVE') {
      return [
        {
          intitule: 'Requête timbrée adressée au Procureur de la République',
          description: 'Circuit déclaration tardive (91 à 365 jours)',
          obligatoire: true,
        },
        {
          intitule: 'Certificat médical d’accouchement ou attestation chef de quartier',
          description: 'Justificatif du lieu et de la date de naissance',
          obligatoire: true,
        },
        {
          intitule: 'Copies des CNI des parents et de deux témoins majeurs',
          description: 'Pièces d’identité en cours de validité',
          obligatoire: true,
        },
      ];
    }
    if (varianteCircuit === 'JUDICIAIRE') {
      return [
        {
          intitule: 'Requête timbrée adressée au Président du TPI',
          description: 'Demande de jugement supplétif (> 365 jours)',
          obligatoire: true,
        },
        {
          intitule: 'Certificat de non-inscription sur les registres d’état civil',
          description: 'Délivré par le centre d’état civil du lieu de naissance',
          obligatoire: true,
        },
        {
          intitule: 'Certificat médical d’âge apparent',
          description: 'Établi par un médecin assermenté',
          obligatoire: true,
        },
        {
          intitule: 'Pièces d’identité du requérant et de deux témoins majeurs',
          description: 'CNI lisibles',
          obligatoire: true,
        },
      ];
    }
    return [
      {
        intitule: "Déclaration d'accouchement ou ancien extrait d'acte",
        description: 'Document de référence pour établissement ou copie certifiée',
        obligatoire: true,
      },
      {
        intitule: 'Photocopies des CNI des parents',
        description: 'Documents d’identité lisibles',
        obligatoire: true,
      },
      {
        intitule: 'Copie de l’acte de mariage des parents',
        description: 'Facultatif si applicable',
        obligatoire: false,
      },
    ];
  }

  switch (demarcheCode) {
    case 'DEM-CNI':
      return [
        {
          intitule: "Copie certifiée conforme d'acte de naissance",
          description: 'Obligatoire pour vérification d’état civil',
          obligatoire: true,
        },
        {
          intitule: 'Certificat de nationalité camerounaise',
          description: 'Délivré par le tribunal de première instance',
          obligatoire: true,
        },
        {
          intitule: 'Ancienne CNI ou déclaration de perte',
          description: 'En cas de renouvellement ou perte',
          obligatoire: false,
        },
      ];
    case 'DEM-CASIER-JUD':
      return [
        {
          intitule: 'Photocopie de la Carte Nationale d’Identité (CNI)',
          description: 'CNI en cours de validité',
          obligatoire: true,
        },
        {
          intitule: 'Extrait d’acte de naissance',
          description: 'Pour confirmation de filiation',
          obligatoire: true,
        },
        {
          intitule: 'Certificat de domicile ou quittance',
          description: 'Justificatif de résidence actuelle',
          obligatoire: false,
        },
      ];
    default:
      return [
        {
          intitule: 'Document principal de la démarche',
          description: 'Photo nette ou PDF (max 20 Mo)',
          obligatoire: true,
        },
        {
          intitule: 'Pièce d’identité officielle',
          description: 'CNI ou Passeport en cours de validité',
          obligatoire: false,
        },
      ];
  }
}

export const VARIANTES_ACTE_NAISSANCE = [
  {
    value: 'EXTRAIT_COPIE',
    label: 'Copie certifiée / Extrait (1 000 FCFA)',
    shortLabel: 'Extrait / Copie (1 000 F)',
  },
  {
    value: 'NORMALE',
    label: 'Déclaration normale ≤ 90j (Gratuit — 0 FCFA)',
    shortLabel: 'Normale ≤ 90j (0 F)',
  },
  {
    value: 'TARDIVE',
    label: 'Déclaration tardive 91–365j / Parquet (1 500 FCFA)',
    shortLabel: 'Tardive 91-365j (1 500 F)',
  },
  {
    value: 'JUDICIAIRE',
    label: 'Jugement supplétif > 365j / TPI (5 000 FCFA)',
    shortLabel: 'Judiciaire > 365j (5 000 F)',
  },
];

export const PAYMENT_MODES: {
  value: ModePaiement;
  label: string;
  subtitle: string;
  accent: string;
}[] = [
  {
    value: 'MOMO',
    label: 'MTN MoMo',
    subtitle: 'Mobile Money (*126#)',
    accent: '#d97706',
  },
  {
    value: 'OM',
    label: 'Orange Money',
    subtitle: 'Orange Money (#150#)',
    accent: '#ea580c',
  },
  {
    value: 'CARTE_BANCAIRE',
    label: 'Carte Bancaire',
    subtitle: 'Visa / Mastercard / GIMAC',
    accent: '#0e2b5c',
  },
  {
    value: 'COMPTE_BANCAIRE',
    label: 'Compte Bancaire',
    subtitle: 'Virement / Prélèvement RIB',
    accent: '#047857',
  },
];

export function formatModePaiementLabel(mode?: string): string {
  switch ((mode || '').toUpperCase()) {
    case 'MOMO':
    case 'MTN_MOMO':
      return 'MTN Mobile Money (MoMo)';
    case 'OM':
    case 'ORANGE_MONEY':
      return 'Orange Money (OM)';
    case 'CARTE_BANCAIRE':
      return 'Carte Bancaire';
    case 'COMPTE_BANCAIRE':
      return 'Compte Bancaire (RIB/IBAN)';
    case 'GUICHET_TRESOR':
      return 'Guichet Trésor Public';
    default:
      return mode || 'Paiement CIVICA';
  }
}

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

