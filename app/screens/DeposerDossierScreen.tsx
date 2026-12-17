import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { CircuitSimulatorModal } from '../components/CircuitSimulatorModal';
import { triggerCivicaIaAsk } from '../components/CivicaIaAssistant';
import { InfoBanner } from '../components/InfoBanner';
import { KeyboardSafeScrollView } from '../components/KeyboardSafeScrollView';
import { LoadingView } from '../components/LoadingView';
import { PaymentPanel } from '../components/PaymentPanel';
import { PieceUploadCard } from '../components/PieceUploadCard';
import { StepIndicator } from '../components/StepIndicator';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { citoyenService } from '../services/citoyenService';
import { demarcheService } from '../services/demarcheService';
import { financeService } from '../services/financeService';
import {
  BaremePaiement,
  Demarche,
  Dossier,
  Paiement,
  SelectedMobileFile,
  ServiceAdministratif,
} from '../types';
import {
  getPiecesRequisesByDemarche,
  VARIANTES_ACTE_NAISSANCE,
} from '../utils/demarchePresets';
import { extractApiErrorMessage, formatXaf } from '../utils/formatters';

type DepotNavProp = NativeStackNavigationProp<RootStackParamList, 'DeposerDossier'>;

interface PieceSlotState {
  key: string;
  intitule: string;
  description?: string;
  obligatoire: boolean;
  editableIntitule: boolean;
  file: SelectedMobileFile | null;
  uploadStatus: 'IDLE' | 'UPLOADING' | 'UPLOADED' | 'FAILED';
  uploadError?: string;
}

const WIZARD_STEPS = ['Démarche', 'Détails', 'Pièces', 'Paiement', 'Confirmation'];

