import React, { useCallback, useState } from 'react';
import {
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
import PrototypeBanner from '../components/PrototypeBanner';
import SkeletonCard from '../components/SkeletonCard';
import ProgressRing from '../components/ProgressRing';
import { formatINR, formatShortTime } from '../utils/format';

export default function HomeScreen() {
  const navigation = useNavigation();
  const {
    language,
    user,
    wallet,
    positions,
    lessons,
    events,
    metrics,
    loadingData,
    dataError,
    aiMode,
    refreshAll,
    setScreenContext,
  } = useApp();

  const s = getStrings(language);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setScreenContext('Home', {
        walletBalancePaise: user?.walletBalancePaise || 0,
        lockedRewardsPaise: user?.lockedRewardsPaise || 0,
      });
    }, [setScreenContext, user?.walletBalancePaise, user?.lockedRewardsPaise])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshAll({ silent: true });
    setRefreshing(false);
  };

  const lockedPaise = user?.lockedRewardsPaise || 0;
  const withdrawableReady = positions.filter((p) => p.eligibleToWithdraw);
  const activePositions = positions.filter((p) => p.status === 'active');
  const lessonsDone = lessons.filter((l) => l.completed).length;

  // Determine smart Next Best Step
  let nextStep = {
    title: 'Send your first simulated payment',
    subtitle: 'Pay a demo store and earn 2% straight into your Locked Rewards Vault.',
    cta: 'Go to Pay',
    onPress: () => navigation.navigate('Tabs', { screen: 'Pay' }),
  };
  if (withdrawableReady.length > 0) {
    nextStep = {
      title: 'Unlock & withdraw your reward!',
      subtitle: `${withdrawableReady.length} investment(s) crossed +0.5% growth. Move principal + profit to your wallet.`,
      cta: 'View Rewards',
      onPress: () => navigation.navigate('Tabs', { screen: 'Rewards' }),
    };
  } else if (lockedPaise > 0) {
    nextStep = {
      title: `Put ${formatINR(lockedPaise)} locked reward to work`,
      subtitle: 'Invest your locked reward in simulated Gold, Silver, SIP, or ETF to unlock it at +0.5% growth.',
      cta: 'Invest Now',
      onPress: () => navigation.navigate('Tabs', { screen: 'Invest' }),
    };
  } else if (lessonsDone < 3) {
    nextStep = {
      title: `Learn investing basics (${lessonsDone}/3 done)`,
      subtitle: '3 short 1-minute lessons build confidence before your first step.',
      cta: 'Open Lessons',
      onPress: () => navigation.navigate('Lessons'),
    };
  } else if (activePositions.length > 0) {
    nextStep = {
      title: 'Watch your investment grow +0.5%',
      subtitle: 'Simulated prices update every ~10 seconds. Check your unlock progress ring!',
      cta: 'Check Portfolio',
      onPress: () => navigation.navigate('Tabs', { screen: 'Invest' }),
    };
  }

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
        <View style={styles.greetingRow}>
          <View>
            <Text style={styles.hello}>Namaste, {user?.name || 'Asha'} 👋</Text>
            <Text style={styles.streakText}>
              🔥 {metrics?.streakDays || wallet?.streakDays || 1} day active streak
            </Text>
          </View>
          <TouchableOpacity
            style={styles.progressPill}
            onPress={() => navigation.navigate('Progress')}
          >
            <Ionicons name="trophy-outline" size={14} color={COLORS.primary} />
            <Text style={styles.progressPillText}>{s.home.myProgress}</Text>
          </TouchableOpacity>
        </View>

        {!!dataError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{dataError}</Text>
            <TouchableOpacity onPress={() => refreshAll()}>
              <Text style={styles.retryLink}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {loadingData && !wallet ? (
          <>
            <SkeletonCard height={140} />
            <SkeletonCard height={110} />
          </>
        ) : (
          <>
            {/* Wallet Card */}
            <View style={[styles.walletCard, SHADOWS.card]}>
              <Text style={styles.walletLabel}>{s.home.walletTitle}</Text>
              <Text style={styles.walletAmount}>
                {formatINR(user?.walletBalancePaise || 0)}
              </Text>

              <View style={styles.quickRow}>
                <TouchableOpacity
                  style={styles.quickBtn}
                  onPress={() => navigation.navigate('Tabs', { screen: 'Pay' })}
                >
                  <Ionicons name="paper-plane" size={18} color={COLORS.primary} />
                  <Text style={styles.quickText}>{s.home.payNow}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.quickBtn}
                  onPress={() => navigation.navigate('Tabs', { screen: 'Invest' })}
                >
                  <Ionicons name="trending-up" size={18} color={COLORS.primary} />
                  <Text style={styles.quickText}>{s.home.investRewards}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.quickBtn}
                  onPress={() => navigation.navigate('Lessons')}
                >
                  <Ionicons name="book-outline" size={18} color={COLORS.primary} />
                  <Text style={styles.quickText}>
                    {s.home.learn} ({lessonsDone}/3)
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Locked Rewards Vault Card */}
            <TouchableOpacity
              style={[styles.vaultCard, SHADOWS.card]}
              onPress={() => navigation.navigate('Tabs', { screen: 'Rewards' })}
              activeOpacity={0.9}
            >
              <View style={styles.vaultLeft}>
                <View style={styles.vaultTitleRow}>
                  <Ionicons name="lock-closed" size={16} color={COLORS.accent} />
                  <Text style={styles.vaultTitle}>{s.home.vaultTitle}</Text>
                </View>
                <Text style={styles.vaultAmount}>{formatINR(lockedPaise)}</Text>
                <Text style={styles.vaultHint}>{s.home.lockedHint}</Text>
              </View>

              <ProgressRing
                progress={
                  withdrawableReady.length > 0
                    ? 1
                    : activePositions[0]?.progressToUnlock || (lockedPaise > 0 ? 0.3 : 0)
                }
                eligible={withdrawableReady.length > 0}
                size={58}
                label={withdrawableReady.length > 0 ? 'Ready' : `${activePositions.length} inv`}
              />
            </TouchableOpacity>

            {/* Next Best Step Card */}
            <View style={[styles.nextCard, SHADOWS.card]}>
              <View style={styles.nextBadge}>
                <Ionicons name="compass-outline" size={14} color={COLORS.success} />
                <Text style={styles.nextBadgeText}>{s.home.nextBestStep}</Text>
              </View>
              <Text style={styles.nextTitle}>{nextStep.title}</Text>
              <Text style={styles.nextSub}>{nextStep.subtitle}</Text>
              <TouchableOpacity style={styles.nextCta} onPress={nextStep.onPress}>
                <Text style={styles.nextCtaText}>{nextStep.cta}</Text>
                <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
              </TouchableOpacity>
            </View>

            {/* Recent Activity */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{s.home.recentActivity}</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Activity')}>
                <Text style={styles.seeAll}>{s.home.seeAll}</Text>
              </TouchableOpacity>
            </View>

            {events.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>No activity yet. Make your first simulated payment!</Text>
              </View>
            ) : (
              <View style={[styles.activityCard, SHADOWS.card]}>
                {events.slice(0, 5).map((evt, idx) => (
                  <View
                    key={evt.id}
                    style={[
                      styles.activityRow,
                      idx < Math.min(events.length, 5) - 1 && styles.activityBorder,
                    ]}
                  >
                    <View style={styles.evtIcon}>
                      <Ionicons
                        name={
                          evt.type === 'payment'
                            ? 'arrow-up-circle-outline'
                            : evt.type === 'reward'
                              ? 'sparkles-outline'
                              : evt.type === 'investment'
                                ? 'trending-up-outline'
                                : evt.type === 'withdrawal'
                                  ? 'lock-open-outline'
                                  : 'checkmark-circle-outline'
                        }
                        size={20}
                        color={evt.type === 'withdrawal' ? COLORS.success : COLORS.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.evtTitle}>{evt.title}</Text>
                      <Text style={styles.evtTime}>{formatShortTime(evt.createdAt)}</Text>
                    </View>
                    {evt.amountPaise !== null && evt.amountPaise !== undefined && (
                      <Text
                        style={[
                          styles.evtAmount,
                          evt.type === 'reward' || evt.type === 'withdrawal'
                            ? { color: COLORS.success }
                            : null,
                        ]}
                      >
                        {evt.type === 'reward' || evt.type === 'withdrawal' ? '+' : ''}
                        {formatINR(evt.amountPaise)}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        <View style={{ height: 96 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    padding: SPACING.md,
  },
  greetingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  hello: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.text,
  },
  streakText: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
    fontWeight: '600',
  },
  progressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  progressPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  errorBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.dangerLight,
    padding: 12,
    borderRadius: RADII.md,
    marginBottom: 12,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    flex: 1,
  },
  retryLink: {
    color: COLORS.primary,
    fontWeight: '700',
    marginLeft: 10,
  },
  walletCard: {
    backgroundColor: COLORS.primary,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    marginBottom: 14,
  },
  walletLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    fontWeight: '600',
  },
  walletAmount: {
    color: COLORS.white,
    fontSize: 34,
    fontWeight: '800',
    marginVertical: 6,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.white,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: RADII.md,
  },
  quickText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  vaultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1.5,
    borderColor: COLORS.accentLight,
    marginBottom: 14,
  },
  vaultLeft: {
    flex: 1,
    paddingRight: 12,
  },
  vaultTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vaultTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  vaultAmount: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.primary,
    marginVertical: 4,
  },
  vaultHint: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  nextCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 18,
  },
  nextBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    marginBottom: 8,
  },
  nextBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.success,
  },
  nextTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  nextSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 19,
    marginTop: 4,
    marginBottom: 12,
  },
  nextCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.secondary,
    paddingVertical: 12,
    borderRadius: RADII.md,
  },
  nextCtaText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  seeAll: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: RADII.md,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  activityCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
  },
  activityBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  evtIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evtTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  evtTime: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  evtAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
});
