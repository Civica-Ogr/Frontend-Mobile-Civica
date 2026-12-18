import React, { ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardOverlap } from '../hooks/useKeyboardOverlap';
import { mobileIaApi } from '../services/ia.api';
import type {
  AuditCompletudeDto,
  CivicaIaMessage,
  IaStatusDto,
} from '../types';
import { getPiecesRequisesByDemarche } from '../utils/demarchePresets';
import { CivicaIaRichText } from './CivicaIaRichText';

export interface MobileCivicaIaAskPayload {
  question: string;
  numeroSuivi?: string;
  demarcheCode?: string;
  pageContexte?: string;
  autoSend?: boolean;
}

type AskListener = (payload: MobileCivicaIaAskPayload) => void;
const askListeners = new Set<AskListener>();

export function triggerCivicaIaAsk(payload: MobileCivicaIaAskPayload): void {
  askListeners.forEach((listener) => listener(payload));
}

interface UiMessage extends CivicaIaMessage {
  id: string;
  sourceProvider?: string;
  modeleUtilise?: string;
  modeDegrade?: boolean;
  latenceMs?: number;
  avertissement?: string;
  suggestionsRapides?: string[];
}

export interface CivicaIaFloatingAssistantProps {
  numeroSuivi?: string;
  demarcheCode?: string;
  pageContexte?: string;
}

const MOBILE_DEMARCHES_PRECHECK = [
  { code: 'DEM-CNI', label: 'CNI Biométrique' },
  { code: 'DEM-ACTE-NAISS', label: 'Acte de Naissance' },
  { code: 'DEM-CASIER-JUD', label: 'Casier Judiciaire' },
];

