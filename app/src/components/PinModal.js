import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SPACING } from '../constants/theme';
import { hapticLight } from '../utils/haptics';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

export default function PinModal({
  visible,
  title = 'Enter 4-digit PIN',
  subtitle = '',
  confirmLabel = 'Confirm',
  loading = false,
  error = '',
  onCancel,
  onSubmit,
}) {
  const [pin, setPin] = useState('');

  useEffect(() => {
    if (visible) {
      setPin('');
    }
  }, [visible]);

  const handleKey = (key) => {
    if (loading) return;
    hapticLight();
    if (key === 'del') {
      setPin((prev) => prev.slice(0, -1));
      return;
    }
    if (!key) return;
    setPin((prev) => {
      if (prev.length >= 4) return prev;
      const next = prev + key;
      if (next.length === 4) {
        setTimeout(() => onSubmit(next), 120);
      }
      return next;
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.lockBadge}>
              <Ionicons name="lock-closed" size={18} color={COLORS.primary} />
            </View>
            <TouchableOpacity onPress={onCancel} style={styles.closeBtn} disabled={loading}>
              <Ionicons name="close" size={22} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={styles.title}>{title}</Text>
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}

          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map((idx) => (
              <View
                key={idx}
                style={[styles.dot, pin.length > idx && styles.dotFilled]}
              />
            ))}
          </View>

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.loadingText}>{confirmLabel}...</Text>
            </View>
          ) : (
            <View style={styles.keypad}>
              {KEYS.map((k, idx) => {
                if (!k) return <View key={`empty-${idx}`} style={styles.keyEmpty} />;
                return (
                  <TouchableOpacity
                    key={k}
                    style={styles.keyBtn}
                    onPress={() => handleKey(k)}
                    activeOpacity={0.7}
                  >
                    {k === 'del' ? (
                      <Ionicons name="backspace-outline" size={22} color={COLORS.text} />
                    ) : (
                      <Text style={styles.keyText}>{k}</Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <Text style={styles.hintText}>Demo PIN: 1234 · Simulated confirmation</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(29, 27, 46, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.lg,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  lockBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    marginVertical: 20,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.secondary,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  errorText: {
    color: COLORS.danger,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
  loadingWrap: {
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  keyEmpty: {
    width: '31%',
    height: 54,
  },
  keyBtn: {
    width: '31%',
    height: 54,
    borderRadius: RADII.md,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  hintText: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 14,
  },
});
