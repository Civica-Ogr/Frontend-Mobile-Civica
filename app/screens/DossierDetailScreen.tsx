import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  RefreshControl,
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
import { triggerCivicaIaAsk } from '../components/CivicaIaAssistant';
import { InfoBanner } from '../components/InfoBanner';
import { KeyboardSafeScrollView } from '../components/KeyboardSafeScrollView';
import { LoadingView } from '../components/LoadingView';
import { PaymentPanel } from '../components/PaymentPanel';
import { PieceUploadCard } from '../components/PieceUploadCard';
import { StatusBadge } from '../components/StatusBadge';
import { TimelineSuivi } from '../components/TimelineSuivi';
import { resolveBackendAssetUrl } from '../config/apiConfig';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { citoyenService } from '../services/citoyenService';
import { Dossier, SelectedMobileFile } from '../types';
import {
  extractApiErrorMessage,
  formatDateShort,
  formatDateTime,
  formatFileSize,
} from '../utils/formatters';
import { storage } from '../utils/storage';

type DetailNavProp = NativeStackNavigationProp<RootStackParamList, 'DossierDetail'>;

export const DossierDetailScreen: React.FC = () => {
  const navigation = useNavigation<DetailNavProp>();
  const route = useRoute<RouteProp<RootStackParamList, 'DossierDetail'>>();
  const { numeroSuivi } = route.params;
  const { isAuthenticated, user } = useAuth();

  const [dossier, setDossier] = useState<Dossier | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Ajout de pièce complémentaire par le citoyen propriétaire
  const [showAddPiece, setShowAddPiece] = useState(false);
  const [extraIntitule, setExtraIntitule] = useState('');
  const [extraFile, setExtraFile] = useState<SelectedMobileFile | null>(null);
  const [uploadingPiece, setUploadingPiece] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<{
    variant: 'success' | 'error';
    message: string;
  } | null>(null);

  const fetchDossier = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const data = await citoyenService.suivreDossierPublic(numeroSuivi);
        setDossier(data);
        await storage.addRecentTrackingNumber(data.numeroSuivi);
      } catch (err) {
        setError(
          extractApiErrorMessage(err, 'Impossible de charger les détails de ce dossier.')
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [numeroSuivi]
  );

  useEffect(() => {
    fetchDossier(false);
  }, [fetchDossier]);

  const handleCopyTracking = async () => {
    await Clipboard.setStringAsync(dossier?.numeroSuivi || numeroSuivi);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenAttachment = async (urlPath: string) => {
    const fullUrl = resolveBackendAssetUrl(urlPath);
    if (!fullUrl) return;
    try {
      await Linking.openURL(fullUrl);
    } catch {
      setUploadFeedback({
        variant: 'error',
        message: "Impossible d'ouvrir ce document sur l'appareil.",
      });
    }
  };

  const handleUploadExtraPiece = async () => {
    if (!dossier || !extraFile) {
      setUploadFeedback({
        variant: 'error',
        message: 'Veuillez sélectionner ou photographier une pièce avant l’envoi.',
      });
      return;
    }

    const title = extraIntitule.trim() || extraFile.name;
    setUploadingPiece(true);
    setUploadFeedback(null);
    try {
      await citoyenService.ajouterPiece(dossier.numeroSuivi, title, extraFile);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setExtraIntitule('');
      setExtraFile(null);
      setShowAddPiece(false);
      setUploadFeedback({
        variant: 'success',
        message: `Pièce « ${title} » transmise avec succès.`,
      });
      await fetchDossier(true);
    } catch (err) {
      setUploadFeedback({
        variant: 'error',
        message: extractApiErrorMessage(err, "Échec de l'envoi de la pièce justificative."),
      });
    } finally {
      setUploadingPiece(false);
    }
  };

  if (loading) {
    return <LoadingView message={`Chargement du dossier ${numeroSuivi}...`} />;
  }

  if (error || !dossier) {
    return (
      <View style={styles.errorContainer}>
        <InfoBanner
          variant="error"
          title="Dossier introuvable"
          message={error || 'Vérifiez votre numéro de suivi ou votre connexion API.'}
        />
        <TouchableOpacity style={styles.retryBtn} onPress={() => fetchDossier(false)}>
          <Ionicons name="refresh" size={18} color={COLORS.white} />
          <Text style={styles.retryBtnText}>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isOwner = Boolean(isAuthenticated && user && user.id === dossier.citoyenId);
  const canAddPieces =
    isOwner && dossier.statut !== 'VALIDE' && dossier.statut !== 'RETIRE';

  return (
    <KeyboardSafeScrollView
      containerStyle={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchDossier(true);
          }}
          tintColor={COLORS.navy900}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Fiche d'identité du dossier */}
      <View style={[styles.card, SHADOWS.card]}>
        <View style={styles.topRow}>
          <TouchableOpacity
            style={styles.trackingBadge}
            onPress={handleCopyTracking}
            activeOpacity={0.8}
          >
            <Text style={styles.trackingCode}>{dossier.numeroSuivi}</Text>
            <Ionicons
              name={copied ? 'checkmark-done' : 'copy-outline'}
              size={14}
              color={COLORS.navy900}
            />
          </TouchableOpacity>
          <StatusBadge statut={dossier.statut} size="md" />
        </View>

        {copied ? (
          <Text style={styles.copiedHint}>Numéro de suivi copié dans le presse-papiers.</Text>
        ) : null}

        <Text style={styles.demarcheTitle}>{dossier.demarcheTitre}</Text>

        <View style={styles.infoGrid}>
          <View style={styles.infoRow}>
            <Ionicons name="person-outline" size={15} color={COLORS.slate500} />
            <Text style={styles.infoLabel}>Usager :</Text>
            <Text style={styles.infoVal}>{dossier.citoyenNomComplet}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="business-outline" size={15} color={COLORS.slate500} />
            <Text style={styles.infoLabel}>Service :</Text>
            <Text style={styles.infoVal}>
              {dossier.serviceCourantNom || 'En attente de prise en charge'}
            </Text>
          </View>
          {dossier.organisationNom ? (
            <View style={styles.infoRow}>
              <Ionicons name="ribbon-outline" size={15} color={COLORS.slate500} />
              <Text style={styles.infoLabel}>Administration :</Text>
              <Text style={styles.infoVal}>{dossier.organisationNom}</Text>
            </View>
          ) : null}
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={15} color={COLORS.slate500} />
            <Text style={styles.infoLabel}>Déposé le :</Text>
            <Text style={styles.infoVal}>{formatDateTime(dossier.createdAt)}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="flash-outline" size={15} color={COLORS.slate500} />
            <Text style={styles.infoLabel}>Priorité :</Text>
            <Text
              style={[
                styles.infoVal,
                dossier.priorite === 'URGENTE' && { color: COLORS.amber600 },
              ]}
            >
              {dossier.priorite === 'URGENTE' ? 'Urgente' : 'Normale'} · Délai ~
              {dossier.delaiIndicatifJours} j
            </Text>
          </View>
        </View>
      </View>

      {/* Motif de rejet éventuel + aide IA citoyen */}
      {dossier.statut === 'REJETE' && dossier.motifRejet ? (
        <View style={{ gap: 8 }}>
          <InfoBanner
            variant="error"
            title="Motif de rejet signalé par l'administration"
            message={dossier.motifRejet}
          />
          <TouchableOpacity
            style={styles.iaHelpBtn}
            onPress={() =>
              triggerCivicaIaAsk({
                question: `Mon dossier ${dossier.numeroSuivi} a été rejeté avec le motif suivant : "${dossier.motifRejet}". Que dois-je corriger exactement ?`,
                numeroSuivi: dossier.numeroSuivi,
                demarcheCode: dossier.demarcheCode,
                pageContexte: 'dossier-detail-rejet',
                autoSend: true,
              })
            }
          >
            <Ionicons name="sparkles" size={16} color={COLORS.navy900} />
            <Text style={styles.iaHelpBtnText}>
              Demander à Civica IA comment corriger ce rejet
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {uploadFeedback ? (
        <InfoBanner variant={uploadFeedback.variant} message={uploadFeedback.message} />
      ) : null}

      {/* Module Financier & Paiement Mobile */}
      <PaymentPanel
        numeroSuivi={dossier.numeroSuivi}
        demarcheCode={dossier.demarcheCode}
        onPaymentSuccess={() => fetchDossier(true)}
        onRequireAuth={() => navigation.navigate('Login')}
      />

      {/* Pièces justificatives */}
      <View style={[styles.card, SHADOWS.card]}>
        <View style={styles.sectionHeaderRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>
              Pièces justificatives ({dossier.pieces?.length || 0})
            </Text>
            <Text style={styles.sectionSubtitle}>
              Documents vérifiés pour votre demande
            </Text>
          </View>
          {canAddPieces ? (
            <TouchableOpacity
              style={styles.addPieceToggleBtn}
              onPress={() => setShowAddPiece((v) => !v)}
            >
              <Ionicons
                name={showAddPiece ? 'close' : 'add'}
                size={16}
                color={COLORS.white}
              />
              <Text style={styles.addPieceToggleText}>
                {showAddPiece ? 'Fermer' : 'Ajouter'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {showAddPiece && canAddPieces ? (
          <View style={styles.addPieceBox}>
            <PieceUploadCard
              intitule={extraIntitule}
              editableIntitule
              onChangeIntitule={setExtraIntitule}
              selectedFile={extraFile}
              onSelectFile={setExtraFile}
              onRemoveFile={() => setExtraFile(null)}
              disabled={uploadingPiece}
            />
            <TouchableOpacity
              style={[styles.uploadConfirmBtn, uploadingPiece && { opacity: 0.65 }]}
              onPress={handleUploadExtraPiece}
              disabled={uploadingPiece}
            >
              {uploadingPiece ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Ionicons name="cloud-upload-outline" size={18} color={COLORS.white} />
              )}
              <Text style={styles.uploadConfirmText}>
                {uploadingPiece ? 'Téléversement en cours...' : 'Transmettre cette pièce'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {!dossier.pieces || dossier.pieces.length === 0 ? (
          <Text style={styles.emptyText}>
            Aucune pièce justificative attachée pour le moment.
          </Text>
        ) : (
          <View style={{ gap: 10 }}>
            {dossier.pieces.map((piece) => (
              <View key={piece.id} style={styles.pieceRow}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.pieceTop}>
                    <Text style={styles.pieceName}>{piece.intitule}</Text>
                    <StatusBadge statut={piece.statutValidation} size="sm" />
                  </View>
                  <Text style={styles.pieceMeta}>
                    {formatFileSize(piece.tailleOctets)} · Ajoutée le{' '}
                    {formatDateShort(piece.uploadedAt)}
                  </Text>
                  {piece.observationsIa ? (
                    <Text style={styles.pieceObs}>{piece.observationsIa}</Text>
                  ) : null}
                </View>

                {piece.urlTelechargement ? (
                  <TouchableOpacity
                    style={styles.downloadBtn}
                    onPress={() => handleOpenAttachment(piece.urlTelechargement)}
                  >
                    <Ionicons name="open-outline" size={18} color={COLORS.navy900} />
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Historique / Chronologie */}
      <View style={[styles.card, SHADOWS.card]}>
        <Text style={styles.sectionTitle}>Chronologie du traitement</Text>
        <Text style={styles.sectionSubtitle}>
          Suivi horodaté des étapes réglementaires
        </Text>
        <View style={{ marginTop: 8 }}>
          <TimelineSuivi historiques={dossier.historiques || []} />
        </View>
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
    paddingBottom: 96,
    gap: 14,
  },
  errorContainer: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    gap: 14,
    backgroundColor: COLORS.slate50,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.navy900,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
  },
  retryBtnText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 14,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  trackingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.blue50,
    borderWidth: 1,
    borderColor: COLORS.blue100,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  trackingCode: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  copiedHint: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.emerald600,
  },
  demarcheTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  infoGrid: {
    gap: 7,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.slate500,
  },
  infoVal: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate800,
  },
  iaHelpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.blue50,
    borderWidth: 1,
    borderColor: COLORS.blue100,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  iaHelpBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.slate500,
  },
  addPieceToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.navy900,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  addPieceToggleText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
  },
  addPieceBox: {
    gap: 10,
    paddingTop: 6,
  },
  uploadConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.emerald600,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
  },
  uploadConfirmText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.slate500,
    fontStyle: 'italic',
  },
  pieceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.slate50,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  pieceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  pieceName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  pieceMeta: {
    fontSize: 11,
    color: COLORS.slate500,
  },
  pieceObs: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.navy800,
  },
  downloadBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

