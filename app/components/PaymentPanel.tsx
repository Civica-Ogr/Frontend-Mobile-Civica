import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { financeService } from '../services/financeService';
import {
  BaremePaiement,
  ModePaiement,
  Paiement,
} from '../types';
import {
  formatModePaiementLabel,
  PAYMENT_MODES,
  VARIANTES_ACTE_NAISSANCE,
} from '../utils/demarchePresets';
import {
  extractApiErrorMessage,
  formatDateTime,
  formatXaf,
} from '../utils/formatters';
import { InfoBanner } from './InfoBanner';
import { PaymentMethodIcon } from './PaymentMethodIcon';

interface PaymentPanelProps {
  /** Renseigné pour un dossier existant ; omis pour le pré-paiement avant soumission. */
  numeroSuivi?: string;
  demarcheCode?: string;
  serviceId?: number;
  initialVariante?: string;
  confirmedPrePayment?: Paiement | null;
  onPaymentSuccess?: (paiement: Paiement) => void;
  onVarianteChange?: (variante: string, bareme: BaremePaiement) => void;
  onBaremeLoaded?: (bareme: BaremePaiement) => void;
  onRequireAuth?: () => void;
}

const matchesPrePaymentScope = (
  p: Paiement,
  demarcheCode: string,
  varianteCircuit: string,
  serviceId?: number
): boolean => {
  if (p.statut !== 'CONFIRME') return false;
  if (p.demarcheCode && p.demarcheCode.toUpperCase() !== demarcheCode.toUpperCase()) {
    return false;
  }
  const pVar = (p.varianteCircuit || 'STANDARD').toUpperCase();
  if (pVar !== varianteCircuit.toUpperCase()) return false;
  if (serviceId !== undefined && p.serviceId !== undefined && p.serviceId !== null) {
    return p.serviceId === serviceId;
  }
  return true;
};

export async function exportReceiptDocument(p: Paiement): Promise<void> {
  const lines = [
    'REPUBLIQUE DU CAMEROUN - PLATEFORME CIVICA',
    'QUITTANCE OFFICIELLE DE PAIEMENT ELECTRONIQUE',
    '====================================================',
    `Numero de Quittance   : ${p.quittanceNumero || p.referenceTransaction}`,
    `Reference Transaction : ${p.referenceTransaction}`,
    `Dossier               : ${p.numeroSuivi}`,
    `Demarche              : ${p.demarcheTitre} (${p.varianteCircuit || 'STANDARD'})`,
    `Usager                : ${p.citoyenNomComplet}`,
    `Montant Regle         : ${formatXaf(p.montantTotal)}`,
    `Mode de Paiement      : ${formatModePaiementLabel(p.modePaiement)} (${p.instrumentMasque || ''})`,
    `Date Confirmation     : ${formatDateTime(p.confirmedAt || p.createdAt)}`,
    '',
    'REPARTITION MULTI-INSTITUTIONS :',
    ...p.allocations.map(
      (a) =>
        ` - ${a.organisationNom} (${a.organisationCode}) : ${a.pourcentage}% => ${formatXaf(
          a.montantAlloue
        )} [${a.libelleQuotePart}]`
    ),
    '====================================================',
    'Document genere automatiquement par CIVICA Tresor Public.',
  ];
  const content = lines.join('\n');

  if (Platform.OS === 'web') {
    await Share.share({
      title: `Quittance ${p.quittanceNumero || p.numeroSuivi}`,
      message: content,
    });
    return;
  }

  const fileName = `Quittance-${(p.quittanceNumero || p.numeroSuivi).replace(/[^A-Za-z0-9-_]/g, '_')}.txt`;
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(content);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/plain',
      dialogTitle: `Quittance ${p.quittanceNumero || p.numeroSuivi}`,
    });
  } else {
    await Share.share({
      title: `Quittance ${p.quittanceNumero || p.numeroSuivi}`,
      message: content,
    });
  }
}

