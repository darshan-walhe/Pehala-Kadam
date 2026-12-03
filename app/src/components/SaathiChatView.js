import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { COLORS, RADII, SPACING } from '../constants/theme';
import { getStrings } from '../constants/strings';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { hapticLight, hapticSuccess } from '../utils/haptics';

const QUICK_PROMPTS = {
  en: ['What is SIP?', 'Check my rewards', 'How do I unlock?', 'Pay 500 to Priya'],
  hi: ['SIP क्या है?', 'मेरा रिवॉर्ड दिखाओ', 'अनलॉक कैसे करें?', 'प्रिया को 500 भेजें'],
  mr: ['SIP म्हणजे काय?', 'माझे रिवॉर्ड्स दाखव', 'अनलॉक कसे करावे?', 'प्रियाला 500 पाठव'],
};

const SPEECH_LANG_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

export default function SaathiChatView({ compact = false }) {
  const {
    language,
    setLanguage,
    user,
    wallet,
    positions,
    metrics,
    currentScreen,
    screenData,
    aiMode,
    setAiMode,
    saathiMessages,
    setSaathiMessages,
    applySaathiActions,
    refreshAll,
  } = useApp();

  const s = getStrings(language);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [voiceSpeakEnabled, setVoiceSpeakEnabled] = useState(true);
  const [proactiveHint, setProactiveHint] = useState('');
  const [micPermissionMsg, setMicPermissionMsg] = useState('');
  const scrollRef = useRef(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  useEffect(() => {
    let active = true;
    api
      .request(`/assistant/hint?screen=${encodeURIComponent(currentScreen)}&language=${language}`)
      .then((res) => {
        if (active && res?.hint) setProactiveHint(res.hint);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentScreen, language, wallet?.lockedRewardsPaise, positions?.length]);

  const buildContextPayload = () => ({
    currentScreen,
    screenData,
    walletBalancePaise: user?.walletBalancePaise || 0,
    lockedRewardsPaise: user?.lockedRewardsPaise || 0,
    positionsCount: positions.length,
    progress: metrics,
  });

  const speakReply = (text, lang) => {
    if (!voiceSpeakEnabled || !text) return;
    try {
      Speech.stop();
      Speech.speak(text, {
        language: SPEECH_LANG_MAP[lang] || 'en-IN',
        rate: 0.96,
      });
    } catch {
      // Ignore if TTS unavailable
    }
  };

  const sendMessage = async (textToSend) => {
    const trimmed = String(textToSend || inputText).trim();
    if (!trimmed || sending) return;

    hapticLight();
    setInputText('');
    setMicPermissionMsg('');
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const nextHistory = [...saathiMessages, userMsg];
    setSaathiMessages(nextHistory);
    setSending(true);

    try {
      const res = await api.request('/assistant', {
        method: 'POST',
        body: {
          message: trimmed,
          language,
          history: saathiMessages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          context: buildContextPayload(),
        },
      });

      setAiMode(res.mode || 'offline');
      const botMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        mode: res.mode,
        actions: res.actions || [],
      };
      setSaathiMessages((prev) => [...prev, botMsg]);
      speakReply(res.reply, language);
      if (res.actions?.length) {
        hapticSuccess();
        applySaathiActions(res.actions);
      }
      refreshAll({ silent: true });
    } catch (err) {
      setAiMode('offline');
      setSaathiMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `I could not reach the server (${err.message}). Check your connection and try again.`,
          mode: 'offline',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleToggleRecording = async () => {
    if (sending) return;
    hapticLight();
    setMicPermissionMsg('');

    if (Platform.OS === 'web') {
      Alert.alert(
        'Voice on Expo Go',
        'Voice recording works on iOS and Android via Expo Go. On web, please type your question below.'
      );
      return;
    }

    if (recorderState.isRecording) {
      setSending(true);
      try {
        await recorder.stop();
        const uri = recorder.uri;
        if (!uri) throw new Error('No audio captured');
        const res = await api.uploadVoice({
          uri,
          mimeType: 'audio/m4a',
          language,
          context: buildContextPayload(),
          history: saathiMessages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        });
        setAiMode(res.mode || 'offline');
        const newMsgs = [];
        if (res.transcript) {
          newMsgs.push({
            id: `uv-${Date.now()}`,
            role: 'user',
            text: `🎤 ${res.transcript}`,
          });
        }
        newMsgs.push({
          id: `av-${Date.now() + 1}`,
          role: 'assistant',
          text: res.reply,
          mode: res.mode,
          actions: res.actions || [],
        });
        setSaathiMessages((prev) => [...prev, ...newMsgs]);
        speakReply(res.reply, language);
        if (res.actions?.length) {
          applySaathiActions(res.actions);
        }
        refreshAll({ silent: true });
      } catch (err) {
        setSaathiMessages((prev) => [
          ...prev,
          {
            id: `verr-${Date.now()}`,
            role: 'assistant',
            text: `Voice note could not be processed (${err.message}). Please type your question below.`,
            mode: 'offline',
          },
        ]);
      } finally {
        setSending(false);
      }
      return;
    }

    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setMicPermissionMsg(
          'Microphone permission denied. You can still type your question to Saathi anytime.'
        );
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      setMicPermissionMsg(`Could not start microphone (${err.message}). Please type below.`);
    }
  };

  const quickChips = QUICK_PROMPTS[language] || QUICK_PROMPTS.en;

  return (
    <View style={[styles.root, compact && styles.rootCompact]}>
      {/* Language + TTS bar */}
      <View style={styles.topBar}>
        <View style={styles.langRow}>
          {[
            { code: 'en', label: 'EN' },
            { code: 'hi', label: 'हिन्दी' },
            { code: 'mr', label: 'मराठी' },
          ].map((l) => (
            <TouchableOpacity
              key={l.code}
              style={[styles.langChip, language === l.code && styles.langChipActive]}
              onPress={() => setLanguage(l.code)}
            >
              <Text style={[styles.langText, language === l.code && styles.langTextActive]}>
                {l.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.topRight}>
          {aiMode === 'offline' && (
            <View style={styles.offlineChip}>
              <Text style={styles.offlineChipText}>{s.offlineAi}</Text>
            </View>
          )}
          <TouchableOpacity
            style={styles.ttsBtn}
            onPress={() => {
              const next = !voiceSpeakEnabled;
              setVoiceSpeakEnabled(next);
              if (!next) Speech.stop();
            }}
          >
            <Ionicons
              name={voiceSpeakEnabled ? 'volume-high' : 'volume-mute'}
              size={18}
              color={COLORS.primary}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Proactive state-aware hint */}
      {!!proactiveHint && (
        <View style={styles.hintCard}>
          <Ionicons name="sparkles" size={16} color={COLORS.primary} />
          <Text style={styles.hintText}>{proactiveHint}</Text>
        </View>
      )}

      {/* Messages */}
      <ScrollView
        ref={scrollRef}
        style={styles.messagesWrap}
        contentContainerStyle={styles.messagesContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {saathiMessages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <View
              key={msg.id}
              style={[styles.bubbleRow, isUser ? styles.bubbleRowRight : styles.bubbleRowLeft]}
            >
              <View style={[styles.bubble, isUser ? styles.userBubble : styles.botBubble]}>
                <Text style={[styles.bubbleText, isUser && styles.userBubbleText]}>
                  {msg.text}
                </Text>
                {!isUser && (
                  <View style={styles.bubbleFooter}>
                    <TouchableOpacity
                      style={styles.speakMini}
                      onPress={() => speakReply(msg.text, language)}
                    >
                      <Ionicons name="volume-medium-outline" size={14} color={COLORS.primary} />
                      <Text style={styles.speakMiniText}>{s.saathi.speak}</Text>
                    </TouchableOpacity>
                    {msg.mode === 'offline' && (
                      <Text style={styles.modeTag}>offline</Text>
                    )}
                  </View>
                )}
              </View>
            </View>
          );
        })}

        {sending && (
          <View style={styles.typingRow}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.typingText}>Saathi is thinking...</Text>
          </View>
        )}
      </ScrollView>

      {/* Quick prompt chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chipsContent}
      >
        {quickChips.map((chip) => (
          <TouchableOpacity
            key={chip}
            style={styles.promptChip}
            onPress={() => sendMessage(chip)}
          >
            <Text style={styles.promptChipText}>{chip}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {!!micPermissionMsg && (
        <Text style={styles.permWarning}>{micPermissionMsg}</Text>
      )}

      {/* Composer */}
      <View style={styles.composer}>
        <TouchableOpacity
          style={[styles.micBtn, recorderState.isRecording && styles.micBtnRecording]}
          onPress={handleToggleRecording}
        >
          <Ionicons
            name={recorderState.isRecording ? 'stop' : 'mic'}
            size={20}
            color={COLORS.white}
          />
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder={recorderState.isRecording ? s.saathi.listening : s.saathi.placeholder}
          placeholderTextColor={COLORS.textMuted}
          returnKeyType="send"
          onSubmitEditing={() => sendMessage(inputText)}
          editable={!recorderState.isRecording}
        />

        <TouchableOpacity
          style={[styles.sendBtn, (!inputText.trim() || sending) && styles.sendBtnDisabled]}
          onPress={() => sendMessage(inputText)}
          disabled={!inputText.trim() || sending}
        >
          <Ionicons name="send" size={18} color={COLORS.white} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  rootCompact: {
    maxHeight: 520,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  langRow: {
    flexDirection: 'row',
    gap: 6,
  },
  langChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  langChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  langText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
  },
  langTextActive: {
    color: COLORS.white,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offlineChip: {
    backgroundColor: COLORS.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  offlineChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.warning,
  },
  ttsBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: SPACING.md,
    marginTop: 10,
    padding: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.secondaryLight,
  },
  hintText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.primaryDark,
    fontWeight: '600',
    lineHeight: 17,
  },
  messagesWrap: {
    flex: 1,
  },
  messagesContent: {
    padding: SPACING.md,
    gap: 10,
  },
  bubbleRow: {
    flexDirection: 'row',
  },
  bubbleRowLeft: {
    justifyContent: 'flex-start',
  },
  bubbleRowRight: {
    justifyContent: 'flex-end',
  },
  bubble: {
    maxWidth: '84%',
    padding: 12,
    borderRadius: RADII.md,
  },
  botBubble: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderTopLeftRadius: 4,
  },
  userBubble: {
    backgroundColor: COLORS.primary,
    borderTopRightRadius: 4,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.text,
  },
  userBubbleText: {
    color: COLORS.white,
  },
  bubbleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 10,
  },
  speakMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  speakMiniText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  modeTag: {
    fontSize: 10,
    color: COLORS.warning,
    fontWeight: '700',
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  typingText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  chipsScroll: {
    maxHeight: 44,
    marginBottom: 6,
  },
  chipsContent: {
    paddingHorizontal: SPACING.md,
    gap: 8,
    alignItems: 'center',
  },
  promptChip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  promptChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
  },
  permWarning: {
    fontSize: 12,
    color: COLORS.warning,
    paddingHorizontal: SPACING.md,
    paddingBottom: 6,
    fontWeight: '600',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  micBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnRecording: {
    backgroundColor: COLORS.danger,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 90,
    backgroundColor: COLORS.background,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.text,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
});
