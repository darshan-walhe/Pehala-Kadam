import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
import MiniChart from '../components/MiniChart';
import ProgressRing from '../components/ProgressRing';
import PinModal from '../components/PinModal';
import RewardCelebration from '../components/RewardCelebration';
import {
  createIdempotencyKey,
  formatINR,
  formatPercent,
  rupeesInputToPaise,
} from '../utils/format';
import { hapticError, hapticLight, hapticSuccess } from '../utils/haptics';

export default function InvestScreen() {
  const navigation = useNavigation();
  const {
    language,
    user,
    instruments,
    positions,
    lessons,
    aiMode,
    draftInvestment,
    setDraftInvestment,
    refreshAll,
    refreshPricesAndPositions,
    setScreenContext,
  } = useApp();

  const s = getStrings(language);
  const [refreshing, setRefreshing] = useState(false);

  // Buy sheet state
  const [buyTarget, setBuyTarget] = useState(null);
  const [amountStr, setAmountStr] = useState('');
  const [buyError, setBuyError] = useState('');
  const [showLessonPrompt, setShowLessonPrompt] = useState(false);
  const [pendingAfterPrompt, setPendingAfterPrompt] = useState(null);
  const [lessonPromptShownOnce, setLessonPromptShownOnce] = useState(false);

  // PIN modal
  const [pinVisible, setPinVisible] = useState(false);
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState('');
  const [pendingIdemKey, setPendingIdemKey] = useState('');

  // Unlock celebration
  const [unlockModal, setUnlockModal] = useState(null);
  const [withdrawingId, setWithdrawingId] = useState(null);

  const lockedPaise = user?.lockedRewardsPaise || 0;
  const lessonsDone = lessons.filter((l) => l.completed).length;
  const activePositions = positions.filter((p) => p.status === 'active');

  useFocusEffect(
    useCallback(() => {
      setScreenContext('Invest', {
        lockedRewardsPaise: lockedPaise,
        selectedInstrument: buyTarget?.id || null,
        activePositionsCount: activePositions.length,
      });
    }, [setScreenContext, lockedPaise, buyTarget?.id, activePositions.length])
  );

  // Handle Saathi prepare_investment pre-fill
  useEffect(() => {
    if (!draftInvestment || !instruments.length) return;
    const found =
      instruments.find((i) => i.id === draftInvestment.instrument) || instruments[0];
    setBuyTarget(found);
    setAmountStr(
      draftInvestment.amount
        ? String(draftInvestment.amount)
        : String(Math.max(1, Math.floor(lockedPaise / 100)))
    );
    setBuyError('');
    setDraftInvestment(null);
  }, [draftInvestment, instruments, lockedPaise, setDraftInvestment]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshPricesAndPositions();
    setRefreshing(false);
  };

  const openBuySheet = (inst) => {
    hapticLight();
    const defaultRupees = lockedPaise >= 100 ? (lockedPaise / 100).toFixed(0) : '10';
    if (lessonsDone < 3 && !lessonPromptShownOnce && activePositions.length === 0) {
      setPendingAfterPrompt(inst);
      setShowLessonPrompt(true);
      return;
    }
    setBuyTarget(inst);
    setAmountStr(defaultRupees);
    setBuyError('');
  };

  const continueToBuy = (inst) => {
    setShowLessonPrompt(false);
    setLessonPromptShownOnce(true);
    if (!inst) return;
    const defaultRupees = lockedPaise >= 100 ? (lockedPaise / 100).toFixed(0) : '10';
    setBuyTarget(inst);
    setAmountStr(defaultRupees);
    setBuyError('');
  };

  const startBuyPin = () => {
    setBuyError('');
    const paise = rupeesInputToPaise(amountStr);
    if (paise < 100) {
      setBuyError('Minimum simulated investment is ₹1.');
      return;
    }
    if (paise > lockedPaise) {
      setBuyError(
        `You only have ${formatINR(lockedPaise)} in Locked Rewards. Make a simulated payment first to earn 2% rewards.`
      );
      return;
    }
    setPendingIdemKey(createIdempotencyKey('buy'));
    setPinError('');
    setPinVisible(true);
  };

  const handleBuyPinSubmit = async (pin) => {
    if (!buyTarget) return;
    setPinLoading(true);
    setPinError('');
    const paise = rupeesInputToPaise(amountStr);
    try {
      await api.request('/investments/buy', {
        method: 'POST',
        body: {
          instrumentId: buyTarget.id,
          amountPaise: paise,
          pin,
          idempotencyKey: pendingIdemKey,
        },
      });
      hapticSuccess();
      setPinVisible(false);
      setBuyTarget(null);
      await refreshAll({ silent: true });
    } catch (err) {
      hapticError();
      setPinError(err.message || 'Could not complete simulated investment.');
    } finally {
      setPinLoading(false);
    }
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
          idempotencyKey: createIdempotencyKey(`wd-${pos.id}`),
        },
      });
      hapticSuccess();
      await refreshAll({ silent: true });
      setUnlockModal({
        amountText: formatINR(res.withdrawnAmountPaise),
        title: 'Unlocked to Wallet!',
        subtitle: `Moved ${formatINR(res.principalPaise)} principal + ${formatINR(
          res.profitPaise
        )} simulated profit to your wallet.`,
      });
    } catch (err) {
      hapticError();
      Alert.alert('Cannot Withdraw Yet', err.message);
    } finally {
      setWithdrawingId(null);
    }
  };

  const getInstName = (inst) => {
    if (language === 'hi') return inst.nameHi || inst.name;
    if (language === 'mr') return inst.nameMr || inst.name;
    return inst.name;
  };

  const getInstDesc = (inst) => {
    if (language === 'hi') return inst.descriptionHi || inst.description;
    if (language === 'mr') return inst.descriptionMr || inst.description;
    return inst.description;
  };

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
        {/* Disclaimer note */}
        <View style={styles.disclaimerBar}>
          <Ionicons name="information-circle-outline" size={16} color={COLORS.primary} />
          <Text style={styles.disclaimerText}>{s.notAdvice}</Text>
        </View>

        {/* Locked Rewards Banner */}
        <View style={[styles.vaultStrip, SHADOWS.card]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.vaultStripLabel}>{s.invest.availableVault}</Text>
            <Text style={styles.vaultStripAmt}>{formatINR(lockedPaise)}</Text>
            <Text style={styles.vaultStripSub}>{s.invest.startSmall}</Text>
          </View>
          {lockedPaise < 100 && (
            <TouchableOpacity
              style={styles.earnBtn}
              onPress={() => navigation.navigate('Tabs', { screen: 'Pay' })}
            >
              <Text style={styles.earnBtnText}>Pay to Earn</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 3 Short Lessons Banner */}
        {lessonsDone < 3 && (
          <TouchableOpacity
            style={styles.lessonsBanner}
            onPress={() => navigation.navigate('Lessons')}
          >
            <Ionicons name="book" size={20} color={COLORS.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.lessonsBannerTitle}>{s.invest.lessonsBanner}</Text>
              <Text style={styles.lessonsBannerSub}>
                {lessonsDone}/3 lessons completed · Encouraged before first step
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
          </TouchableOpacity>
        )}

        {/* Active Positions */}
        <Text style={styles.sectionTitle}>{s.invest.yourPositions}</Text>
        {activePositions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No active reward investments yet</Text>
            <Text style={styles.emptySub}>
              Pick an instrument below to invest your Locked Rewards and watch +0.5% unlock progress!
            </Text>
          </View>
        ) : (
          activePositions.map((pos) => (
            <View key={pos.id} style={[styles.posCard, SHADOWS.card]}>
              <View style={styles.posTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.posName}>{pos.instrumentName}</Text>
                  <Text style={styles.posMeta}>
                    Invested {formatINR(pos.principalPaise)} · Now {formatINR(pos.currentValuePaise)}
                  </Text>
                  <Text
                    style={[
                      styles.posProfit,
                      { color: pos.profitPaise >= 0 ? COLORS.success : COLORS.danger },
                    ]}
                  >
                    {formatINR(pos.profitPaise, { showSign: true })} (
                    {formatPercent(pos.profitPercent)})
                  </Text>
                </View>

                <ProgressRing
                  progress={pos.progressToUnlock}
                  eligible={pos.eligibleToWithdraw}
                  size={56}
                  label={pos.eligibleToWithdraw ? '✓' : `${Math.round(pos.progressToUnlock * 100)}%`}
                />
              </View>

              {pos.eligibleToWithdraw ? (
                <TouchableOpacity
                  style={styles.withdrawBtn}
                  onPress={() => handleWithdraw(pos)}
                  disabled={withdrawingId === pos.id}
                >
                  <Ionicons name="lock-open-outline" size={16} color={COLORS.white} />
                  <Text style={styles.withdrawBtnText}>
                    {withdrawingId === pos.id
                      ? 'Moving to Wallet...'
                      : `${s.invest.withdraw} (${formatINR(pos.currentValuePaise)})`}
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.lockedStatusPill}>
                  <Ionicons name="lock-closed-outline" size={14} color={COLORS.textMuted} />
                  <Text style={styles.lockedStatusText}>
                    {pos.statusLabel} (every ~10s live simulation)
                  </Text>
                </View>
              )}
            </View>
          ))
        )}

        {/* Instruments List */}
        <View style={styles.instHeader}>
          <Text style={styles.sectionTitle}>Simulated Instruments</Text>
          <Text style={styles.liveTag}>● Updates ~10s</Text>
        </View>

        {instruments.map((inst) => {
          const isUp = inst.sessionChangePercent >= 0;
          return (
            <TouchableOpacity
              key={inst.id}
              style={[styles.instCard, SHADOWS.card]}
              onPress={() => openBuySheet(inst)}
              activeOpacity={0.85}
            >
              <View style={styles.instMain}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <View style={styles.catRow}>
                    <Text style={styles.catBadge}>{inst.category}</Text>
                    <Text style={styles.riskText}>Risk: {inst.riskLevel}</Text>
                  </View>
                  <Text style={styles.instName}>{getInstName(inst)}</Text>
                  <Text style={styles.instDesc} numberOfLines={2}>
                    {getInstDesc(inst)}
                  </Text>
                </View>

                <View style={styles.chartCol}>
                  <MiniChart history={inst.history} positive={isUp} />
                  <Text style={styles.instPrice}>{formatINR(inst.currentPricePaise)}</Text>
                  <Text
                    style={[
                      styles.instDelta,
                      { color: isUp ? COLORS.success : COLORS.danger },
                    ]}
                  >
                    {formatPercent(inst.sessionChangePercent)}
                  </Text>
                </View>
              </View>

              <View style={styles.instFooter}>
                <Text style={styles.simNote}>Simulated price per {inst.unitLabel}</Text>
                <View style={styles.buyPill}>
                  <Text style={styles.buyPillText}>Invest Reward →</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        <View style={{ height: 96 }} />
      </ScrollView>

      {/* Pre-investment 3-lesson encouragement modal */}
      <Modal
        visible={showLessonPrompt}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLessonPrompt(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.promptCard}>
            <View style={styles.promptIcon}>
              <Ionicons name="school-outline" size={28} color={COLORS.primary} />
            </View>
            <Text style={styles.promptTitle}>Quick 3-Minute Primer First?</Text>
            <Text style={styles.promptSub}>
              Before your first simulated investment, check out 3 short lessons on SIP, Risk, and
              Why Start Small. Completing them is optional!
            </Text>

            <TouchableOpacity
              style={styles.promptPrimary}
              onPress={() => {
                setShowLessonPrompt(false);
                navigation.navigate('Lessons');
              }}
            >
              <Text style={styles.promptPrimaryText}>Read 3 Short Lessons</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.promptSecondary}
              onPress={() => continueToBuy(pendingAfterPrompt)}
            >
              <Text style={styles.promptSecondaryText}>Skip & Invest Anyway</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Buy Confirmation Sheet */}
      <Modal
        visible={Boolean(buyTarget)}
        transparent
        animationType="slide"
        onRequestClose={() => setBuyTarget(null)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.buySheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                Invest in {buyTarget ? getInstName(buyTarget) : ''}
              </Text>
              <TouchableOpacity onPress={() => setBuyTarget(null)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.sheetSub}>
              Simulated price: {buyTarget ? formatINR(buyTarget.currentPricePaise) : ''} · Uses Locked
              Rewards ({formatINR(lockedPaise)} available)
            </Text>

            <Text style={styles.inputLabel}>Amount from Locked Rewards (₹)</Text>
            <TextInput
              style={styles.buyInput}
              value={amountStr}
              onChangeText={setAmountStr}
              keyboardType="decimal-pad"
              placeholder="10"
            />

            {lockedPaise >= 100 && (
              <TouchableOpacity
                style={styles.useMaxBtn}
                onPress={() => setAmountStr((lockedPaise / 100).toFixed(2))}
              >
                <Text style={styles.useMaxText}>
                  Use all available ({formatINR(lockedPaise)})
                </Text>
              </TouchableOpacity>
            )}

            <View style={styles.ruleReminder}>
              <Ionicons name="lock-closed-outline" size={15} color={COLORS.primary} />
              <Text style={styles.ruleReminderText}>
                Withdrawal unlocks once simulated profit reaches +0.5%. Not investment advice.
              </Text>
            </View>

            {!!buyError && <Text style={styles.buyError}>{buyError}</Text>}

            <TouchableOpacity style={styles.confirmBuyBtn} onPress={startBuyPin}>
              <Text style={styles.confirmBuyText}>Confirm with PIN</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <PinModal
        visible={pinVisible}
        title="Confirm Simulated Investment"
        subtitle={`Investing ${formatINR(rupeesInputToPaise(amountStr))} from Locked Rewards into ${
          buyTarget?.name || ''
        }`}
        confirmLabel="Investing"
        loading={pinLoading}
        error={pinError}
        onCancel={() => setPinVisible(false)}
        onSubmit={handleBuyPinSubmit}
      />

      <RewardCelebration
        visible={Boolean(unlockModal)}
        type="unlock"
        amountText={unlockModal?.amountText}
        title={unlockModal?.title}
        subtitle={unlockModal?.subtitle}
        onClose={() => setUnlockModal(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.md },
  disclaimerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.secondaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
    marginBottom: 12,
  },
  disclaimerText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark, flex: 1 },
  vaultStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    marginBottom: 12,
  },
  vaultStripLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600' },
  vaultStripAmt: { color: COLORS.white, fontSize: 26, fontWeight: '800', marginVertical: 2 },
  vaultStripSub: { color: 'rgba(255,255,255,0.85)', fontSize: 11 },
  earnBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  earnBtnText: { color: COLORS.white, fontWeight: '800', fontSize: 12 },
  lessonsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    marginBottom: 16,
  },
  lessonsBannerTitle: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  lessonsBannerSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text, marginBottom: 10 },
  emptyCard: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 18,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  emptySub: { fontSize: 12, color: COLORS.textMuted, marginTop: 4, lineHeight: 18 },
  posCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  posTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  posName: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  posMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 3 },
  posProfit: { fontSize: 14, fontWeight: '800', marginTop: 4 },
  withdrawBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.success,
    paddingVertical: 12,
    borderRadius: RADII.md,
    marginTop: 12,
  },
  withdrawBtnText: { color: COLORS.white, fontWeight: '800', fontSize: 14 },
  lockedStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.background,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.md,
    marginTop: 10,
  },
  lockedStatusText: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600', flex: 1 },
  instHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  liveTag: { fontSize: 12, fontWeight: '700', color: COLORS.success },
  instCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  instMain: { flexDirection: 'row', alignItems: 'center' },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  catBadge: {
    backgroundColor: COLORS.secondaryLight,
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  riskText: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  instName: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  instDesc: { fontSize: 12, color: COLORS.textMuted, marginTop: 4, lineHeight: 17 },
  chartCol: { alignItems: 'flex-end' },
  instPrice: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  instDelta: { fontSize: 12, fontWeight: '700' },
  instFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  simNote: { fontSize: 11, color: COLORS.textMuted },
  buyPill: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  buyPillText: { color: COLORS.white, fontWeight: '700', fontSize: 12 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(29, 27, 46, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  promptCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  promptIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  promptTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text, textAlign: 'center' },
  promptSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 18,
  },
  promptPrimary: {
    width: '100%',
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADII.md,
    alignItems: 'center',
    marginBottom: 10,
  },
  promptPrimaryText: { color: COLORS.white, fontWeight: '700', fontSize: 15 },
  promptSecondary: {
    width: '100%',
    backgroundColor: COLORS.background,
    paddingVertical: 12,
    borderRadius: RADII.md,
    alignItems: 'center',
  },
  promptSecondaryText: { color: COLORS.primary, fontWeight: '700', fontSize: 14 },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(29, 27, 46, 0.5)',
    justifyContent: 'flex-end',
  },
  buySheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.lg,
    paddingBottom: 32,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  sheetTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  sheetSub: { fontSize: 13, color: COLORS.textMuted, marginBottom: 14 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted, marginBottom: 6 },
  buyInput: {
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.primary,
    borderWidth: 1.5,
    borderColor: COLORS.secondary,
  },
  useMaxBtn: { alignSelf: 'flex-start', marginTop: 8 },
  useMaxText: { color: COLORS.secondary, fontWeight: '700', fontSize: 13 },
  ruleReminder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.secondaryLight,
    padding: 10,
    borderRadius: RADII.md,
    marginTop: 14,
  },
  ruleReminderText: { flex: 1, fontSize: 12, color: COLORS.primaryDark, fontWeight: '600' },
  buyError: { color: COLORS.danger, fontSize: 13, fontWeight: '600', marginTop: 10 },
  confirmBuyBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: RADII.md,
    alignItems: 'center',
    marginTop: 16,
  },
  confirmBuyText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
});
