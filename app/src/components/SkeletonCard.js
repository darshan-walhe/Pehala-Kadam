import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { COLORS, RADII, SPACING } from '../constants/theme';

export default function SkeletonCard({ height = 100, style }) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View style={[styles.card, { height, opacity }, style]}>
      <View style={styles.lineLg} />
      <View style={styles.lineSm} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  lineLg: {
    width: '62%',
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.secondaryLight,
  },
  lineSm: {
    width: '40%',
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.background,
  },
});
