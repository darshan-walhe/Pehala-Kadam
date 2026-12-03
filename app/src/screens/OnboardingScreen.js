import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS, SPACING } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { hapticLight, hapticSuccess } from '../utils/haptics';

const SLIDES = [
  {
    icon: 'wallet-outline',
    color: COLORS.primary,
    title: 'Practice Everyday Payments',
    subtitle: 'Send simulated UPI payments to trusted payees and earn 2% rewards into your Locked Vault.',
    note: '100% simulated money for safe, stress-free learning.',
  },
  {
    icon: 'trending-up-outline',
    color: COLORS.secondary,
    title: 'Invest Rewards & Learn First',
    subtitle: 'Take 3 quick 1-minute lessons, then put your locked rewards into simulated Digital Gold, Silver, SIP, or ETF.',
    note: 'Start small from ₹1+ with zero real-money risk.',
  },
  {
    icon: 'lock-open-outline',
    color: COLORS.success,
    title: 'Unlock at +0.5% Growth',
    subtitle: 'Rewards cannot be withdrawn directly. Once your investment grows +0.5%, unlock principal + profit to your wallet!',
    note: 'Saathi AI guides you in English, Hindi, or Marathi.',
  },
];

const LANGUAGES = [
  { code: 'en', title: 'English', sub: 'Simple everyday English' },
  { code: 'hi', title: 'हिन्दी (Hindi)', sub: 'सरल बोलचाल की हिंदी' },
  { code: 'mr', title: 'मराठी (Marathi)', sub: 'सोपी मराठी भाषा' },
];

export default function OnboardingScreen() {
  const { completeOnboarding, language } = useApp();
  const [step, setStep] = useState(0); // 0, 1, 2 = slides; 3 = language choice
  const [selectedLang, setSelectedLang] = useState(language || 'en');

  const handleNext = () => {
    hapticLight();
    if (step < SLIDES.length) {
      setStep(step + 1);
    }
  };

  const handleFinish = async () => {
    hapticSuccess();
    await completeOnboarding(selectedLang);
  };

  if (step === SLIDES.length) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.inner}>
          <View style={styles.protoTag}>
            <Text style={styles.protoTagText}>Prototype - simulated money</Text>
          </View>

          <Text style={styles.langHeading}>Choose your language</Text>
          <Text style={styles.langSub}>
            Saathi AI and key labels will adapt. You can switch anytime.
          </Text>

          <View style={styles.langList}>
            {LANGUAGES.map((l) => {
              const active = selectedLang === l.code;
              return (
                <TouchableOpacity
                  key={l.code}
                  style={[styles.langCard, SHADOWS.card, active && styles.langCardActive]}
                  onPress={() => {
                    hapticLight();
                    setSelectedLang(l.code);
                  }}
                >
                  <View>
                    <Text style={[styles.langTitle, active && styles.langTitleActive]}>
                      {l.title}
                    </Text>
                    <Text style={styles.langDesc}>{l.sub}</Text>
                  </View>
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'ellipse-outline'}
                    size={24}
                    color={active ? COLORS.primary : COLORS.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleFinish}>
            <Text style={styles.primaryBtnText}>Start Pehla Kadam</Text>
            <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const slide = SLIDES[step];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.inner}>
        <View style={styles.topRow}>
          <View style={styles.protoTag}>
            <Text style={styles.protoTagText}>Prototype - simulated money</Text>
          </View>
          <TouchableOpacity onPress={() => setStep(SLIDES.length)}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.slideBody}>
          <View style={[styles.iconBadge, { backgroundColor: slide.color }]}>
            <Ionicons name={slide.icon} size={46} color={COLORS.white} />
          </View>
          <Text style={styles.slideTitle}>{slide.title}</Text>
          <Text style={styles.slideSub}>{slide.subtitle}</Text>
          <View style={styles.noteBox}>
            <Ionicons name="shield-checkmark-outline" size={16} color={COLORS.primary} />
            <Text style={styles.noteText}>{slide.note}</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <View style={styles.dots}>
            {SLIDES.map((_, i) => (
              <View key={i} style={[styles.dot, i === step && styles.dotActive]} />
            ))}
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleNext}>
            <Text style={styles.primaryBtnText}>
              {step === SLIDES.length - 1 ? 'Choose Language' : 'Next'}
            </Text>
            <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  inner: {
    flex: 1,
    padding: SPACING.lg,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  protoTag: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.secondaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  protoTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
  slideBody: {
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
  },
  iconBadge: {
    width: 96,
    height: 96,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  slideTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 12,
  },
  slideSub: {
    fontSize: 16,
    lineHeight: 24,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 20,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  noteText: {
    fontSize: 13,
    color: COLORS.primaryDark,
    fontWeight: '600',
    flexShrink: 1,
  },
  footer: {
    gap: 18,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.border,
  },
  dotActive: {
    width: 24,
    backgroundColor: COLORS.primary,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: RADII.md,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
  },
  langHeading: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 12,
  },
  langSub: {
    fontSize: 15,
    color: COLORS.textMuted,
    marginTop: 6,
  },
  langList: {
    gap: 12,
    marginVertical: 20,
  },
  langCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  langCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.secondaryLight,
  },
  langTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  langTitleActive: {
    color: COLORS.primary,
  },
  langDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
});
