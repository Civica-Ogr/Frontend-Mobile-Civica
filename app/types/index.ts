// Types TypeScript strictement synchronisés avec les DTOs Spring Boot (Espace Citoyen uniquement)

export type Role =
  | 'ROLE_CITOYEN'
  | 'ROLE_AGENT'
  | 'ROLE_SOUS_RESPONSABLE'
  | 'ROLE_RESPONSABLE'
  | 'ROLE_SUPER_ADMIN';

export type StatutDossier =
  | 'BROUILLON'
  | 'SOUMIS'
  | 'EN_VERIFICATION'
  | 'TRANSFERE'
  | 'VALIDE'
  | 'REJETE'
  | 'RETIRE';

export type StatutPiece = 'EN_ATTENTE' | 'CONFORME' | 'NON_CONFORME';

export type ModePaiement =
  | 'MOMO'
  | 'OM'
  | 'CARTE_BANCAIRE'
  | 'COMPTE_BANCAIRE'
  | 'MTN_MOMO'
  | 'ORANGE_MONEY'
  | 'GUICHET_TRESOR';

export type StatutPaiement = 'EN_ATTENTE' | 'CONFIRME' | 'ECHOUE';

export interface Utilisateur {
  id: number;
  email: string;
  nom: string;
  prenom: string;
  telephone?: string;
  role: Role;
  actif?: boolean;
  emailVerifie?: boolean;
  createdAt?: string;
}

export interface JwtResponse {
  token: string;
  type: string;
  id: number;
  email: string;
  nom: string;
  prenom: string;
  telephone?: string;
  role: Role;
}

export interface LoginRequest {
  identifiant: string;
  password: string;
}

export interface SignupRequest {
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
  password: string;
}

export interface VerifyEmailRequest {
  email: string;
  code: string;
}

export interface ResendCodeRequest {
  email: string;
}

export interface UpdateProfileRequest {
  nom: string;
  prenom: string;
  telephone?: string;
}

export interface ChangePasswordRequest {
  ancienMotDePasse: string;
  nouveauMotDePasse: string;
  confirmationMotDePasse?: string;
}

export interface ServiceAdministratif {
  id: number;
  code: string;
  nom: string;
  organisationId?: number;
  organisationCode?: string;
  organisationNom?: string;
  actif?: boolean;
}

export interface Demarche {
  id?: number;
  code: string;
  titre: string;
  description: string;
  delaiIndicatifJours: number;
  actif: boolean;
}

export interface PieceJustificative {
  id: number;
  intitule: string;
  typeMime: string;
  nomFichierStocke: string;
  tailleOctets: number;
  statutValidation: StatutPiece;
  observationsIa?: string;
  urlTelechargement: string;
  uploadedAt: string;
}

export interface HistoriqueDossier {
  id: number;
  numeroSuivi?: string;
  agentNom: string;
  serviceSourceNom?: string;
  serviceCibleNom?: string;
  statutPrecedent?: StatutDossier;
  nouveauStatut: StatutDossier;
  actionEffectuee: string;
  commentaire?: string;
  timestamp: string;
}

export interface Dossier {
  id: number;
  numeroSuivi: string;
  citoyenId: number;
  citoyenNomComplet: string;
  citoyenEmail: string;
  citoyenTelephone?: string;
  demarcheCode: string;
  demarcheTitre: string;
  delaiIndicatifJours: number;
  serviceCourantId?: number;
  serviceCourantNom?: string;
  organisationNom?: string;
  statut: StatutDossier;
  priorite: string;
  motifRejet?: string;
  createdAt: string;
  updatedAt: string;
  pieces: PieceJustificative[];
  historiques: HistoriqueDossier[];
}

export interface DepotDossierRequest {
  demarcheCode: string;
  serviceId?: number;
  priorite?: 'NORMALE' | 'URGENTE' | string;
  varianteCircuit?: string;
  paiementReference?: string;
}

export interface AllocationRule {
  organisationCode: string;
  organisationNom: string;
  libelleQuotePart: string;
  pourcentage: number;
  montantPrevu: number;
}

export interface BaremePaiement {
  demarcheCode: string;
  demarcheTitre: string;
  varianteCircuit: string;
  montantTotal: number;
  devise: string;
  gratuit: boolean;
  referenceLegale: string;
  repartitionPrevue: AllocationRule[];
}

