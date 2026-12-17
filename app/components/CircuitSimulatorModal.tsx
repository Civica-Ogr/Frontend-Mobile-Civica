import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../constants/theme';
import { demarcheService } from '../services/demarcheService';
import { CircuitEvaluationResult } from '../types';
import { extractApiErrorMessage, formatXaf } from '../utils/formatters';
import { InfoBanner } from './InfoBanner';
import { KeyboardSafeScrollView } from './KeyboardSafeScrollView';

interface CircuitSimulatorModalProps {
  visible: boolean;
  onClose: () => void;
  onStartDemarche?: (variante: string) => void;
}

export const CircuitSimulatorModal: React.FC<CircuitSimulatorModalProps> = ({
  visible,
  onClose,
  onStartDemarche,
}) => {
  const [joursInput, setJoursInput] = useState('30');
  const [naissanceCameroun, setNaissanceCameroun] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CircuitEvaluationResult | null>(null);

  const evaluate = async (customJours?: string) => {
    const raw = customJours ?? joursInput;
    const days = parseInt(raw, 10);
    if (Number.isNaN(days) || days < 0) {
      setError('Veuillez saisir un nombre de jours valide (≥ 0).');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await demarcheService.evaluerCircuitActeNaissance(
        days,
        naissanceCameroun
      );
      setResult(res);
    } catch (err) {
      setError(
        extractApiErrorMessage(err, 'Impossible d’évaluer le circuit pour le moment.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.overline}>COMPILATEUR EBNF · ÉTAT CIVIL</Text>
            <Text style={styles.title}>Simulateur Acte de Naissance</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color={COLORS.slate700} />
          </TouchableOpacity>
        </View>

        <KeyboardSafeScrollView contentContainerStyle={styles.body}>
          <Text style={styles.intro}>
            Indiquez l'âge de l'enfant ou du demandeur depuis la naissance pour déterminer automatiquement le circuit légal applicable au Cameroun (Ordonnance n° 81-02).
          </Text>

          <View style={styles.card}>
            <Text style={styles.label}>Jours écoulés depuis la naissance</Text>
            <TextInput
              value={joursInput}
              onChangeText={setJoursInput}
              keyboardType="number-pad"
              placeholder="Ex : 45"
              placeholderTextColor={COLORS.slate400}
              style={styles.input}
            />

            <View style={styles.presetsRow}>
              {[
                { label: '≤ 90j (30j)', val: '30' },
                { label: '91–365j (180j)', val: '180' },
                { label: '> 365j (730j)', val: '730' },
              ].map((p) => (
                <TouchableOpacity
                  key={p.val}
                  style={styles.presetChip}
                  onPress={() => {
                    setJoursInput(p.val);
                    void evaluate(p.val);
                  }}
                >
                  <Text style={styles.presetText}>{p.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.label}>Naissance survenue au Cameroun</Text>
              <Switch
                value={naissanceCameroun}
                onValueChange={setNaissanceCameroun}
                trackColor={{ false: COLORS.slate300, true: COLORS.emerald600 }}
              />
            </View>

            <TouchableOpacity
              style={styles.evalBtn}
              onPress={() => evaluate()}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Ionicons name="analytics-outline" size={18} color={COLORS.white} />
              )}
              <Text style={styles.evalBtnText}>Évaluer le circuit applicable</Text>
            </TouchableOpacity>
          </View>

          {error ? <InfoBanner variant="error" message={error} /> : null}

          {result ? (
            <View style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <View style={styles.variantBadge}>
                  <Text style={styles.variantBadgeText}>
                    {result.varianteSelectionnee}
                  </Text>
                </View>
                <Text style={styles.feeText}>
                  {result.fraisFcfa === 0 ? 'Gratuit (0 FCFA)' : formatXaf(result.fraisFcfa)}
                </Text>
              </View>

              <Text style={styles.resultTitle}>{result.libelle}</Text>

              <View style={styles.metaRow}>
                <Text style={styles.metaChip}>
                  Délai indicatif : {result.delaiIndicatifJours} jour(s)
                </Text>
                <Text style={styles.metaMono}>Règle : {result.conditionEbnfVerifiee}</Text>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Pièces justificatives requises</Text>
                {result.piecesRequises?.map((p) => (
                  <View key={p.code} style={styles.itemRow}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={16}
                      color={COLORS.emerald600}
                    />
                    <Text style={styles.itemText}>{p.intitule}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Étapes du circuit administratif</Text>
                {result.workflow?.map((w) => (
                  <View key={w.ordre} style={styles.stepRow}>
                    <View style={styles.stepNum}>
                      <Text style={styles.stepNumText}>{w.ordre}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.stepAction}>{w.action}</Text>
                      <Text style={styles.stepMeta}>
                        {w.organisationCode} · {w.serviceCode}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {onStartDemarche ? (
                <TouchableOpacity
                  style={styles.startBtn}
                  onPress={() => {
                    onClose();
                    onStartDemarche(result.varianteSelectionnee);
                  }}
                >
                  <Text style={styles.startBtnText}>
                    Déposer avec ce circuit ({result.varianteSelectionnee})
                  </Text>
                  <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </KeyboardSafeScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surfaceBlue,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
  },
  overline: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.navy900,
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.slate900,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.slate100,
  },
  body: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  intro: {
    fontSize: 13,
    color: COLORS.slate600,
    lineHeight: 19,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 15,
    gap: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate800,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.slate900,
    fontFamily: 'monospace',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    backgroundColor: COLORS.blue50,
    borderWidth: 1,
    borderColor: COLORS.blue100,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  presetText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.navy900,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  evalBtn: {
    backgroundColor: COLORS.navy900,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  evalBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  resultCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.emerald100,
    padding: 15,
    gap: 12,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  variantBadge: {
    backgroundColor: COLORS.navy900,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  variantBadgeText: {
    color: COLORS.white,
    fontSize: 11.5,
    fontWeight: '800',
  },
  feeText: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.emerald700,
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  metaRow: {
    gap: 4,
  },
  metaChip: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.slate700,
  },
  metaMono: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: COLORS.slate500,
  },
  section: {
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: COLORS.slate600,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  itemText: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.slate800,
    lineHeight: 18,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.blue50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.navy900,
  },
  stepAction: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.slate900,
  },
  stepMeta: {
    fontSize: 11,
    color: COLORS.slate500,
  },
  startBtn: {
    backgroundColor: COLORS.emerald600,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  startBtnText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '800',
  },
});

