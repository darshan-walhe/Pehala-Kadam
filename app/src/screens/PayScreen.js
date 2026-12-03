import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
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
import PinModal from '../components/PinModal';
import RewardCelebration from '../components/RewardCelebration';
import {
  createIdempotencyKey,
  formatINR,
  formatShortTime,
  rupeesInputToPaise,
} from '../utils/format';
import { hapticError, hapticLight, hapticSuccess } from '../utils/haptics';

const QUICK_AMOUNTS = ['100', '250', '500', '1000'];

export default function PayScreen() {
  const navigation = useNavigation();
  const {
    language,
    user,
    payees,
    aiMode,
    draftPayment,
    setDraftPayment,
    toggleDemoFailure,
    refreshAll,
    setScreenContext,
  } = useApp();

  const s = getStrings(language);
  const [selectedPayeeId, setSelectedPayeeId] = useState(null);
  const [customHandle, setCustomHandle] = useState('');
  const [amountStr, setAmountStr] = useState('500');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const [pinVisible, setPinVisible] = useState(false);
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState('');
  const [pendingIdemKey, setPendingIdemKey] = useState('');

  const [receipt, setReceipt] = useState(null);
  const [celebration, setCelebration] = useState(null);

  // Pick first payee by default once loaded
  useEffect(() => {
    if (!selectedPayeeId && !customHandle && payees.length > 0) {
      setSelectedPayeeId(payees[0].id);
    }
  }, [payees, selectedPayeeId, customHandle]);

  // Apply Saathi pre-fill if triggered
  useEffect(() => {
    if (!draftPayment) return;
    const matched = payees.find(
      (p) =>
        p.upiId.toLowerCase() === String(draftPayment.payee).toLowerCase() ||
        p.name.toLowerCase().includes(String(draftPayment.payeeName || draftPayment.payee).toLowerCase())
    );
    if (matched) {
      setSelectedPayeeId(matched.id);
      setCustomHandle('');
    } else if (draftPayment.payee) {
      setSelectedPayeeId(null);
      setCustomHandle(draftPayment.payee);
    }
    if (draftPayment.amount) {
      setAmountStr(String(draftPayment.amount));
    }
    setReceipt(null);
    setDraftPayment(null);
  }, [draftPayment, payees, setDraftPayment]);

  useFocusEffect(
    useCallback(() => {
      const selected = payees.find((p) => p.id === selectedPayeeId);
      setScreenContext('Pay', {
        payee: selected?.name || customHandle || '',
        amountRupees: Number(amountStr) || 0,
      });
    }, [setScreenContext, payees, selectedPayeeId, customHandle, amountStr])
  );

  const amountPaise = rupeesInputToPaise(amountStr);
  const previewRewardPaise = Math.min(5000, Math.round((amountPaise * 200) / 10000));
  const selectedPayee = payees.find((p) => p.id === selectedPayeeId);

  const startPayment = () => {
    setFormError('');
    if (!selectedPayee && !customHandle.trim()) {
      setFormError('Choose a payee or enter a UPI ID / 10-digit mobile number.');
      return;
    }
    if (amountPaise < 100) {
      setFormError('Enter an amount of at least ₹1.');
      return;
    }
    if (amountPaise > (user?.walletBalancePaise || 0)) {
      setFormError(
        `Insufficient simulated wallet balance (${formatINR(user?.walletBalancePaise || 0)}).`
      );
      return;
    }
    setPendingIdemKey(createIdempotencyKey('pay'));
    setPinError('');
    setPinVisible(true);
  };

  const handlePinSubmit = async (pin) => {
    setPinLoading(true);
    setPinError('');
    try {
      const res = await api.request('/payments', {
        method: 'POST',
        body: {
          payeeId: selectedPayee?.id || undefined,
          payeeHandle: selectedPayee ? undefined : customHandle.trim(),
          payeeName: selectedPayee ? undefined : customHandle.trim(),
          amountPaise,
          pin,
          note: note.trim(),
          idempotencyKey: pendingIdemKey,
        },
      });
      setPinVisible(false);
      setReceipt(res);
      await refreshAll({ silent: true });

      if (res.success) {
        hapticSuccess();
        if (res.reward?.amountPaise > 0) {
          setCelebration({
            amountText: `+${formatINR(res.reward.amountPaise)}`,
            title: 'Locked Reward Earned!',
            subtitle:
              'Added to your Locked Rewards Vault. Invest it in Gold, Silver, or SIP and grow +0.5% to unlock to your wallet!',
          });
        }
      } else {
        hapticError();
      }
    } catch (err) {
      hapticError();
      setPinError(err.message || 'Payment failed');
    } finally {
      setPinLoading(false);
    }
  };

  if (receipt) {
    const ok = receipt.success;
    const p = receipt.payment;
    return (
      <SafeAreaView style={styles.container}>
        <PrototypeBanner
          language={language}
          aiMode={aiMode}
          onPressProgress={() => navigation.navigate('Progress')}
          onPressProfile={() => navigation.navigate('Profile')}
        />
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={[styles.receiptCard, SHADOWS.card]}>
            <View
              style={[
                styles.statusCircle,
                { backgroundColor: ok ? COLORS.successLight : COLORS.dangerLight },
              ]}
            >
              <Ionicons
                name={ok ? 'checkmark-circle' : 'alert-circle'}
                size={52}
                color={ok ? COLORS.success : COLORS.danger}
              />
            </View>

            <Text style={styles.receiptTitle}>
              {ok ? 'Simulated Payment Sent' : 'Simulated Payment Failed'}
            </Text>
            <Text style={styles.receiptAmount}>{formatINR(p.amountPaise)}</Text>
            <Text style={styles.receiptTo}>To: {p.payeeName} ({p.payeeHandle})</Text>

            {!ok && !!p.failureReason && (
              <View style={styles.failBox}>
                <Text style={styles.failText}>{p.failureReason}</Text>
              </View>
            )}

            {ok && receipt.reward?.amountPaise > 0 && (
              <View style={styles.rewardPill}>
                <Ionicons name="lock-closed" size={15} color={COLORS.primary} />
                <Text style={styles.rewardPillText}>
                  +{formatINR(receipt.reward.amountPaise)} locked in Rewards Vault
                </Text>
              </View>
            )}

            <View style={styles.metaList}>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Reference ID</Text>
                <Text style={styles.metaVal}>{p.referenceId}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Time</Text>
                <Text style={styles.metaVal}>{formatShortTime(p.createdAt)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Wallet Balance</Text>
                <Text style={styles.metaVal}>{formatINR(receipt.walletBalancePaise)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Locked Vault</Text>
                <Text style={styles.metaVal}>{formatINR(receipt.lockedRewardsPaise)}</Text>
              </View>
            </View>

            {!ok && (
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => {
                  setReceipt(null);
                  setPendingIdemKey(createIdempotencyKey('pay-retry'));
                  setPinError('');
                  setPinVisible(true);
                }}
              >
                <Text style={styles.retryBtnText}>Retry Payment</Text>
              </TouchableOpacity>
            )}

            {ok && (
              <TouchableOpacity
                style={styles.investCtaBtn}
                onPress={() => {
                  setReceipt(null);
                  navigation.navigate('Tabs', { screen: 'Invest' });
                }}
              >
                <Text style={styles.investCtaText}>Invest Locked Reward</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.newPayBtn} onPress={() => setReceipt(null)}>
              <Text style={styles.newPayText}>Make Another Payment</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        <RewardCelebration
          visible={Boolean(celebration)}
          type="reward"
          amountText={celebration?.amountText}
          title={celebration?.title}
          subtitle={celebration?.subtitle}
          primaryActionLabel="Invest Locked Reward"
          onPrimaryAction={() => {
            setCelebration(null);
            setReceipt(null);
            navigation.navigate('Tabs', { screen: 'Invest' });
          }}
          onClose={() => setCelebration(null)}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <PrototypeBanner
        language={language}
        aiMode={aiMode}
        onPressProgress={() => navigation.navigate('Progress')}
        onPressProfile={() => navigation.navigate('Profile')}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <Text style={styles.screenTitle}>{s.pay.title}</Text>
          <Text style={styles.balanceChip}>
            Bal: {formatINR(user?.walletBalancePaise || 0)}
          </Text>
        </View>

        <Text style={styles.label}>{s.pay.choosePayee}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.payeeRow}
        >
          {payees.map((p) => {
            const active = selectedPayeeId === p.id && !customHandle;
            return (
              <TouchableOpacity
                key={p.id}
                style={[styles.payeeCard, active && styles.payeeCardActive]}
                onPress={() => {
                  hapticLight();
                  setSelectedPayeeId(p.id);
                  setCustomHandle('');
                }}
              >
                <View style={[styles.payeeAvatar, active && styles.payeeAvatarActive]}>
                  <Text style={[styles.payeeInitial, active && { color: COLORS.white }]}>
                    {p.name.charAt(0)}
                  </Text>
                </View>
                <Text style={styles.payeeName} numberOfLines={1}>
                  {p.name}
                </Text>
                <Text style={styles.payeeCat} numberOfLines={1}>
                  {p.category}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.label}>{s.pay.orEnter}</Text>
        <TextInput
          style={styles.input}
          value={customHandle}
          onChangeText={(txt) => {
            setCustomHandle(txt);
            if (txt.trim()) setSelectedPayeeId(null);
          }}
          placeholder="e.g. anita@okicici or 9811223344"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
        />

        <Text style={styles.label}>{s.pay.amount}</Text>
        <TextInput
          style={styles.amountInput}
          value={amountStr}
          onChangeText={setAmountStr}
          keyboardType="decimal-pad"
          placeholder="500"
          placeholderTextColor={COLORS.textMuted}
        />

        <View style={styles.presetRow}>
          {QUICK_AMOUNTS.map((amt) => (
            <TouchableOpacity
              key={amt}
              style={[styles.presetBtn, amountStr === amt && styles.presetBtnActive]}
              onPress={() => {
                hapticLight();
                setAmountStr(amt);
              }}
            >
              <Text style={[styles.presetText, amountStr === amt && styles.presetTextActive]}>
                ₹{amt}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>{s.pay.note}</Text>
        <TextInput
          style={styles.input}
          value={note}
          onChangeText={setNote}
          placeholder="e.g. Monthly groceries"
          placeholderTextColor={COLORS.textMuted}
        />

        <View style={styles.rewardPreviewBox}>
          <Ionicons name="lock-closed" size={16} color={COLORS.primary} />
          <Text style={styles.rewardPreviewText}>
            {s.pay.rewardPreview} ({formatINR(previewRewardPaise)})
          </Text>
        </View>

        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleTitle}>{s.pay.demoFailureToggle}</Text>
            <Text style={styles.toggleSub}>Simulates occasional bank timeouts with retry</Text>
          </View>
          <Switch
            value={Boolean(user?.demoFailureMode)}
            onValueChange={(v) => toggleDemoFailure(v)}
            trackColor={{ true: COLORS.accent, false: COLORS.border }}
            thumbColor={user?.demoFailureMode ? COLORS.primary : COLORS.white}
          />
        </View>

        {!!formError && <Text style={styles.errorText}>{formError}</Text>}

        <TouchableOpacity style={styles.payBtn} onPress={startPayment}>
          <Text style={styles.payBtnText}>{s.pay.payBtn}</Text>
        </TouchableOpacity>

        <View style={{ height: 96 }} />
      </ScrollView>

      <PinModal
        visible={pinVisible}
        title="Confirm Simulated Payment"
        subtitle={`Paying ${formatINR(amountPaise)} to ${
          selectedPayee?.name || customHandle || 'Payee'
        }`}
        confirmLabel="Sending"
        loading={pinLoading}
        error={pinError}
        onCancel={() => setPinVisible(false)}
        onSubmit={handlePinSubmit}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.md },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  screenTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  balanceChip: {
    backgroundColor: COLORS.secondaryLight,
    color: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    fontSize: 12,
    fontWeight: '700',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginTop: 12,
    marginBottom: 6,
  },
  payeeRow: { gap: 10, paddingVertical: 4 },
  payeeCard: {
    width: 112,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  payeeCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.secondaryLight,
  },
  payeeAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  payeeAvatarActive: { backgroundColor: COLORS.primary },
  payeeInitial: { fontSize: 16, fontWeight: '800', color: COLORS.primary },
  payeeName: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  payeeCat: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  amountInput: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.primary,
    borderWidth: 1.5,
    borderColor: COLORS.secondary,
  },
  presetRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  presetBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  presetBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  presetText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  presetTextActive: { color: COLORS.white },
  rewardPreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.secondaryLight,
    padding: 12,
    borderRadius: RADII.md,
    marginTop: 14,
  },
  rewardPreviewText: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark, flex: 1 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 12,
  },
  toggleTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  toggleSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  errorText: { color: COLORS.danger, fontWeight: '600', fontSize: 13, marginTop: 10 },
  payBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: RADII.md,
    alignItems: 'center',
    marginTop: 16,
  },
  payBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
  receiptCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statusCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  receiptTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  receiptAmount: { fontSize: 34, fontWeight: '800', color: COLORS.primary, marginVertical: 6 },
  receiptTo: { fontSize: 14, color: COLORS.textMuted, marginBottom: 12 },
  failBox: {
    backgroundColor: COLORS.dangerLight,
    padding: 10,
    borderRadius: RADII.md,
    width: '100%',
    marginBottom: 12,
  },
  failText: { color: COLORS.danger, fontSize: 13, textAlign: 'center', fontWeight: '600' },
  rewardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    marginBottom: 14,
  },
  rewardPillText: { fontSize: 13, fontWeight: '800', color: COLORS.primary },
  metaList: {
    width: '100%',
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  metaKey: { fontSize: 13, color: COLORS.textMuted },
  metaVal: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  retryBtn: {
    width: '100%',
    backgroundColor: COLORS.accent,
    paddingVertical: 14,
    borderRadius: RADII.md,
    alignItems: 'center',
    marginBottom: 10,
  },
  retryBtnText: { color: COLORS.white, fontWeight: '800', fontSize: 15 },
  investCtaBtn: {
    width: '100%',
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADII.md,
    alignItems: 'center',
    marginBottom: 10,
  },
  investCtaText: { color: COLORS.white, fontWeight: '800', fontSize: 15 },
  newPayBtn: {
    width: '100%',
    backgroundColor: COLORS.background,
    paddingVertical: 12,
    borderRadius: RADII.md,
    alignItems: 'center',
  },
  newPayText: { color: COLORS.primary, fontWeight: '700', fontSize: 14 },
});