export const PaymentPanel: React.FC<PaymentPanelProps> = ({
  numeroSuivi,
  demarcheCode,
  serviceId,
  initialVariante,
  confirmedPrePayment,
  onPaymentSuccess,
  onVarianteChange,
  onBaremeLoaded,
  onRequireAuth,
}) => {
  const { isAuthenticated, user } = useAuth();

  const [bareme, setBareme] = useState<BaremePaiement | null>(null);
  const [paiementConfirme, setPaiementConfirme] = useState<Paiement | null>(null);
  const prevPrePaymentRef = useRef<Paiement | null | undefined>(confirmedPrePayment);
  const [variante, setVariante] = useState<string>(initialVariante || '');
  const [modePaiement, setModePaiement] = useState<ModePaiement>('MOMO');
  const [phoneInput, setPhoneInput] = useState<string>(
    user?.telephone || '+237 677 00 11 22'
  );
  const [cardNumber, setCardNumber] = useState<string>('');
  const [cardName, setCardName] = useState<string>('');
  const [cardExp, setCardExp] = useState<string>('');
  const [cardCsc, setCardCsc] = useState<string>('');
  const [bankName, setBankName] = useState<string>('');
  const [bankHolder, setBankHolder] = useState<string>('');
  const [bankIban, setBankIban] = useState<string>('');
  const [simulerEchec, setSimulerEchec] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAttempt, setLastAttempt] = useState<Paiement | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (numeroSuivi) {
        const data = await financeService.getResumeFinancierDossier(numeroSuivi);
        setBareme(data.bareme);
        setPaiementConfirme(data.dejaPaye ? data.paiementConfirme ?? null : null);
        if (!variante && data.bareme?.varianteCircuit) {
          setVariante(data.bareme.varianteCircuit);
        }
        onBaremeLoaded?.(data.bareme);
        return;
      }

      if (demarcheCode) {
        const fetchedBareme = await financeService.getBaremeForDemarche(
          demarcheCode,
          initialVariante || undefined,
          serviceId
        );
        setBareme(fetchedBareme);
        const resolvedVar = fetchedBareme.varianteCircuit;
        setVariante(resolvedVar);
        onBaremeLoaded?.(fetchedBareme);

        if (
          confirmedPrePayment &&
          matchesPrePaymentScope(confirmedPrePayment, demarcheCode, resolvedVar, serviceId)
        ) {
          setPaiementConfirme(confirmedPrePayment);
          return;
        }

        if (isAuthenticated && !fetchedBareme.gratuit) {
          try {
            const disponibles = await financeService.getMesPaiementsDisponibles(demarcheCode);
            const matched = disponibles.find((p) =>
              matchesPrePaymentScope(p, demarcheCode, resolvedVar, serviceId)
            );
            if (matched) {
              setPaiementConfirme(matched);
              onPaymentSuccess?.(matched);
            } else {
              setPaiementConfirme(null);
            }
          } catch {
            setPaiementConfirme(null);
          }
        } else {
          setPaiementConfirme(null);
        }
      }
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Impossible de charger le barème financier.')
      );
    } finally {
      setLoading(false);
    }
  }, [numeroSuivi, demarcheCode, serviceId, initialVariante, isAuthenticated]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const prev = prevPrePaymentRef.current;
    prevPrePaymentRef.current = confirmedPrePayment;
    if (!numeroSuivi && prev && confirmedPrePayment === null) {
      setPaiementConfirme(null);
    } else if (
      !numeroSuivi &&
      confirmedPrePayment?.statut === 'CONFIRME' &&
      demarcheCode &&
      matchesPrePaymentScope(
        confirmedPrePayment,
        demarcheCode,
        variante || bareme?.varianteCircuit || 'STANDARD',
        serviceId
      )
    ) {
      setPaiementConfirme(confirmedPrePayment);
    }
  }, [confirmedPrePayment, numeroSuivi, demarcheCode, variante, bareme?.varianteCircuit, serviceId]);

  const handleVarianteChange = async (newVar: string) => {
    setVariante(newVar);
    const activeCode = demarcheCode || bareme?.demarcheCode;
    if (!activeCode) return;
    try {
      const updated = await financeService.getBaremeForDemarche(
        activeCode,
        newVar,
        serviceId
      );
      setBareme(updated);
      onVarianteChange?.(newVar, updated);
      onBaremeLoaded?.(updated);

      if (!numeroSuivi && isAuthenticated && !updated.gratuit) {
        const disponibles = await financeService.getMesPaiementsDisponibles(activeCode);
        const matched = disponibles.find((p) =>
          matchesPrePaymentScope(p, activeCode, updated.varianteCircuit, serviceId)
        );
        setPaiementConfirme(matched || null);
        if (matched) {
          onPaymentSuccess?.(matched);
        }
      } else if (!numeroSuivi && updated.gratuit) {
        setPaiementConfirme(null);
      }
    } catch {
      // Garde le barème affiché en cas d'erreur transitoire
    }
  };

  const handlePay = async () => {
    setError(null);
    if ((modePaiement === 'MOMO' || modePaiement === 'OM') && !phoneInput.trim()) {
      setError('Veuillez saisir votre numéro Mobile Money.');
      return;
    }
    if (modePaiement === 'CARTE_BANCAIRE' && (!cardNumber.trim() || !cardName.trim() || !cardExp.trim() || !cardCsc.trim())) {
      setError('Veuillez renseigner tous les champs de la carte bancaire.');
      return;
    }
    if (modePaiement === 'COMPTE_BANCAIRE' && (!bankName.trim() || !bankHolder.trim() || !bankIban.trim())) {
      setError('Veuillez renseigner l’établissement bancaire, le titulaire et le RIB/IBAN.');
      return;
    }

    setSubmitting(true);
    try {
      const instrument =
        modePaiement === 'CARTE_BANCAIRE'
          ? cardNumber.trim()
          : modePaiement === 'COMPTE_BANCAIRE'
          ? bankIban.trim()
          : phoneInput.trim();

      const activeCode = demarcheCode || bareme?.demarcheCode;
      const activeVariante = variante || bareme?.varianteCircuit || undefined;

      const paiement = await financeService.initierPaiement({
        ...(numeroSuivi
          ? { numeroSuivi }
          : { demarcheCode: activeCode, serviceId }),
        modePaiement,
        varianteCircuit: activeVariante,
        numeroInstrument: instrument,
        simulerEchec,
      });

      setLastAttempt(paiement);
      if (Platform.OS !== 'web') {
        await Haptics.notificationAsync(
          paiement.statut === 'CONFIRME'
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Error
        );
      }
      if (paiement.statut === 'CONFIRME') {
        setPaiementConfirme(paiement);
        if (numeroSuivi) {
          await loadData();
        }
        onPaymentSuccess?.(paiement);
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Erreur lors du traitement du paiement.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareReceipt = async (p: Paiement) => {
    try {
      await exportReceiptDocument(p);
    } catch {
      setError("Impossible d'exporter la quittance pour le moment.");
    }
  };

  if (loading) {
    return (
      <View style={[styles.loadingCard, SHADOWS.card]}>
        <ActivityIndicator size="small" color={COLORS.navy900} />
        <Text style={styles.loadingText}>Chargement des droits légaux...</Text>
      </View>
    );
  }

  if (!bareme) {
    return error ? <InfoBanner variant="error" message={error} /> : null;
  }

  const dejaPaye = Boolean(paiementConfirme && paiementConfirme.statut === 'CONFIRME');

  // 1. Quittance officielle déjà confirmée
  if (dejaPaye && paiementConfirme) {
    return (
      <View style={[styles.receiptCard, SHADOWS.card]}>
        <View style={styles.receiptHeader}>
          <View style={styles.receiptHeaderLeft}>
            <View style={styles.receiptIconBox}>
              <Ionicons name="receipt-outline" size={20} color={COLORS.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.receiptOverline}>
                TRÉSOR PUBLIC · QUITTANCE CERTIFIÉE
              </Text>
              <Text style={styles.receiptNumber}>
                {paiementConfirme.quittanceNumero || paiementConfirme.referenceTransaction}
              </Text>
            </View>
          </View>
          <View style={styles.paidBadge}>
            <Ionicons name="checkmark-circle" size={14} color={COLORS.emerald100} />
            <Text style={styles.paidBadgeText}>Confirmé</Text>
          </View>
        </View>

        <View style={styles.receiptBody}>
          <View style={styles.receiptGrid}>
            <View style={styles.receiptCell}>
              <Text style={styles.cellLabel}>Montant acquitté</Text>
              <Text style={styles.amountPaid}>
                {formatXaf(paiementConfirme.montantTotal)}
              </Text>
            </View>
            <View style={styles.receiptCell}>
              <Text style={styles.cellLabel}>Canal</Text>
              <View style={styles.canalRow}>
                <PaymentMethodIcon mode={paiementConfirme.modePaiement} size={22} />
                <Text style={[styles.cellValue, { flex: 1 }]} numberOfLines={2}>
                  {paiementConfirme.instrumentMasque ||
                    formatModePaiementLabel(paiementConfirme.modePaiement)}
                </Text>
              </View>
            </View>
            <View style={styles.receiptCell}>
              <Text style={styles.cellLabel}>Référence Tx</Text>
              <Text style={styles.cellMono}>{paiementConfirme.referenceTransaction}</Text>
            </View>
            <View style={styles.receiptCell}>
              <Text style={styles.cellLabel}>Confirmé le</Text>
              <Text style={styles.cellValue}>
                {formatDateTime(paiementConfirme.confirmedAt || paiementConfirme.createdAt)}
              </Text>
            </View>
          </View>

          {paiementConfirme.allocations.length > 0 ? (
            <View style={styles.splitSection}>
              <Text style={styles.splitTitle}>
                Ventilation Trésor ({paiementConfirme.allocations.length} organisme(s))
              </Text>
              {paiementConfirme.allocations.map((alloc) => (
                <View key={alloc.id} style={styles.splitRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.splitOrg}>{alloc.organisationNom}</Text>
                    <Text style={styles.splitSub}>{alloc.libelleQuotePart}</Text>
                  </View>
                  <View style={styles.splitRight}>
                    <Text style={styles.splitAmount}>
                      {formatXaf(alloc.montantAlloue)}
                    </Text>
                    <Text style={styles.splitPct}>{alloc.pourcentage}%</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <TouchableOpacity
            onPress={() => handleShareReceipt(paiementConfirme)}
            style={styles.exportBtn}
          >
            <Ionicons name="share-outline" size={16} color={COLORS.emerald700} />
            <Text style={styles.exportBtnText}>Partager / Télécharger la quittance</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // 2. Formulaire de paiement des droits légaux
  const isActeNaiss =
    demarcheCode === 'DEM-ACTE-NAISS' || bareme.demarcheCode === 'DEM-ACTE-NAISS';

  return (
    <View style={[styles.payCard, SHADOWS.card]}>
      <View style={styles.payHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.payOverline}>RECETTE NUMÉRIQUE · TRÉSOR PUBLIC</Text>
          <Text style={styles.payTitle}>{bareme.demarcheTitre}</Text>
        </View>
        <View style={styles.amountBox}>
          <Text style={styles.amountLabel}>Droits légaux</Text>
          <Text style={styles.amountDue}>
            {bareme.gratuit ? '0 FCFA' : formatXaf(bareme.montantTotal)}
          </Text>
        </View>
      </View>

      <View style={styles.payBody}>
        {isActeNaiss ? (
          <View style={styles.varianteBox}>
            <Text style={styles.sectionLabel}>Circuit réglementaire d'État Civil</Text>
            <View style={styles.varianteList}>
              {VARIANTES_ACTE_NAISSANCE.map((v) => {
                const active = (variante || 'EXTRAIT_COPIE') === v.value;
                return (
                  <TouchableOpacity
                    key={v.value}
                    onPress={() => handleVarianteChange(v.value)}
                    style={[
                      styles.varianteChip,
                      active && styles.varianteChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.varianteChipText,
                        active && styles.varianteChipTextActive,
                      ]}
                    >
                      {v.shortLabel}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.legalRef}>{bareme.referenceLegale}</Text>
          </View>
        ) : null}

        {!bareme.gratuit && bareme.repartitionPrevue.length > 0 ? (
          <View style={styles.splitSection}>
            <Text style={styles.splitTitle}>
              Répartition transparente inter-institutions
            </Text>
            <View style={styles.progressBar}>
              {bareme.repartitionPrevue.map((part, idx) => (
                <View
                  key={part.organisationCode + idx}
                  style={{
                    flex: part.pourcentage,
                    backgroundColor:
                      idx === 0
                        ? COLORS.navy900
                        : idx === 1
                        ? COLORS.emerald600
                        : COLORS.amber500,
                  }}
                />
              ))}
            </View>
            {bareme.repartitionPrevue.map((part, idx) => (
              <View key={part.organisationCode + idx} style={styles.splitRow}>
                <View style={styles.splitDotRow}>
                  <View
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor:
                          idx === 0
                            ? COLORS.navy900
                            : idx === 1
                            ? COLORS.emerald600
                            : COLORS.amber500,
                      },
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.splitOrg}>{part.organisationNom}</Text>
                    <Text style={styles.splitSub}>{part.libelleQuotePart}</Text>
                  </View>
                </View>
                <View style={styles.splitRight}>
                  <Text style={styles.splitAmount}>{formatXaf(part.montantPrevu)}</Text>
                  <Text style={styles.splitPct}>{part.pourcentage}%</Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {lastAttempt?.statut === 'ECHOUE' ? (
          <InfoBanner
            variant="error"
            title={`Transaction refusée (${lastAttempt.referenceTransaction})`}
            message="Aucun montant n'a été débité. Vous pouvez réessayer avec un autre canal de paiement."
          />
        ) : null}

        {error ? <InfoBanner variant="error" message={error} /> : null}

        {bareme.gratuit ? (
          <InfoBanner
            variant="success"
            message="Cette variante administrative est légalement exonérée de frais (0 FCFA). Aucun règlement n'est nécessaire."
          />
        ) : !isAuthenticated ? (
          <View style={styles.authGateBox}>
            <View style={styles.authGateHeader}>
              <Ionicons name="lock-closed-outline" size={18} color={COLORS.navy900} />
              <Text style={styles.authGateText}>
                Connectez-vous à votre compte citoyen pour régler ces droits et obtenir votre quittance officielle.
              </Text>
            </View>
            {onRequireAuth ? (
              <TouchableOpacity style={styles.authBtn} onPress={onRequireAuth}>
                <Text style={styles.authBtnText}>Se connecter pour payer</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View style={styles.formSection}>
            <Text style={styles.sectionLabel}>1. Moyen de paiement</Text>
            <View style={styles.modesGrid}>
              {PAYMENT_MODES.map((opt) => {
                const selected = modePaiement === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setModePaiement(opt.value)}
                    style={[styles.modeCard, selected && styles.modeCardActive]}
                    activeOpacity={0.85}
                  >
                    <View style={styles.modeCardHeader}>
                      <PaymentMethodIcon mode={opt.value} size={38} />
                      <Ionicons
                        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={18}
                        color={selected ? COLORS.navy900 : COLORS.slate300}
                      />
                    </View>
                    <Text
                      style={[
                        styles.modeLabel,
                        selected && styles.modeLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      {opt.label}
                    </Text>
                    <Text style={styles.modeSub} numberOfLines={1}>
                      {opt.subtitle}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.selectedChannelBar}>
              <PaymentMethodIcon mode={modePaiement} size={26} />
              <Text style={styles.selectedChannelText}>
                Canal sélectionné :{' '}
                <Text style={styles.selectedChannelValue}>
                  {formatModePaiementLabel(modePaiement)}
                </Text>
              </Text>
            </View>

            {(modePaiement === 'MOMO' || modePaiement === 'OM') && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>
                  Numéro {modePaiement === 'MOMO' ? 'MTN MoMo' : 'Orange Money'}
                </Text>
                <TextInput
                  value={phoneInput}
                  onChangeText={setPhoneInput}
                  keyboardType="phone-pad"
                  placeholder="+237 6XX XX XX XX"
                  placeholderTextColor={COLORS.slate400}
                  style={styles.input}
                />
                <Text style={styles.simHint}>
                  Mode simulation académique : aucun débit financier réel.
                </Text>
              </View>
            )}

            {modePaiement === 'CARTE_BANCAIRE' && (
              <View style={styles.cardForm}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Numéro de carte</Text>
                  <TextInput
                    value={cardNumber}
                    onChangeText={setCardNumber}
                    keyboardType="number-pad"
                    maxLength={19}
                    placeholder="4242 4242 4242 4242"
                    placeholderTextColor={COLORS.slate400}
                    style={styles.input}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Titulaire de la carte</Text>
                  <TextInput
                    value={cardName}
                    onChangeText={setCardName}
                    autoCapitalize="characters"
                    placeholder="ARNAUD KAMGA"
                    placeholderTextColor={COLORS.slate400}
                    style={styles.input}
                  />
                </View>
                <View style={styles.cardRow}>
                  <View style={[styles.inputGroup, { flex: 1 }]}>
                    <Text style={styles.inputLabel}>Expiration (MM/AA)</Text>
                    <TextInput
                      value={cardExp}
                      onChangeText={setCardExp}
                      maxLength={5}
                      placeholder="12/28"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.input}
                    />
                  </View>
                  <View style={[styles.inputGroup, { flex: 1 }]}>
                    <Text style={styles.inputLabel}>CVV / CVC</Text>
                    <TextInput
                      value={cardCsc}
                      onChangeText={setCardCsc}
                      keyboardType="number-pad"
                      maxLength={4}
                      placeholder="123"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.input}
                    />
                  </View>
                </View>
              </View>
            )}

            {modePaiement === 'COMPTE_BANCAIRE' && (
              <View style={styles.cardForm}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Établissement bancaire</Text>
                  <TextInput
                    value={bankName}
                    onChangeText={setBankName}
                    placeholder="Ex. Afriland First Bank / BICEC"
                    placeholderTextColor={COLORS.slate400}
                    style={styles.input}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Titulaire du compte</Text>
                  <TextInput
                    value={bankHolder}
                    onChangeText={setBankHolder}
                    placeholder="Nom complet du titulaire"
                    placeholderTextColor={COLORS.slate400}
                    style={styles.input}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Numéro de compte (RIB / IBAN)</Text>
                  <TextInput
                    value={bankIban}
                    onChangeText={setBankIban}
                    autoCapitalize="characters"
                    maxLength={34}
                    placeholder="CM21 10005 00001 32145678901 88"
                    placeholderTextColor={COLORS.slate400}
                    style={styles.input}
                  />
                </View>
              </View>
            )}

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>
                Simuler un échec passerelle (test P6)
              </Text>
              <Switch
                value={simulerEchec}
                onValueChange={setSimulerEchec}
                trackColor={{ false: COLORS.slate300, true: COLORS.rose600 }}
              />
            </View>

            <TouchableOpacity
              onPress={handlePay}
              disabled={submitting}
              style={[
                styles.submitBtn,
                simulerEchec && styles.submitFailBtn,
                submitting && { opacity: 0.6 },
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.white} />
              )}
              <Text style={styles.submitBtnText}>
                {submitting
                  ? 'Traitement en cours...'
                  : simulerEchec
                  ? `Tester un échec (${formatXaf(bareme.montantTotal)})`
                  : `Payer ${formatXaf(bareme.montantTotal)}`}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  loadingCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.slate600,
    fontWeight: '600',
  },
  receiptCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.emerald100,
    overflow: 'hidden',
  },
  receiptHeader: {
    backgroundColor: COLORS.emerald700,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  receiptHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  receiptIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptOverline: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.emerald100,
    letterSpacing: 0.6,
  },
  receiptNumber: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'monospace',
    color: COLORS.white,
  },
  paidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  paidBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.white,
  },
  receiptBody: {
    padding: 15,
    gap: 14,
  },
  receiptGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: COLORS.slate50,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  receiptCell: {
    width: '47%',
    gap: 2,
  },
  cellLabel: {
    fontSize: 11,
    color: COLORS.slate500,
  },
  cellValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.slate900,
  },
  cellMono: {
    fontSize: 11.5,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: COLORS.slate900,
  },
  amountPaid: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.emerald700,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.emerald50,
    borderWidth: 1,
    borderColor: COLORS.emerald100,
  },
  exportBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.emerald700,
  },
  payCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    overflow: 'hidden',
  },
  payHeader: {
    backgroundColor: COLORS.navy900,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  payOverline: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.blue100,
    letterSpacing: 0.6,
  },
  payTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.white,
    marginTop: 2,
  },
  amountBox: {
    alignItems: 'flex-end',
  },
  amountLabel: {
    fontSize: 10,
    color: COLORS.blue100,
  },
  amountDue: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.cmGold,
  },
  payBody: {
    padding: 15,
    gap: 14,
  },
  varianteBox: {
    backgroundColor: COLORS.blue50,
    borderWidth: 1,
    borderColor: COLORS.blue100,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 8,
  },
  varianteList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  varianteChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate300,
  },
  varianteChipActive: {
    backgroundColor: COLORS.navy900,
    borderColor: COLORS.navy900,
  },
  varianteChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.slate700,
  },
  varianteChipTextActive: {
    color: COLORS.white,
  },
  legalRef: {
    fontSize: 11,
    color: COLORS.navy800,
  },
  splitSection: {
    gap: 8,
  },
  splitTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: COLORS.slate600,
    letterSpacing: 0.4,
  },
  progressBar: {
    height: 7,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: COLORS.slate100,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    padding: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: COLORS.slate50,
  },
  splitDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  colorDot: {
    width: 9,
    height: 9,
    borderRadius: RADIUS.full,
  },
  splitOrg: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate900,
  },
  splitSub: {
    fontSize: 11,
    color: COLORS.slate500,
  },
  splitRight: {
    alignItems: 'flex-end',
  },
  splitAmount: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  splitPct: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.emerald700,
  },
  authGateBox: {
    backgroundColor: COLORS.slate50,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 14,
    gap: 12,
  },
  authGateHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  authGateText: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.slate600,
    lineHeight: 18,
  },
  authBtn: {
    backgroundColor: COLORS.navy900,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
    alignItems: 'center',
  },
  authBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  formSection: {
    gap: 12,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: COLORS.slate700,
    letterSpacing: 0.4,
  },
  canalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modeCard: {
    width: '48.5%',
    padding: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.slate200,
    backgroundColor: COLORS.white,
    gap: 5,
  },
  modeCardActive: {
    borderColor: COLORS.navy900,
    backgroundColor: COLORS.blue50,
  },
  modeCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  selectedChannelBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  selectedChannelText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.slate600,
  },
  selectedChannelValue: {
    fontWeight: '800',
    color: COLORS.slate900,
  },
  modeLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.slate800,
  },
  modeLabelActive: {
    color: COLORS.navy900,
  },
  modeSub: {
    fontSize: 10.5,
    color: COLORS.slate500,
  },
  inputGroup: {
    gap: 5,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate700,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.slate900,
    backgroundColor: COLORS.white,
    fontFamily: 'monospace',
  },
  simHint: {
    fontSize: 11,
    color: COLORS.slate500,
  },
  cardForm: {
    gap: 10,
  },
  cardRow: {
    flexDirection: 'row',
    gap: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  switchLabel: {
    fontSize: 12,
    color: COLORS.slate600,
    flex: 1,
  },
  submitBtn: {
    backgroundColor: COLORS.emerald600,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitFailBtn: {
    backgroundColor: COLORS.rose700,
  },
  submitBtnText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '800',
  },
});