export interface PaymentAllocation {
  id: number;
  paiementId: number;
  referenceTransaction: string;
  numeroSuivi: string;
  walletId: number;
  organisationId: number;
  organisationCode: string;
  organisationNom: string;
  libelleQuotePart: string;
  pourcentage: number;
  montantAlloue: number;
  devise: string;
  createdAt: string;
}

export interface Paiement {
  id: number;
  referenceTransaction: string;
  quittanceNumero?: string;
  numeroSuivi: string;
  demarcheCode: string;
  demarcheTitre: string;
  serviceId?: number;
  citoyenNomComplet: string;
  montantTotal: number;
  devise: string;
  modePaiement: ModePaiement;
  instrumentMasque?: string;
  varianteCircuit?: string;
  statut: StatutPaiement;
  createdAt: string;
  confirmedAt?: string;
  allocations: PaymentAllocation[];
}

export interface DossierFinanceResume {
  numeroSuivi: string;
  dejaPaye: boolean;
  bareme: BaremePaiement;
  paiementConfirme?: Paiement | null;
  historiquePaiements: Paiement[];
}

export interface InitierPaiementRequest {
  numeroSuivi?: string;
  demarcheCode?: string;
  serviceId?: number;
  modePaiement: ModePaiement;
  varianteCircuit?: string;
  numeroInstrument?: string;
  simulerEchec?: boolean;
}

export interface CircuitEvaluationResult {
  procedure: string;
  varianteSelectionnee: 'NORMALE' | 'TARDIVE' | 'JUDICIAIRE' | string;
  libelle: string;
  conditionEbnfVerifiee: string;
  fraisFcfa: number;
  delaiIndicatifJours: number;
  piecesRequises: {
    code: string;
    intitule: string;
    obligatoire: boolean;
  }[];
  workflow: {
    ordre: number;
    codeEtape: string;
    serviceCode: string;
    organisationCode: string;
    roleRequis: string;
    action: string;
  }[];
}

export interface SelectedMobileFile {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
  webFile?: File;
}

// ==============================================================================
// CIVICA IA (CHAPITRE 8 - GEMINI REST + REPLI DETERMINISTE + AUDIT)
// ==============================================================================

export interface AuditCompletudeDto {
  numeroSuivi: string;
  demarcheCode: string;
  demarcheTitre: string;
  scoreCompletude: number;
  complet: boolean;
  piecesDetectees: string[];
  piecesManquantes: string[];
  recommandations: string[];
  syntheseAnalyse: string;
  avisIa: 'FAVORABLE' | 'DEFAVORABLE' | 'COMPLEMENT_REQUIS' | string;
  sourceProvider?: 'GEMINI_REST' | 'FALLBACK_DETERMINISTE' | string;
  modeleUtilise?: string;
  modeDegrade?: boolean;
  niveauConfiance?: string;
  latenceMs?: number;
  suggestionId?: number;
}

export interface IaStatusDto {
  geminiConfigure: boolean;
  fournisseurActif: string;
  modelePrincipal: string;
  modeleFallback: string;
  timeoutMs: number;
  regleCardinale: string;
}

export interface PrecheckCompletudeRequest {
  demarcheCode: string;
  varianteCircuit?: string;
  intitulesPieces: string[];
}

export interface CivicaIaMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CivicaIaChatRequest {
  question: string;
  numeroSuivi?: string;
  demarcheCode?: string;
  pageContexte?: string;
  historique?: CivicaIaMessage[];
}

export interface CivicaIaChatResponse {
  reponse: string;
  sourceProvider: 'GEMINI_REST' | 'FALLBACK_DETERMINISTE' | string;
  modeleUtilise: string;
  modeDegrade: boolean;
  latenceMs: number;
  avertissement?: string;
  suggestionsRapides: string[];
}

export interface ReformulateRejectionRequest {
  motifTechnique?: string;
  contexte?: string;
}

export interface ReformulateRejectionResponse {
  numeroSuivi: string;
  motifOriginal: string;
  suggestionCourtoise: string;
  sourceProvider: 'GEMINI_REST' | 'FALLBACK_DETERMINISTE' | string;
  modeleUtilise: string;
  modeDegrade: boolean;
  latenceMs: number;
  suggestionId?: number;
}

export interface AiSuggestionDto {
  id: number;
  numeroSuivi?: string;
  typeAssistance: string;
  fournisseur: string;
  modele: string;
  suggestionIssuIa: boolean;
  modeDegrade: boolean;
  demandeurNom?: string;
  validateurNom?: string;
  accepteeParAgent?: boolean | null;
  latenceMs?: number;
  createdAt: string;
}


