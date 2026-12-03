import React, { useCallback, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS, SPACING } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { API_BASE_URL } from '../services/api';
import PrototypeBanner from '../components/PrototypeBanner';
import { formatINR } from '../utils/format';
import { hapticLight, hapticSuccess } from '../utils/haptics';

const LANG_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
];

export default function ProfileScreen() {
  const navigation = useNavigation();
  const {
    language,
    setLanguage,
    user,
    aiMode,
    toggleDemoFailure,
    resetDemo,
    logout,
    setScreenContext,
  } = useApp();
  const [resetting, setResetting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setScreenContext('Profile', {});
    }, [setScreenContext])
  );

  const handleResetDemo = async () => {
    hapticLight();
    setResetting(true);
    try {
      await resetDemo();
      hapticSuccess();
      Alert.alert('Demo Reset', 'Wallet restored to ₹5,000.00 and demo state reset!');
    } catch (err) {
      Alert.alert('Reset Failed', err.message);
    } finally {
      setResetting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <PrototypeBanner
        language={language}
        aiMode={aiMode}
        onPressProgress={() => navigation.navigate('Progress')}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.topHeader}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <Text style={styles.title}>Profile & Settings</Text>
        </View>

        {/* User Card */}
        <View style={[styles.userCard, SHADOWS.card]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(user?.name || 'A').charAt(0)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user?.name || 'Asha Sharma'}</Text>
            <Text style={styles.userPhone}>+91 {user?.phone || '9876543210'}</Text>
            <Text style={styles.userBal}>
              Wallet: {formatINR(user?.walletBalancePaise || 0)} · Vault:{' '}
              {formatINR(user?.lockedRewardsPaise || 0)}
            </Text>
          </View>
        </View>

        {/* Shortcuts */}
        <View style={[styles.card, SHADOWS.card]}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Progress')}
          >
            <Ionicons name="stats-chart-outline" size={20} color={COLORS.primary} />
            <Text style={styles.menuText}>My Progress</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Activity')}
          >
            <Ionicons name="list-outline" size={20} color={COLORS.primary} />
            <Text style={styles.menuText}>Full Activity Log</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Lessons')}
          >
            <Ionicons name="book-outline" size={20} color={COLORS.primary} />
            <Text style={styles.menuText}>3 Short Investing Lessons</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Language Picker */}
        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.cardTitle}>App & Saathi Language</Text>
          <View style={styles.langRow}>
            {LANG_OPTIONS.map((l) => {
              const active = language === l.code;
              return (
                <TouchableOpacity
                  key={l.code}
                  style={[styles.langBtn, active && styles.langBtnActive]}
                  onPress={() => {
                    hapticLight();
                    setLanguage(l.code);
                  }}
                >
                  <Text style={[styles.langBtnText, active && styles.langBtnTextActive]}>
                    {l.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Demo Controls */}
        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.cardTitle}>Simulation & Demo Controls</Text>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>Demo Failure Mode (~5%)</Text>
              <Text style={styles.switchSub}>Simulates random payment failures with retry</Text>
            </View>
            <Switch
              value={Boolean(user?.demoFailureMode)}
              onValueChange={(v) => toggleDemoFailure(v)}
              trackColor={{ true: COLORS.accent, false: COLORS.border }}
              thumbColor={user?.demoFailureMode ? COLORS.primary : COLORS.white}
            />
          </View>

          <TouchableOpacity
            style={styles.resetBtn}
            onPress={handleResetDemo}
            disabled={resetting}
          >
            <Ionicons name="refresh-outline" size={18} color={COLORS.primary} />
            <Text style={styles.resetText}>
              {resetting ? 'Resetting Demo Data...' : 'Reset Demo Data'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.apiText}>Connected Backend: {API_BASE_URL}</Text>

        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <View style={{ height: 96 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.md },
  topHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: { fontSize: 21, fontWeight: '800', color: COLORS.text },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.white, fontSize: 22, fontWeight: '800' },
  userName: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  userPhone: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  userBal: { fontSize: 12, color: COLORS.primary, fontWeight: '700', marginTop: 4 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginBottom: 10 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  menuText: { flex: 1, fontSize: 15, fontWeight: '600', color: COLORS.text },
  divider: { height: 1, backgroundColor: COLORS.border },
  langRow: { flexDirection: 'row', gap: 8 },
  langBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  langBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  langBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  langBtnTextActive: { color: COLORS.white },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  switchLabel: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  switchSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.secondaryLight,
    paddingVertical: 12,
    borderRadius: RADII.md,
  },
  resetText: { color: COLORS.primary, fontWeight: '800', fontSize: 14 },
  apiText: { textAlign: 'center', fontSize: 11, color: COLORS.textMuted, marginVertical: 8 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerLight,
    paddingVertical: 14,
    borderRadius: RADII.md,
    marginTop: 6,
  },
  logoutText: { color: COLORS.danger, fontWeight: '800', fontSize: 15 },
});
