import React, { useCallback, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS, SPACING } from '../constants/theme';
import { getStrings } from '../constants/strings';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import PrototypeBanner from '../components/PrototypeBanner';
import ProgressRing from '../components/ProgressRing';
import RewardCelebration from '../components/RewardCelebration';
import {
  createIdempotencyKey,
  formatINR,
  formatPercent,
  formatShortTime,
} from '../utils/format';
import { hapticError, hapticLight, hapticSuccess } from '../utils/haptics';

export default function RewardsScreen() {
  const navigation = useNavigation();
  const { language, rewardsData, positions, aiMode, refreshAll, setScreenContext } = useApp();
  const s = getStrings(language);
  const [refreshing, setRefreshing] = useState(false);
  const [withdrawingId, setWithdrawingId] = useState(null);
  const [celebration, setCelebration] = useState(null);

  const lockedPaise = rewardsData?.lockedRewardsPaise || 0;
  const totalEarnedPaise = rewardsData?.totalRewardsEarnedPaise || 0;
  const capPaise = rewardsData?.perUserCapPaise || 50000;
  const capProgress = Math.min(1, totalEarnedPaise / capPaise);

  useFocusEffect(
    useCallback(() => {
      setScreenContext('Rewards', {
        lockedRewardsPaise: lockedPaise,
        withdrawablePositionsPaise: rewardsData?.withdrawablePositionsPaise || 0,
      });
    }, [setScreenContext, lockedPaise, rewardsData?.withdrawablePositionsPaise])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshAll({ silent: true });
    setRefreshing(false);
  };

  const handleWithdraw = async (pos) => {
    if (withdrawingId) return;
    hapticLight();
    setWithdrawingId(pos.id);
    try {
      const res = await api.request('/investments/withdraw', {
        method: 'POST',
        body: {
          positionId: pos.id,
          idempotencyKey: createIdempotencyKey(`rw-wd-${pos.id}`),
        },
      });
      hapticSuccess();
      await refreshAll({ silent: true });
      setCelebration({
        amountText: formatINR(res.withdrawnAmountPaise),
        title: 'Moved to Wallet!',
        subtitle: `Principal ${formatINR(res.principalPaise)} + profit ${formatINR(
          res.profitPaise
        )} unlocked after crossing +0.5% growth.`,
      });
    } catch (err) {
      hapticError();
      Alert.alert('Locked Reward', err.message);
    } finally {
      setWithdrawingId(null);
    }
  };

  const rewardHistory = rewardsData?.rewards || [];
  const activePositions = positions.filter((p) => p.status === 'active');

  return (
    <SafeAreaView style={styles.container}>
      <PrototypeBanner
        language={language}
        aiMode={aiMode}
        onPressProgress={() => navigation.navigate('Progress')}
        onPressProfile={() => navigation.navigate('Profile')}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.screenTitle}>{s.rewards.title}</Text>
        <Text style={styles.subtitle}>{s.rewards.subtitle}</Text>

        {/* Vault Hero */}
        <View style={[styles.heroCard, SHADOWS.card]}>
          <View style={styles.heroRow}>
            <View>
              <Text style={styles.heroLabel}>{s.rewards.lockedBalance}</Text>
              <Text style={styles.heroAmt}>{formatINR(lockedPaise)}</Text>
            </View>
            <TouchableOpacity
              style={styles.investBtn}
              onPress={() => navigation.navigate('Tabs', { screen: 'Invest' })}
            >
              <Text style={styles.investBtnText}>Invest Now</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>
                {formatINR(rewardsData?.lockedInvestedPaise || 0)}
              </Text>
              <Text style={styles.statKey}>{s.rewards.inInvestments}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: COLORS.success }]}>
                {formatINR(rewardsData?.withdrawablePositionsPaise || 0)}
              </Text>
              <Text style={styles.statKey}>{s.rewards.withdrawableNow}</Text>
            </View>
          </View>

          {/* Lifetime Cap Progress */}
          <View style={styles.capSection}>
            <View style={styles.capRow}>
              <Text style={styles.capLabel}>{s.rewards.totalEarned}</Text>
              <Text style={styles.capLabel}>
                {formatINR(totalEarnedPaise)} / {formatINR(capPaise)} cap
              </Text>
            </View>
            <View style={styles.capBarBg}>
              <View style={[styles.capBarFill, { width: `${Math.round(capProgress * 100)}%` }]} />
            </View>
          </View>
        </View>

        {/* Reward-backed positions */}
        <Text style={styles.sectionTitle}>Unlock Tracker (+0.5% Rule)</Text>
        {activePositions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="lock-closed-outline" size={26} color={COLORS.secondary} />
            <Text style={styles.emptyTitle}>No invested rewards yet</Text>
            <Text style={styles.emptySub}>
              {lockedPaise > 0
                ? 'Tap "Invest Now" above to put your locked rewards into simulated Gold, Silver, SIP, or ETF.'
                : 'Make a simulated payment first to earn 2% into your Locked Vault.'}
            </Text>
          </View>
        ) : (
          activePositions.map((pos) => (
            <View key={pos.id} style={[styles.posCard, SHADOWS.card]}>
              <View style={styles.posRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.posTitle}>{pos.instrumentName}</Text>
                  <Text style={styles.posSub}>
                    Invested {formatINR(pos.principalPaise)} · Value {formatINR(pos.currentValuePaise)}
                  </Text>
                  <Text
                    style={[
                      styles.posPct,
                      { color: pos.profitPaise >= 0 ? COLORS.success : COLORS.danger },
                    ]}
                  >
                    {formatPercent(pos.profitPercent)} ({pos.statusLabel})
                  </Text>
                </View>

                <ProgressRing
                  progress={pos.progressToUnlock}
                  eligible={pos.eligibleToWithdraw}
                  size={54}
                  label={pos.eligibleToWithdraw ? '✓' : `${Math.round(pos.progressToUnlock * 100)}%`}
                />
              </View>

              {pos.eligibleToWithdraw && (
                <TouchableOpacity
                  style={styles.withdrawBtn}
                  onPress={() => handleWithdraw(pos)}
                  disabled={withdrawingId === pos.id}
                >
                  <Ionicons name="lock-open-outline" size={16} color={COLORS.white} />
                  <Text style={styles.withdrawText}>
                    Withdraw to wallet ({formatINR(pos.currentValuePaise)})
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ))
        )}

        {/* Reward History */}
        <Text style={[styles.sectionTitle, { marginTop: 10 }]}>{s.rewards.history}</Text>
        {rewardHistory.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptySub}>Your 2% payment rewards will appear here.</Text>
          </View>
        ) : (
          <View style={[styles.historyCard, SHADOWS.card]}>
            {rewardHistory.map((rew, idx) => (
              <View
                key={rew.id}
                style={[
                  styles.rewRow,
                  idx < rewardHistory.length - 1 && styles.rewBorder,
                ]}
              >
                <View style={styles.rewIcon}>
                  <Ionicons name="sparkles" size={18} color={COLORS.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rewTitle}>2% Locked Payment Reward</Text>
                  <Text style={styles.rewTime}>{formatShortTime(rew.createdAt)}</Text>
                </View>
                <Text style={styles.rewAmt}>+{formatINR(rew.amountPaise)}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 96 }} />
      </ScrollView>

      <RewardCelebration
        visible={Boolean(celebration)}
        type="unlock"
        amountText={celebration?.amountText}
        title={celebration?.title}
        subtitle={celebration?.subtitle}
        onClose={() => setCelebration(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.md },
  screenTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textMuted, lineHeight: 19, marginTop: 4, marginBottom: 14 },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1.5,
    borderColor: COLORS.secondaryLight,
    marginBottom: 18,
  },
  heroRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  heroAmt: { fontSize: 30, fontWeight: '800', color: COLORS.primary, marginTop: 2 },
  investBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADII.pill,
  },
  investBtnText: { color: COLORS.white, fontWeight: '800', fontSize: 13 },
  statsGrid: { flexDirection: 'row', gap: 10, marginTop: 14 },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    padding: 10,
  },
  statVal: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  statKey: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  capSection: { marginTop: 14 },
  capRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  capLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  capBarBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.background,
    overflow: 'hidden',
  },
  capBarFill: { height: 8, backgroundColor: COLORS.secondary, borderRadius: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text, marginBottom: 10 },
  emptyCard: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: RADII.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginTop: 8 },
  emptySub: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 4 },
  posCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  posRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  posTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  posSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  posPct: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  withdrawBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.success,
    paddingVertical: 11,
    borderRadius: RADII.md,
    marginTop: 12,
  },
  withdrawText: { color: COLORS.white, fontWeight: '800', fontSize: 14 },
  historyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rewRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 10 },
  rewBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rewIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  rewTime: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  rewAmt: { fontSize: 15, fontWeight: '800', color: COLORS.success },
});
