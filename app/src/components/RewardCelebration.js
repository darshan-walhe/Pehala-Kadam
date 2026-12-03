import React, { useEffect, useRef } from 'react';
import { Animated, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SPACING } from '../constants/theme';

const CONFETTI_COLORS = [COLORS.accent, COLORS.success, COLORS.secondary, '#FFD166', '#4CC9F0'];

export default function RewardCelebration({
  visible,
  type = 'reward', // 'reward' | 'unlock'
  amountText = '',
  title = '',
  subtitle = '',
  onClose,
  onPrimaryAction,
  primaryActionLabel = 'Continue',
}) {
  const scaleAnim = useRef(new Animated.Value(0.7)).current;
  const particleAnims = useRef(
    Array.from({ length: 12 }, () => ({
      y: new Animated.Value(0),
      x: new Animated.Value(0),
      opacity: new Animated.Value(1),
    }))
  ).current;

  useEffect(() => {
    if (!visible) return;
    scaleAnim.setValue(0.7);
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 6,
      tension: 80,
      useNativeDriver: true,
    }).start();

    particleAnims.forEach((p, idx) => {
      p.y.setValue(0);
      p.x.setValue(0);
      p.opacity.setValue(1);
      const angle = (idx / particleAnims.length) * Math.PI * 2;
      const dist = 70 + (idx % 3) * 25;
      Animated.parallel([
        Animated.timing(p.x, {
          toValue: Math.cos(angle) * dist,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(p.y, {
          toValue: Math.sin(angle) * dist,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(p.opacity, {
          toValue: 0,
          duration: 950,
          useNativeDriver: true,
        }),
      ]).start();
    });
  }, [visible, scaleAnim, particleAnims]);

  if (!visible) return null;

  const isUnlock = type === 'unlock';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
          <View style={styles.burstWrap}>
            {particleAnims.map((p, idx) => (
              <Animated.View
                key={idx}
                style={[
                  styles.particle,
                  {
                    backgroundColor: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
                    opacity: p.opacity,
                    transform: [{ translateX: p.x }, { translateY: p.y }],
                  },
                ]}
              />
            ))}
            <View style={[styles.iconCircle, isUnlock ? styles.unlockCircle : styles.rewardCircle]}>
              <Ionicons
                name={isUnlock ? 'lock-open' : 'sparkles'}
                size={34}
                color={COLORS.white}
              />
            </View>
          </View>

          <Text style={styles.title}>{title}</Text>
          {!!amountText && <Text style={styles.amount}>{amountText}</Text>}
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}

          <View style={styles.btnRow}>
            {onPrimaryAction && (
              <TouchableOpacity style={styles.primaryBtn} onPress={onPrimaryAction}>
                <Text style={styles.primaryText}>{primaryActionLabel}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.secondaryBtn} onPress={onClose}>
              <Text style={styles.secondaryText}>Done</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(29, 27, 46, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    alignItems: 'center',
  },
  burstWrap: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  particle: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardCircle: {
    backgroundColor: COLORS.accent,
  },
  unlockCircle: {
    backgroundColor: COLORS.success,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  amount: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.primary,
    marginVertical: 8,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  btnRow: {
    width: '100%',
    gap: 10,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADII.md,
    alignItems: 'center',
  },
  primaryText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 15,
  },
  secondaryBtn: {
    backgroundColor: COLORS.background,
    paddingVertical: 12,
    borderRadius: RADII.md,
    alignItems: 'center',
  },
  secondaryText: {
    color: COLORS.text,
    fontWeight: '600',
    fontSize: 14,
  },
});
