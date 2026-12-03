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
import { formatINR, formatShortTime } from '../utils/format';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'payment', label: 'Payments' },
  { key: 'reward', label: 'Rewards' },
  { key: 'investment', label: 'Investments' },
  { key: 'withdrawal', label: 'Withdrawals' },
  { key: 'lesson', label: 'Lessons' },
];

export default function ActivityScreen() {
  const navigation = useNavigation();
  const { language, events, user, aiMode, refreshAll, setScreenContext } = useApp();
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setScreenContext('Activity', { filter });
    }, [setScreenContext, filter])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshAll({ silent: true });
    setRefreshing(false);
  };

  const filtered =
    filter === 'all' ? events : events.filter((e) => e.type === filter);

  return (
    <SafeAreaView style={styles.container}>
      <PrototypeBanner
        language={language}
        aiMode={aiMode}
        onPressProgress={() => navigation.navigate('Progress')}
        onPressProfile={() => navigation.navigate('Profile')}
      />

      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={COLORS.primary} />
        </TouchableOpacity>
        <View>
          <Text style={styles.title}>Activity Log</Text>
          <Text style={styles.sub}>
            Total rewards earned: {formatINR(user?.totalRewardsEarnedPaise || 0)}
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chipsRow}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No events for this filter yet.</Text>
          </View>
        ) : (
          <View style={[styles.card, SHADOWS.card]}>
            {filtered.map((evt, idx) => (
              <View
                key={evt.id}
                style={[styles.row, idx < filtered.length - 1 && styles.rowBorder]}
              >
                <View style={styles.iconCircle}>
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
                              : evt.type === 'lesson'
                                ? 'book-outline'
                                : 'ellipse-outline'
                    }
                    size={19}
                    color={evt.type === 'withdrawal' ? COLORS.success : COLORS.primary}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{evt.title}</Text>
                  {!!evt.description && (
                    <Text style={styles.rowDesc}>{evt.description}</Text>
                  )}
                  <Text style={styles.rowTime}>{formatShortTime(evt.createdAt)}</Text>
                </View>

                {evt.amountPaise !== null && evt.amountPaise !== undefined && (
                  <Text
                    style={[
                      styles.rowAmt,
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
        <View style={{ height: 96 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
  },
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
  sub: { fontSize: 12, color: COLORS.textMuted },
  chipsScroll: { maxHeight: 54 },
  chipsRow: { paddingHorizontal: SPACING.md, paddingVertical: 10, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  chipTextActive: { color: COLORS.white },
  scroll: { padding: SPACING.md },
  emptyCard: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: RADII.md,
    alignItems: 'center',
  },
  emptyText: { color: COLORS.textMuted, fontSize: 14 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 10 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  rowDesc: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  rowTime: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  rowAmt: { fontSize: 14, fontWeight: '800', color: COLORS.text },
});