export const DeposerDossierScreen: React.FC = () => {
  const navigation = useNavigation<DepotNavProp>();
  const route = useRoute<RouteProp<RootStackParamList, 'DeposerDossier'>>();
  const { isAuthenticated } = useAuth();

  const [step, setStep] = useState(1);
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  const [demarches, setDemarches] = useState<Demarche[]>([]);
  const [services, setServices] = useState<ServiceAdministratif[]>([]);
  const [baremes, setBaremes] = useState<BaremePaiement[]>([]);

  const [selectedCode, setSelectedCode] = useState<string>(
    route.params?.demarcheCode || ''
  );
  const [varianteCircuit, setVarianteCircuit] = useState<string>(
    route.params?.varianteCircuit || 'EXTRAIT_COPIE'
  );
  const [selectedServiceId, setSelectedServiceId] = useState<number | undefined>(
    undefined
  );
  const [priorite, setPriorite] = useState<'NORMALE' | 'URGENTE'>('NORMALE');
  const [simVisible, setSimVisible] = useState(false);

  const [pieceSlots, setPieceSlots] = useState<PieceSlotState[]>([]);
  const [ackMissingPieces, setAckMissingPieces] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [resolvedBareme, setResolvedBareme] = useState<BaremePaiement | null>(null);
  const [confirmedPayment, setConfirmedPayment] = useState<Paiement | null>(null);
  const [createdDossier, setCreatedDossier] = useState<Dossier | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoadingInit(true);
    setInitError(null);
    try {
      const [demList, svcList, barList] = await Promise.all([
        demarcheService.getDemarches(),
        demarcheService.getServices(),
        financeService.getCatalogueBaremes().catch(() => [] as BaremePaiement[]),
      ]);
      const activeDemarches = demList.filter((d) => d.actif !== false);
      setDemarches(activeDemarches);
      setServices(svcList.filter((s) => s.actif !== false));
      setBaremes(barList);

      setSelectedCode((prev) => {
        if (prev && activeDemarches.some((d) => d.code === prev)) return prev;
        if (
          route.params?.demarcheCode &&
          activeDemarches.some((d) => d.code === route.params?.demarcheCode)
        ) {
          return route.params.demarcheCode;
        }
        return activeDemarches[0]?.code || '';
      });
    } catch (err) {
      setInitError(
        extractApiErrorMessage(err, 'Impossible de charger les démarches disponibles.')
      );
    } finally {
      setLoadingInit(false);
    }
  }, [route.params?.demarcheCode]);

  useEffect(() => {
    if (isAuthenticated) {
      loadCatalog();
    } else {
      setLoadingInit(false);
    }
  }, [isAuthenticated, loadCatalog]);

  const selectedDemarche = useMemo(
    () => demarches.find((d) => d.code === selectedCode) || null,
    [demarches, selectedCode]
  );

  // Régénérer les emplacements de pièces suggérées lors du changement de démarche ou variante
  useEffect(() => {
    if (!selectedCode) return;
    const activeVariante =
      selectedCode === 'DEM-ACTE-NAISS' ? varianteCircuit : undefined;
    const suggestions = getPiecesRequisesByDemarche(selectedCode, activeVariante);

    setPieceSlots((prev) => {
      const existingByTitle = new Map<string, SelectedMobileFile | null>();
      prev.forEach((slot) => existingByTitle.set(slot.intitule, slot.file));
      const customSlots = prev.filter((slot) => slot.editableIntitule);

      const mapped: PieceSlotState[] = suggestions.map((s, idx) => ({
        key: `preset-${selectedCode}-${activeVariante || 'std'}-${idx}`,
        intitule: s.intitule,
        description: s.description,
        obligatoire: s.obligatoire,
        editableIntitule: false,
        file: existingByTitle.get(s.intitule) ?? null,
        uploadStatus: 'IDLE',
      }));
      return [...mapped, ...customSlots];
    });
    setAckMissingPieces(false);
  }, [selectedCode, varianteCircuit]);

  const currentBareme = useMemo(() => {
    if (!selectedCode) return null;
    if (selectedCode === 'DEM-ACTE-NAISS') {
      return (
        baremes.find(
          (b) => b.demarcheCode === selectedCode && b.varianteCircuit === varianteCircuit
        ) || baremes.find((b) => b.demarcheCode === selectedCode)
      );
    }
    return baremes.find((b) => b.demarcheCode === selectedCode) || null;
  }, [baremes, selectedCode, varianteCircuit]);

  const effectiveBareme = resolvedBareme || currentBareme;
  const activeVarianteForSubmit =
    selectedCode === 'DEM-ACTE-NAISS'
      ? varianteCircuit
      : effectiveBareme?.varianteCircuit;
  const canSubmitDossier = Boolean(
    effectiveBareme?.gratuit ||
      (confirmedPayment && confirmedPayment.statut === 'CONFIRME')
  );

  useEffect(() => {
    setSubmitError(null);
    setResolvedBareme(null);
    setConfirmedPayment((prev) => {
      if (!prev) return null;
      if (
        selectedCode &&
        prev.demarcheCode &&
        prev.demarcheCode.toUpperCase() !== selectedCode.toUpperCase()
      ) {
        return null;
      }
      if (selectedCode === 'DEM-ACTE-NAISS') {
        const prevVar = (prev.varianteCircuit || 'STANDARD').toUpperCase();
        if (prevVar !== varianteCircuit.toUpperCase()) return null;
      }
      if (
        selectedServiceId !== undefined &&
        prev.serviceId !== undefined &&
        prev.serviceId !== null &&
        prev.serviceId !== selectedServiceId
      ) {
        return null;
      }
      return prev;
    });
  }, [selectedCode, varianteCircuit, selectedServiceId]);

  const missingObligatoryCount = useMemo(
    () => pieceSlots.filter((s) => s.obligatoire && !s.file).length,
    [pieceSlots]
  );

  const attachedCount = useMemo(
    () => pieceSlots.filter((s) => s.file !== null).length,
    [pieceSlots]
  );

  const handleAddCustomSlot = () => {
    setPieceSlots((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}-${prev.length}`,
        intitule: '',
        description: 'Document complémentaire (photo ou PDF)',
        obligatoire: false,
        editableIntitule: true,
        file: null,
        uploadStatus: 'IDLE',
      },
    ]);
  };

  const handleRemoveCustomSlot = (key: string) => {
    setPieceSlots((prev) => prev.filter((slot) => slot.key !== key));
  };

  const uploadAttachedPieces = async (numeroSuivi: string, onlyFailed = false) => {
    const targets = pieceSlots.filter((s) =>
      onlyFailed ? s.file && s.uploadStatus === 'FAILED' : Boolean(s.file)
    );

    for (const slot of targets) {
      if (!slot.file) continue;
      setPieceSlots((prev) =>
        prev.map((item) =>
          item.key === slot.key
            ? { ...item, uploadStatus: 'UPLOADING', uploadError: undefined }
            : item
        )
      );

      try {
        await citoyenService.ajouterPiece(
          numeroSuivi,
          slot.intitule.trim() || slot.file.name,
          slot.file
        );
        setPieceSlots((prev) =>
          prev.map((item) =>
            item.key === slot.key ? { ...item, uploadStatus: 'UPLOADED' } : item
          )
        );
      } catch (err) {
        setPieceSlots((prev) =>
          prev.map((item) =>
            item.key === slot.key
              ? {
                  ...item,
                  uploadStatus: 'FAILED',
                  uploadError: extractApiErrorMessage(err, 'Échec du téléversement'),
                }
              : item
          )
        );
      }
    }
  };

  const handleProceedToPayment = () => {
    if (!selectedDemarche) {
      setSubmitError('Veuillez sélectionner une démarche administrative.');
      return;
    }

    if (missingObligatoryCount > 0 && !ackMissingPieces) {
      setSubmitError(
        `Il reste ${missingObligatoryCount} pièce(s) recommandée(s) sans fichier. Joignez-les ou cochez l’option de dépôt ultérieur ci-dessous.`
      );
      return;
    }

    setSubmitError(null);
    setStep(4);
  };

  const handleSubmitDossier = async () => {
    if (!selectedDemarche) {
      setSubmitError('Veuillez sélectionner une démarche administrative.');
      return;
    }

    if (!canSubmitDossier) {
      setSubmitError(
        'Le règlement préalable des frais officiels est requis avant la soumission définitive du dossier.'
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const dossier = await citoyenService.deposerDossier({
        demarcheCode: selectedDemarche.code,
        serviceId: selectedServiceId,
        priorite,
        varianteCircuit: activeVarianteForSubmit,
        paiementReference: effectiveBareme?.gratuit
          ? undefined
          : confirmedPayment?.referenceTransaction,
      });

      setCreatedDossier(dossier);
      setStep(5);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

      await uploadAttachedPieces(dossier.numeroSuivi, false);
    } catch (err) {
      setSubmitError(
        extractApiErrorMessage(err, 'Impossible de déposer votre dossier pour le moment.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryFailedPieces = async () => {
    if (!createdDossier) return;
    setSubmitting(true);
    try {
      await uploadAttachedPieces(createdDossier.numeroSuivi, true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCreatedTracking = async () => {
    if (!createdDossier) return;
    await Clipboard.setStringAsync(createdDossier.numeroSuivi);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.authGateWrap}>
        <InfoBanner
          variant="info"
          title="Connexion citoyenne requise"
          message="Pour associer le dossier à votre identité citoyenne et recevoir votre numéro de suivi, veuillez vous connecter ou créer un compte."
        />
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() =>
            navigation.navigate('Login', { redirectTo: 'DeposerDossier' })
          }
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
    );
  }

  if (loadingInit) {
    return <LoadingView message="Préparation de votre assistant de dépôt..." />;
  }

  if (initError) {
    return (
      <View style={styles.authGateWrap}>
        <InfoBanner variant="error" title="Erreur de chargement" message={initError} />
        <TouchableOpacity style={styles.primaryBtn} onPress={loadCatalog}>
          <Ionicons name="refresh" size={18} color={COLORS.white} />
          <Text style={styles.primaryBtnText}>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const failedUploads = pieceSlots.filter((s) => s.uploadStatus === 'FAILED');

  return (
    <View style={styles.screen}>
      <StepIndicator steps={WIZARD_STEPS} currentStep={step} />

      <KeyboardSafeScrollView
        key={`wizard-step-${step}`}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ÉTAPE 1 : CHOIX DE LA DÉMARCHE */}
        {step === 1 ? (
          <View style={styles.stepSection}>
            <Text style={styles.stepTitle}>Quelle démarche souhaitez-vous effectuer ?</Text>
            <Text style={styles.stepSubtitle}>
              Sélectionnez une procédure officielle pour afficher le tarif réglementaire et les pièces attendues.
            </Text>

            <View style={{ gap: 10 }}>
              {demarches.map((dem) => {
                const active = dem.code === selectedCode;
                return (
                  <TouchableOpacity
                    key={dem.code}
                    style={[
                      styles.choiceCard,
                      SHADOWS.card,
                      active && styles.choiceCardActive,
                    ]}
                    onPress={() => setSelectedCode(dem.code)}
                    activeOpacity={0.85}
                  >
                    <View style={styles.choiceTop}>
                      <View style={styles.codeBadge}>
                        <Text style={styles.codeBadgeText}>{dem.code}</Text>
                      </View>
                      <Text style={styles.delayText}>
                        ~{dem.delaiIndicatifJours} jours
                      </Text>
                      <Ionicons
                        name={active ? 'radio-button-on' : 'radio-button-off'}
                        size={20}
                        color={active ? COLORS.navy900 : COLORS.slate400}
                      />
                    </View>
                    <Text style={styles.choiceTitle}>{dem.titre}</Text>
                    <Text style={styles.choiceDesc}>{dem.description}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {selectedCode === 'DEM-ACTE-NAISS' ? (
              <View style={[styles.variantCard, SHADOWS.card]}>
                <View style={styles.variantHeader}>
                  <Text style={styles.variantTitle}>
                    Circuit réglementaire Acte de Naissance
                  </Text>
                  <TouchableOpacity
                    style={styles.simPillBtn}
                    onPress={() => setSimVisible(true)}
                  >
                    <Ionicons name="calculator-outline" size={14} color={COLORS.emerald700} />
                    <Text style={styles.simPillText}>Simuler</Text>
                  </TouchableOpacity>
                </View>

                <View style={{ gap: 8 }}>
                  {VARIANTES_ACTE_NAISSANCE.map((v) => {
                    const active = varianteCircuit === v.value;
                    return (
                      <TouchableOpacity
                        key={v.value}
                        style={[
                          styles.variantRow,
                          active && styles.variantRowActive,
                        ]}
                        onPress={() => setVarianteCircuit(v.value)}
                      >
                        <Ionicons
                          name={active ? 'checkmark-circle' : 'ellipse-outline'}
                          size={18}
                          color={active ? COLORS.emerald600 : COLORS.slate400}
                        />
                        <Text
                          style={[
                            styles.variantLabel,
                            active && { color: COLORS.navy950, fontWeight: '800' },
                          ]}
                        >
                          {v.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.primaryBtn, !selectedCode && styles.btnDisabled]}
              disabled={!selectedCode}
              onPress={() => setStep(2)}
            >
              <Text style={styles.primaryBtnText}>Continuer</Text>
              <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* ÉTAPE 2 : SERVICE & PRIORITÉ */}
        {step === 2 ? (
          <View style={styles.stepSection}>
            <Text style={styles.stepTitle}>Paramètres de traitement</Text>
            <Text style={styles.stepSubtitle}>
              Laissez l’orientation automatique choisir le guichet compétent ou sélectionnez un service précis.
            </Text>

            <View style={[styles.card, SHADOWS.card]}>
              <Text style={styles.cardLabel}>Niveau de priorité</Text>
              <View style={styles.priorityRow}>
                {(['NORMALE', 'URGENTE'] as const).map((p) => {
                  const active = priorite === p;
                  return (
                    <TouchableOpacity
                      key={p}
                      style={[
                        styles.priorityBtn,
                        active &&
                          (p === 'URGENTE'
                            ? styles.priorityBtnUrgent
                            : styles.priorityBtnNormal),
                      ]}
                      onPress={() => setPriorite(p)}
                    >
                      <Ionicons
                        name={p === 'URGENTE' ? 'flash' : 'time-outline'}
                        size={16}
                        color={
                          active
                            ? p === 'URGENTE'
                              ? COLORS.amber600
                              : COLORS.navy900
                            : COLORS.slate500
                        }
                      />
                      <Text
                        style={[
                          styles.priorityText,
                          active && { color: COLORS.slate900, fontWeight: '800' },
                        ]}
                      >
                        {p === 'URGENTE' ? 'Urgente' : 'Normale'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={[styles.card, SHADOWS.card]}>
              <Text style={styles.cardLabel}>Service destinataire (optionnel)</Text>
              <View style={{ gap: 8 }}>
                <TouchableOpacity
                  style={[
                    styles.variantRow,
                    selectedServiceId === undefined && styles.variantRowActive,
                  ]}
                  onPress={() => setSelectedServiceId(undefined)}
                >
                  <Ionicons
                    name={
                      selectedServiceId === undefined
                        ? 'checkmark-circle'
                        : 'ellipse-outline'
                    }
                    size={18}
                    color={
                      selectedServiceId === undefined ? COLORS.navy900 : COLORS.slate400
                    }
                  />
                  <Text style={styles.serviceOptionText}>
                    Orientation automatique selon la démarche (recommandé)
                  </Text>
                </TouchableOpacity>

                {services.map((svc) => {
                  const active = selectedServiceId === svc.id;
                  return (
                    <TouchableOpacity
                      key={svc.id}
                      style={[styles.variantRow, active && styles.variantRowActive]}
                      onPress={() => setSelectedServiceId(svc.id)}
                    >
                      <Ionicons
                        name={active ? 'checkmark-circle' : 'ellipse-outline'}
                        size={18}
                        color={active ? COLORS.navy900 : COLORS.slate400}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.serviceOptionText}>{svc.nom}</Text>
                        {svc.organisationNom ? (
                          <Text style={styles.serviceOrgSub}>
                            {svc.organisationNom}
                          </Text>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {currentBareme ? (
              <InfoBanner
                variant="info"
                title={`Tarif officiel : ${
                  currentBareme.gratuit
                    ? 'Gratuit (0 FCFA)'
                    : formatXaf(currentBareme.montantTotal)
                }`}
                message={currentBareme.referenceLegale}
              />
            ) : null}

            <View style={styles.stepFooterRow}>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => setStep(1)}
              >
                <Ionicons name="arrow-back" size={17} color={COLORS.navy900} />
                <Text style={styles.secondaryBtnText}>Retour</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1.5 }]}
                onPress={() => setStep(3)}
              >
                <Text style={styles.primaryBtnText}>Pièces ({pieceSlots.length})</Text>
                <Ionicons name="arrow-forward" size={17} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* ÉTAPE 3 : NUMÉRISATION / UPLOAD DES PIÈCES */}
        {step === 3 ? (
          <View style={styles.stepSection}>
            <Text style={styles.stepTitle}>Pièces justificatives ({attachedCount}/{pieceSlots.length})</Text>
            <Text style={styles.stepSubtitle}>
              Prenez une photo nette avec votre caméra ou importez un fichier PDF/image depuis votre téléphone.
            </Text>

            <TouchableOpacity
              style={styles.iaPrecheckBtn}
              onPress={() =>
                triggerCivicaIaAsk({
                  question: `Vérifie les pièces requises pour ma démarche ${selectedDemarche?.titre || selectedCode}.`,
                  demarcheCode: selectedCode,
                  pageContexte: 'deposer-dossier-pieces',
                  autoSend: true,
                })
              }
            >
              <Ionicons name="sparkles" size={16} color={COLORS.navy900} />
              <Text style={styles.iaPrecheckBtnText}>
                Consulter Civica IA sur les pièces obligatoires
              </Text>
            </TouchableOpacity>

            <View style={{ gap: 12 }}>
              {pieceSlots.map((slot) => (
                <View key={slot.key} style={{ gap: 6 }}>
                  <PieceUploadCard
                    intitule={slot.intitule}
                    description={slot.description}
                    obligatoire={slot.obligatoire}
                    editableIntitule={slot.editableIntitule}
                    onChangeIntitule={(val) =>
                      setPieceSlots((prev) =>
                        prev.map((item) =>
                          item.key === slot.key ? { ...item, intitule: val } : item
                        )
                      )
                    }
                    selectedFile={slot.file}
                    onSelectFile={(file) => {
                      setPieceSlots((prev) =>
                        prev.map((item) =>
                          item.key === slot.key ? { ...item, file } : item
                        )
                      );
                      setSubmitError(null);
                    }}
                    onRemoveFile={() =>
                      setPieceSlots((prev) =>
                        prev.map((item) =>
                          item.key === slot.key ? { ...item, file: null } : item
                        )
                      )
                    }
                    disabled={submitting}
                  />
                  {slot.editableIntitule ? (
                    <TouchableOpacity
                      style={styles.removeCustomBtn}
                      onPress={() => handleRemoveCustomSlot(slot.key)}
                    >
                      <Ionicons name="trash-outline" size={14} color={COLORS.rose700} />
                      <Text style={styles.removeCustomText}>Supprimer cet emplacement</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={styles.addCustomBtn}
              onPress={handleAddCustomSlot}
              disabled={submitting}
            >
              <Ionicons name="add-circle-outline" size={18} color={COLORS.navy900} />
              <Text style={styles.addCustomBtnText}>
                Ajouter une autre pièce justificative
              </Text>
            </TouchableOpacity>

            {missingObligatoryCount > 0 ? (
              <TouchableOpacity
                style={styles.ackBox}
                onPress={() => {
                  setAckMissingPieces((v) => !v);
                  setSubmitError(null);
                }}
                activeOpacity={0.85}
              >
                <Ionicons
                  name={ackMissingPieces ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={COLORS.amber600}
                />
                <Text style={styles.ackText}>
                  {missingObligatoryCount} pièce(s) recommandée(s) ne sont pas encore jointes. Je souhaite déposer mon dossier maintenant et compléter les pièces ensuite depuis « Mes dossiers ».
                </Text>
              </TouchableOpacity>
            ) : null}

            {submitError ? <InfoBanner variant="error" message={submitError} /> : null}

            <View style={styles.stepFooterRow}>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => setStep(2)}
                disabled={submitting}
              >
                <Ionicons name="arrow-back" size={17} color={COLORS.navy900} />
                <Text style={styles.secondaryBtnText}>Retour</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1.7 }]}
                onPress={handleProceedToPayment}
                disabled={submitting}
              >
                <Ionicons name="card-outline" size={17} color={COLORS.white} />
                <Text style={styles.primaryBtnText}>Continuer vers le paiement</Text>
                <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* ÉTAPE 4 : PAIEMENT DES FRAIS AVANT SOUMISSION */}
        {step === 4 && selectedCode ? (
          <View style={styles.stepSection}>
            <Text style={styles.stepTitle}>Paiement des frais de service</Text>
            <Text style={styles.stepSubtitle}>
              Réglez les droits légaux par Mobile Money, Carte ou Compte Bancaire avant d’enregistrer définitivement votre dossier.
            </Text>

            <PaymentPanel
              demarcheCode={selectedCode}
              serviceId={selectedServiceId}
              initialVariante={
                selectedCode === 'DEM-ACTE-NAISS' ? varianteCircuit : undefined
              }
              confirmedPrePayment={confirmedPayment}
              onBaremeLoaded={(b) => setResolvedBareme(b)}
              onVarianteChange={(newVar, b) => {
                setVarianteCircuit(newVar);
                setResolvedBareme(b);
                if (
                  b.gratuit ||
                  (confirmedPayment &&
                    (confirmedPayment.varianteCircuit || 'STANDARD').toUpperCase() !==
                      b.varianteCircuit.toUpperCase())
                ) {
                  setConfirmedPayment(null);
                }
              }}
              onPaymentSuccess={(p) => {
                setConfirmedPayment(p);
                setSubmitError(null);
              }}
              onRequireAuth={() =>
                navigation.navigate('Login', { redirectTo: 'DeposerDossier' })
              }
            />

            <InfoBanner
              variant={canSubmitDossier ? 'success' : 'warning'}
              title={
                effectiveBareme?.gratuit
                  ? 'Exonération confirmée (0 FCFA)'
                  : confirmedPayment?.statut === 'CONFIRME'
                  ? `Quittance ${confirmedPayment.quittanceNumero || confirmedPayment.referenceTransaction} prête`
                  : 'Règlement requis avant soumission'
              }
              message={
                canSubmitDossier
                  ? 'Vous pouvez maintenant soumettre définitivement votre dossier ci-dessous.'
                  : 'Finalisez le paiement ci-dessus pour débloquer la soumission de votre dossier.'
              }
            />

            {submitError ? <InfoBanner variant="error" message={submitError} /> : null}

            <View style={styles.stepFooterRow}>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => {
                  setSubmitError(null);
                  setStep(3);
                }}
                disabled={submitting}
              >
                <Ionicons name="arrow-back" size={17} color={COLORS.navy900} />
                <Text style={styles.secondaryBtnText}>Pièces</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.submitBtn,
                  { flex: 1.7 },
                  (!canSubmitDossier || submitting) && styles.btnDisabled,
                ]}
                onPress={handleSubmitDossier}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Ionicons name="paper-plane" size={17} color={COLORS.white} />
                )}
                <Text style={styles.submitBtnText}>
                  {submitting ? 'Envoi en cours...' : 'Soumettre mon dossier'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* ÉTAPE 5 : CONFIRMATION, STATUT PIÈCES & QUITTANCE */}
        {step === 5 && createdDossier ? (
          <View style={styles.stepSection}>
            <View style={[styles.successCard, SHADOWS.elevated]}>
              <View style={styles.successIcon}>
                <Ionicons name="checkmark-done" size={30} color={COLORS.emerald700} />
              </View>
              <Text style={styles.successTitle}>Dossier déposé avec succès !</Text>
              <Text style={styles.successSub}>
                Conservez précieusement votre numéro de suivi unique pour consulter l’avancement à tout moment.
              </Text>

              <TouchableOpacity
                style={styles.trackingBox}
                onPress={handleCopyCreatedTracking}
                activeOpacity={0.85}
              >
                <Text style={styles.trackingBig}>{createdDossier.numeroSuivi}</Text>
                <View style={styles.copyChip}>
                  <Ionicons
                    name={copiedCode ? 'checkmark' : 'copy-outline'}
                    size={15}
                    color={COLORS.navy900}
                  />
                  <Text style={styles.copyChipText}>
                    {copiedCode ? 'Copié' : 'Copier'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Résumé téléversement des pièces */}
            {pieceSlots.some((s) => s.file) ? (
              <View style={[styles.card, SHADOWS.card]}>
                <Text style={styles.cardLabel}>Statut des pièces jointes</Text>
                <View style={{ gap: 8 }}>
                  {pieceSlots
                    .filter((s) => s.file)
                    .map((slot) => (
                      <View key={slot.key} style={styles.uploadStatusRow}>
                        <Ionicons
                          name={
                            slot.uploadStatus === 'UPLOADED'
                              ? 'checkmark-circle'
                              : slot.uploadStatus === 'FAILED'
                              ? 'alert-circle'
                              : 'hourglass-outline'
                          }
                          size={18}
                          color={
                            slot.uploadStatus === 'UPLOADED'
                              ? COLORS.emerald600
                              : slot.uploadStatus === 'FAILED'
                              ? COLORS.rose600
                              : COLORS.blue600
                          }
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.uploadSlotTitle}>
                            {slot.intitule || slot.file?.name}
                          </Text>
                          {slot.uploadError ? (
                            <Text style={styles.uploadSlotErr}>{slot.uploadError}</Text>
                          ) : null}
                        </View>
                      </View>
                    ))}
                </View>

                {failedUploads.length > 0 ? (
                  <TouchableOpacity
                    style={styles.retryUploadBtn}
                    onPress={handleRetryFailedPieces}
                    disabled={submitting}
                  >
                    <Ionicons name="refresh" size={16} color={COLORS.white} />
                    <Text style={styles.retryUploadText}>
                      Réessayer les pièces en échec ({failedUploads.length})
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {/* Règlement des frais officiels */}
            <PaymentPanel
              numeroSuivi={createdDossier.numeroSuivi}
              demarcheCode={createdDossier.demarcheCode}
              initialVariante={
                createdDossier.demarcheCode === 'DEM-ACTE-NAISS'
                  ? varianteCircuit
                  : undefined
              }
            />

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() =>
                navigation.replace('DossierDetail', {
                  numeroSuivi: createdDossier.numeroSuivi,
                })
              }
            >
              <Ionicons name="document-text-outline" size={18} color={COLORS.white} />
              <Text style={styles.primaryBtnText}>Ouvrir la fiche du dossier</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </KeyboardSafeScrollView>

      <CircuitSimulatorModal
        visible={simVisible}
        onClose={() => setSimVisible(false)}
        onStartDemarche={(variante) => {
          setVarianteCircuit(variante);
          setSimVisible(false);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.surfaceBlue,
  },
  authGateWrap: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    gap: 12,
    backgroundColor: COLORS.surfaceBlue,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 96,
  },
  stepSection: {
    gap: 14,
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  stepSubtitle: {
    fontSize: 13,
    color: COLORS.slate600,
    lineHeight: 19,
    marginTop: -6,
  },
  choiceCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: COLORS.slate200,
    gap: 6,
  },
  choiceCardActive: {
    borderColor: COLORS.navy900,
    backgroundColor: COLORS.blue50,
  },
  choiceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codeBadge: {
    backgroundColor: COLORS.slate100,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  codeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  delayText: {
    marginLeft: 'auto',
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.slate500,
  },
  choiceTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  choiceDesc: {
    fontSize: 12,
    color: COLORS.slate600,
    lineHeight: 18,
  },
  variantCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
  },
  variantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  variantTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  simPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.emerald50,
    borderWidth: 1,
    borderColor: COLORS.emerald100,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  simPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.emerald700,
  },
  variantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: RADIUS.md,
    padding: 10,
  },
  variantRowActive: {
    borderColor: COLORS.navy900,
    backgroundColor: COLORS.blue50,
  },
  variantLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.slate700,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 10,
  },
  priorityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: COLORS.slate50,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
  },
  priorityBtnNormal: {
    borderColor: COLORS.navy900,
    backgroundColor: COLORS.blue50,
  },
  priorityBtnUrgent: {
    borderColor: COLORS.amber600,
    backgroundColor: COLORS.amber50,
  },
  priorityText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate600,
  },
  serviceOptionText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate800,
  },
  serviceOrgSub: {
    fontSize: 11,
    color: COLORS.slate500,
  },
  iaPrecheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.blue50,
    borderWidth: 1,
    borderColor: COLORS.blue100,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
  },
  iaPrecheckBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  addCustomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.navy800,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
  },
  addCustomBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  removeCustomBtn: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  removeCustomText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.rose700,
  },
  ackBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.amber50,
    borderWidth: 1,
    borderColor: COLORS.amber100,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  ackText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.slate800,
    lineHeight: 17,
  },
  stepFooterRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy900,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
  },
  secondaryBtnText: {
    color: COLORS.navy900,
    fontSize: 13,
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
  },
  submitBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  successCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.emerald100,
    gap: 10,
  },
  successIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: COLORS.emerald50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.slate900,
    textAlign: 'center',
  },
  successSub: {
    fontSize: 13,
    color: COLORS.slate600,
    textAlign: 'center',
    lineHeight: 19,
  },
  trackingBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.blue50,
    borderWidth: 1.5,
    borderColor: COLORS.navy900,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  trackingBig: {
    flex: 1,
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.navy950,
  },
  copyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  copyChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  uploadStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  uploadSlotTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate800,
  },
  uploadSlotErr: {
    fontSize: 11,
    color: COLORS.rose600,
  },
  retryUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.rose600,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
    marginTop: 4,
  },
  retryUploadText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
});