export const CivicaIaFloatingAssistant: React.FC<CivicaIaFloatingAssistantProps> = ({
  numeroSuivi,
  demarcheCode,
  pageContexte = 'mobile-app',
}) => {
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<'CHAT' | 'PRECHECK'>('CHAT');
  const [status, setStatus] = useState<IaStatusDto | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [ctxNumero, setCtxNumero] = useState<string | undefined>(numeroSuivi);
  const [ctxDemarche, setCtxDemarche] = useState<string | undefined>(demarcheCode);

  // État pré-contrôle mobile
  const [precheckCode, setPrecheckCode] = useState<string>(demarcheCode || 'DEM-CNI');
  const [checkedPieces, setCheckedPieces] = useState<string[]>([]);
  const [precheckResult, setPrecheckResult] = useState<AuditCompletudeDto | null>(null);
  const [precheckLoading, setPrecheckLoading] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [composerExtraLift, setComposerExtraLift] = useState(0);

  const insets = useSafeAreaInsets();
  const { containerRef, keyboardOverlap, keyboardTopY, isKeyboardVisible } =
    useKeyboardOverlap();
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const composerRef = useRef<ComponentRef<typeof View> | null>(null);

  const closeAssistant = useCallback(() => {
    Keyboard.dismiss();
    setVisible(false);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android' || !visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeAssistant();
      return true;
    });
    return () => sub.remove();
  }, [closeAssistant, visible]);

  useEffect(() => {
    if (!visible || mode !== 'CHAT' || keyboardTopY === null) {
      setComposerExtraLift(0);
      return;
    }
    if (Platform.OS !== 'android') {
      return;
    }
    const timer = setTimeout(() => {
      composerRef.current?.measureInWindow((_x, y, _w, h) => {
        if (!h) return;
        const composerBottom = y + h;
        const desiredBottom = keyboardTopY - 8;
        if (composerBottom > desiredBottom) {
          const deficit = Math.ceil(composerBottom - desiredBottom);
          setComposerExtraLift((prev) => Math.min(280, prev + deficit));
        }
      });
    }, 80);
    return () => clearTimeout(timer);
  }, [isInputFocused, keyboardOverlap, keyboardTopY, mode, visible]);

  useEffect(() => {
    if (!visible || mode !== 'CHAT' || !isKeyboardVisible) return;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 100);
    return () => clearTimeout(timer);
  }, [isKeyboardVisible, mode, visible]);

  useEffect(() => {
    setCtxNumero(numeroSuivi);
  }, [numeroSuivi]);

  useEffect(() => {
    setCtxDemarche(demarcheCode);
    if (demarcheCode) {
      setPrecheckCode(demarcheCode);
    }
  }, [demarcheCode]);

  useEffect(() => {
    let active = true;
    mobileIaApi
      .getStatus()
      .then((res) => {
        if (active) setStatus(res);
      })
      .catch(() => {
        // Mode hors-ligne ou backend injoignable toléré
      });
    return () => {
      active = false;
    };
  }, []);

  const sendQuestion = useCallback(
    async (
      rawQuestion: string,
      overrides?: { numeroSuivi?: string; demarcheCode?: string; pageContexte?: string }
    ) => {
      const trimmed = rawQuestion.trim();
      if (!trimmed || sending) return;

      setErrorMsg(null);
      const userMsg: UiMessage = {
        id: `m-u-${Date.now()}`,
        role: 'user',
        content: trimmed,
      };
      const historyForApi: CivicaIaMessage[] = [
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ].slice(-8);

      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setSending(true);

      try {
        const res = await mobileIaApi.chat({
          question: trimmed,
          numeroSuivi: overrides?.numeroSuivi ?? ctxNumero,
          demarcheCode: overrides?.demarcheCode ?? ctxDemarche,
          pageContexte: overrides?.pageContexte ?? pageContexte,
          historique: historyForApi,
        });

        const botMsg: UiMessage = {
          id: `m-a-${Date.now()}`,
          role: 'assistant',
          content: res.reponse,
          sourceProvider: res.sourceProvider,
          modeleUtilise: res.modeleUtilise,
          modeDegrade: res.modeDegrade,
          latenceMs: res.latenceMs,
          avertissement: res.avertissement,
          suggestionsRapides: res.suggestionsRapides,
        };
        setMessages((prev) => [...prev, botMsg]);
      } catch {
        setErrorMsg(
          'Impossible de joindre Civica IA sur le serveur configuré. Vérifiez la connexion backend.'
        );
      } finally {
        setSending(false);
      }
    },
    [sending, messages, ctxNumero, ctxDemarche, pageContexte]
  );

  useEffect(() => {
    const handler: AskListener = (payload) => {
      if (payload.numeroSuivi) setCtxNumero(payload.numeroSuivi);
      if (payload.demarcheCode) setCtxDemarche(payload.demarcheCode);
      setMode('CHAT');
      setVisible(true);
      if (payload.autoSend !== false) {
        void sendQuestion(payload.question, {
          numeroSuivi: payload.numeroSuivi,
          demarcheCode: payload.demarcheCode,
          pageContexte: payload.pageContexte,
        });
      } else {
        setInput(payload.question);
      }
    };
    askListeners.add(handler);
    return () => {
      askListeners.delete(handler);
    };
  }, [sendQuestion]);

  const togglePiece = (intitule: string) => {
    setPrecheckResult(null);
    setCheckedPieces((prev) =>
      prev.includes(intitule) ? prev.filter((item) => item !== intitule) : [...prev, intitule]
    );
  };

  const runMobilePrecheck = async () => {
    setPrecheckLoading(true);
    setErrorMsg(null);
    try {
      const res = await mobileIaApi.precheckCompletude({
        demarcheCode: precheckCode,
        intitulesPieces: checkedPieces,
      });
      setPrecheckResult(res);
    } catch {
      setErrorMsg('Le pré-contrôle Civica IA est momentanément indisponible.');
    } finally {
      setPrecheckLoading(false);
    }
  };

  const suggestedPieces = getPiecesRequisesByDemarche(precheckCode);

  const quickPrompts = ctxNumero
    ? [
        `Expliquez l'avancement du dossier ${ctxNumero}`,
        'Que faire si un complément est demandé ?',
        'Comment payer en sécurité sur Mobile ?',
      ]
    : [
        'Comment déposer une demande sur Civica ?',
        'Quelles pièces obligatoires pour la CNI ?',
        'Mes données sont-elles protégées avec Civica IA ?',
      ];

  const androidBottomPadding =
    Platform.OS === 'android' && isKeyboardVisible
      ? Math.max(keyboardOverlap, 0) + composerExtraLift
      : 0;

  const panelContent = (
    <View
      ref={containerRef}
      collapsable={false}
      style={[
        styles.modalRoot,
        androidBottomPadding > 0 ? { paddingBottom: androidBottomPadding } : undefined,
      ]}
    >
      <KeyboardAvoidingView
        style={styles.modalFlex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* En-tête */}
        <View
          style={[
            styles.header,
            { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 44 : 16) },
          ]}
        >
          <View style={styles.headerLeft}>
            <View style={styles.headerBadgeIcon}>
              <Image
                source={require('../../assets/icon.png')}
                style={styles.headerLogo}
                resizeMode="contain"
              />
            </View>
            <View>
              <Text style={styles.headerTitle}>Civica IA — Mobile</Text>
              <Text style={styles.headerSub}>
                {status?.geminiConfigure
                  ? `Moteur IA actif (${status.modelePrincipal}) · PII masquées`
                  : 'Assistance locale · Avis consultatif'}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Fermer Civica IA"
            onPress={closeAssistant}
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={22} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Onglets Discussion / Pré-contrôle */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabBtn, mode === 'CHAT' && styles.tabBtnActive]}
            onPress={() => setMode('CHAT')}
          >
            <Text style={[styles.tabText, mode === 'CHAT' && styles.tabTextActive]}>
              Assistant IA
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, mode === 'PRECHECK' && styles.tabBtnActive]}
            onPress={() => {
              Keyboard.dismiss();
              setMode('PRECHECK');
            }}
          >
            <Text style={[styles.tabText, mode === 'PRECHECK' && styles.tabTextActive]}>
              Pré-contrôle Pièces
            </Text>
          </TouchableOpacity>
        </View>

        {mode === 'CHAT' ? (
          <>
            <ScrollView
              ref={scrollRef}
              style={styles.chatScroll}
              contentContainerStyle={styles.chatContent}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
            >
              {messages.length === 0 ? (
                <View style={styles.welcomeBox}>
                  <View style={styles.welcomeHeader}>
                    <Image
                      source={require('../../assets/icon.png')}
                      style={styles.welcomeLogo}
                      resizeMode="contain"
                    />
                    <Text style={styles.welcomeTitle}>Bonjour, je suis Civica IA</Text>
                  </View>
                  <Text style={styles.welcomeBody}>
                    Posez vos questions sur les démarches, pièces justificatives, paiements et
                    statuts de dossiers. Aucune donnée sensible n&apos;est envoyée au LLM.
                  </Text>
                  <Text style={styles.sectionLabel}>Questions rapides :</Text>
                  {quickPrompts.map((prompt, index) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.quickBtn}
                      onPress={() => void sendQuestion(prompt)}
                    >
                      <Text style={styles.quickBtnText}>{prompt}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                messages.map((msg) => (
                  <View
                    key={msg.id}
                    style={[
                      styles.msgWrap,
                      msg.role === 'user' ? styles.msgWrapUser : styles.msgWrapBot,
                    ]}
                  >
                    <View
                      style={[
                        styles.bubble,
                        msg.role === 'user' ? styles.bubbleUser : styles.bubbleBot,
                      ]}
                    >
                      {msg.role === 'user' ? (
                        <Text style={[styles.bubbleText, styles.bubbleTextUser]}>
                          {msg.content}
                        </Text>
                      ) : (
                        <CivicaIaRichText text={msg.content} />
                      )}
                    </View>
                    {msg.role === 'assistant' && (
                      <View style={styles.metaRow}>
                        <Text style={styles.metaTag}>
                          {msg.modeDegrade ? 'Repli déterministe' : 'Gemini IA'}
                          {msg.modeleUtilise ? ` · ${msg.modeleUtilise}` : ''}
                          {typeof msg.latenceMs === 'number' ? ` · ${msg.latenceMs} ms` : ''}
                        </Text>
                        {msg.suggestionsRapides && msg.suggestionsRapides.length > 0 && (
                          <View style={styles.chipsWrap}>
                            {msg.suggestionsRapides.map((chip, idx) => (
                              <TouchableOpacity
                                key={idx}
                                style={styles.chipBtn}
                                onPress={() => void sendQuestion(chip)}
                              >
                                <Text style={styles.chipText}>{chip}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                ))
              )}

              {sending && (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color="#3730a3" />
                  <Text style={styles.loadingText}>Civica IA rédige sa réponse...</Text>
                </View>
              )}

              {errorMsg && <Text style={styles.errorBox}>{errorMsg}</Text>}
            </ScrollView>

            <View
              ref={composerRef}
              collapsable={false}
              style={[
                styles.composer,
                { paddingBottom: isKeyboardVisible ? 10 : Math.max(insets.bottom, 12) },
              ]}
            >
              {!isKeyboardVisible && (
                <Text style={styles.hintAboveInput}>
                  Avis consultatif uniquement — identifiants personnels anonymisés automatiquement.
                </Text>
              )}
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.textInput, isInputFocused && styles.textInputFocused]}
                  value={input}
                  onChangeText={setInput}
                  onFocus={() => {
                    setIsInputFocused(true);
                    setTimeout(() => {
                      scrollRef.current?.scrollToEnd({ animated: true });
                    }, 120);
                  }}
                  onBlur={() => setIsInputFocused(false)}
                  onContentSizeChange={() => {
                    scrollRef.current?.scrollToEnd({ animated: true });
                  }}
                  placeholder="Votre question pour Civica IA..."
                  placeholderTextColor="#94a3b8"
                  textAlignVertical="top"
                  maxLength={1500}
                  multiline
                />
                <TouchableOpacity
                  disabled={sending || !input.trim()}
                  onPress={() => void sendQuestion(input)}
                  style={[
                    styles.sendBtn,
                    (sending || !input.trim()) && styles.sendBtnDisabled,
                  ]}
                >
                  <Ionicons name="send" size={18} color="#ffffff" />
                </TouchableOpacity>
              </View>
            </View>
          </>
        ) : (
          <ScrollView
            style={styles.chatScroll}
            contentContainerStyle={[
              styles.chatContent,
              { paddingBottom: Math.max(insets.bottom + 16, 24) },
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            <Text style={styles.sectionLabel}>1. Choisissez votre démarche :</Text>
            <View style={styles.chipsWrap}>
              {MOBILE_DEMARCHES_PRECHECK.map((dem) => (
                <TouchableOpacity
                  key={dem.code}
                  style={[
                    styles.demChip,
                    precheckCode === dem.code && styles.demChipActive,
                  ]}
                  onPress={() => {
                    setPrecheckCode(dem.code);
                    setCheckedPieces([]);
                    setPrecheckResult(null);
                  }}
                >
                  <Text
                    style={[
                      styles.demChipText,
                      precheckCode === dem.code && styles.demChipTextActive,
                    ]}
                  >
                    {dem.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.sectionLabel, { marginTop: 14 }]}>
              2. Cochez les pièces déjà préparées :
            </Text>
            {suggestedPieces.map((piece, idx) => {
              const checked = checkedPieces.includes(piece.intitule);
              return (
                <TouchableOpacity
                  key={idx}
                  style={[styles.pieceRow, checked && styles.pieceRowActive]}
                  onPress={() => togglePiece(piece.intitule)}
                >
                  <Ionicons
                    name={checked ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={checked ? '#1d4ed8' : '#64748b'}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pieceTitle}>{piece.intitule}</Text>
                    <Text style={styles.pieceDesc}>{piece.description}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              disabled={precheckLoading}
              onPress={() => void runMobilePrecheck()}
              style={styles.precheckBtn}
            >
              {precheckLoading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons name="checkmark-done-outline" size={16} color="#e0e7ff" />
              )}
              <Text style={styles.precheckBtnText}>
                {precheckLoading ? 'Analyse en cours...' : 'Lancer le pré-contrôle Civica IA'}
              </Text>
            </TouchableOpacity>

            {errorMsg && <Text style={styles.errorBox}>{errorMsg}</Text>}

            {precheckResult && (
              <View style={styles.resultCard}>
                <Text style={styles.resultTitle}>
                  Complétude estimée : {precheckResult.scoreCompletude} % ({precheckResult.avisIa})
                </Text>
                <Text style={styles.metaTag}>
                  {precheckResult.modeDegrade
                    ? 'Repli déterministe'
                    : `Gemini · ${precheckResult.modeleUtilise || 'gemini-3.5-flash-lite'}`}
                </Text>
                <View style={{ marginVertical: 4 }}>
                  <CivicaIaRichText text={precheckResult.syntheseAnalyse} />
                </View>
                {precheckResult.piecesManquantes.length > 0 && (
                  <View style={styles.missingBox}>
                    <Text style={styles.missingTitle}>Pièces manquantes :</Text>
                    {precheckResult.piecesManquantes.map((m, i) => (
                      <Text key={i} style={styles.missingItem}>
                        • {m}
                      </Text>
                    ))}
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </View>
  );

  return (
    <>
      {/* Bouton flottant Civica IA visible sur Mobile */}
      {!visible && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Ouvrir l'assistant Civica IA"
          activeOpacity={0.85}
          onPress={() => setVisible(true)}
          style={styles.fab}
        >
          <View style={styles.fabIconWrap}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.fabLogo}
              resizeMode="contain"
            />
          </View>
          <View>
            <Text style={styles.fabTitle}>Civica IA</Text>
            <Text style={styles.fabSubtitle}>
              {status?.geminiConfigure ? 'En ligne · 24/7' : 'Aide 24/7'}
            </Text>
          </View>
        </TouchableOpacity>
      )}

      {Platform.OS === 'ios' ? (
        <Modal
          visible={visible}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={closeAssistant}
        >
          {panelContent}
        </Modal>
      ) : visible ? (
        <View style={styles.androidOverlay} pointerEvents="box-none">
          {panelContent}
        </View>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 84,
    zIndex: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1e3a8a',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    elevation: 6,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  fabIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabLogo: {
    width: 24,
    height: 24,
  },
  fabTitle: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  fabSubtitle: {
    color: '#e0e7ff',
    fontSize: 10,
    fontWeight: '600',
  },
  androidOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    elevation: 24,
    backgroundColor: '#f8fafc',
  },
  modalRoot: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  modalFlex: {
    flex: 1,
  },
  header: {
    backgroundColor: '#1e3a8a',
    paddingBottom: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerBadgeIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLogo: {
    width: 28,
    height: 28,
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  headerSub: {
    color: '#c7d2fe',
    fontSize: 11,
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: '#3730a3',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  tabTextActive: {
    color: '#3730a3',
    fontWeight: '800',
  },
  chatScroll: {
    flex: 1,
  },
  chatContent: {
    padding: 16,
    paddingBottom: 24,
  },
  welcomeBox: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  welcomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  welcomeLogo: {
    width: 24,
    height: 24,
  },
  welcomeTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  welcomeBody: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    marginBottom: 14,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: '#64748b',
    marginBottom: 8,
  },
  quickBtn: {
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#c7d2fe',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  quickBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#312e81',
  },
  msgWrap: {
    marginBottom: 12,
    maxWidth: '90%',
  },
  msgWrapUser: {
    alignSelf: 'flex-end',
  },
  msgWrapBot: {
    alignSelf: 'flex-start',
  },
  bubble: {
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  bubbleUser: {
    backgroundColor: '#3730a3',
  },
  bubbleBot: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  bubbleText: {
    fontSize: 13,
    lineHeight: 19,
  },
  bubbleTextUser: {
    color: '#ffffff',
  },
  bubbleTextBot: {
    color: '#1e293b',
  },
  metaRow: {
    marginTop: 4,
  },
  metaTag: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  chipBtn: {
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#c7d2fe',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: 11,
    color: '#3730a3',
    fontWeight: '600',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  loadingText: {
    fontSize: 12,
    color: '#475569',
  },
  errorBox: {
    backgroundColor: '#fff1f2',
    color: '#9f1239',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    marginTop: 8,
  },
  composer: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    padding: 12,
  },
  hintAboveInput: {
    fontSize: 10,
    color: '#64748b',
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  textInput: {
    flex: 1,
    minHeight: 46,
    maxHeight: 112,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    lineHeight: 20,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  textInputFocused: {
    borderColor: '#2563eb',
    backgroundColor: '#ffffff',
  },
  sendBtn: {
    backgroundColor: '#3730a3',
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  demChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  demChipActive: {
    backgroundColor: '#1e3a8a',
    borderColor: '#1e3a8a',
  },
  demChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  demChipTextActive: {
    color: '#ffffff',
  },
  pieceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
  },
  pieceRowActive: {
    borderColor: '#3b82f6',
    backgroundColor: '#eff6ff',
  },
  pieceTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  pieceDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  precheckBtn: {
    marginTop: 10,
    backgroundColor: '#3730a3',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  precheckBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  resultCard: {
    marginTop: 14,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#c7d2fe',
    gap: 6,
  },
  resultTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1e293b',
  },
  resultSynthesis: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  missingBox: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
  },
  missingTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400e',
    marginBottom: 4,
  },
  missingItem: {
    fontSize: 12,
    color: '#78350f',
  },
});
