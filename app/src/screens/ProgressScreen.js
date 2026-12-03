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
import { useApp } from '../context/AppContext';
import PrototypeBanner from '../components/PrototypeBanner';
import { formatINR } from '../utils/format';

export default function ProgressScreen() {
  const navigation = useNavigation();
  const { language, metrics, user, aiMode, refreshAll, setScreenContext } = useApp();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setScreenContext('Progress', metrics || {});
    }, [setScreenContext, metrics])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshAll({ silent: true });
    setRefreshing(false);
  };

  const cards = [
    {
      icon: 'paper-plane-outline',
      label: 'Payments Made',
      value: String(metrics?.paymentsMade ?? 0),
      color: COLORS.primary,
    },
    {
      icon: 'sparkles-outline',
      label: 'Rewards Earned',
      value: formatINR(metrics?.rewardsEarnedPaise ?? user?.totalRewardsEarnedPaise ?? 0),
      color: COLORS.accent,
    },
    {
      icon: 'book-outline',
      label: 'Lessons Done',
      value: `${metrics?.lessonsDone ?? 0} / ${metrics?.totalLessons ?? 3}`,
      color: COLORS.secondary,
    },
    {
      icon: 'trending-up-outline',
      label: 'Invested Amount',
      value: formatINR(metrics?.investedAmountPaise ?? 0),
      color: COLORS.success,
    },
    {
      icon: 'flame-outline',
      label: 'Days Active',
      value: `${metrics?.daysActive ?? 1} (${metrics?.streakDays ?? 1}d streak)`,
      color: COLORS.accent,
    },
    {
      icon: 'chatbubble-ellipses-outline',
      label: 'Saathi Questions',
      value: String(metrics?.assistantQuestions ?? 0),
      color: COLORS.primary,
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <PrototypeBanner
        language={language}
        aiMode={aiMode}
        onPressProfile={() => navigation.navigate('Profile')}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.topHeader}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <View>
            <Text style={styles.title}>My Progress</Text>
            <Text style={styles.sub}>Real event-backed learning & savings metrics</Text>
          </View>
        </View>

        <View style={styles.grid}>
          {cards.map((c) => (
            <View key={c.label} style={[styles.metricCard, SHADOWS.card]}>
              <View style={[styles.iconBox, { backgroundColor: `${c.color}18` }]}>
                <Ionicons name={c.icon} size={22} color={c.color} />
              </View>
              <Text style={styles.metricValue}>{c.value}</Text>
              <Text style={styles.metricLabel}>{c.label}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={styles.activityBtn}
          onPress={() => navigation.navigate('Activity')}
        >
          <Text style={styles.activityBtnText}>View Full Activity Log →</Text>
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
  title: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  metricCard: {
    width: '48.2%',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  metricValue: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  metricLabel: { fontSize: 12, color: COLORS.textMuted, marginTop: 4, fontWeight: '600' },
  activityBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: RADII.md,
    alignItems: 'center',
    marginTop: 20,
  },
  activityBtnText: { color: COLORS.white, fontWeight: '800', fontSize: 15 },
});
