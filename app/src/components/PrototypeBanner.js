import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SPACING } from '../constants/theme';
import { getStrings } from '../constants/strings';

export default function PrototypeBanner({
  language = 'en',
  aiMode = 'unknown',
  onPressProfile,
  onPressProgress,
  showActions = true,
}) {
  const s = getStrings(language);

  return (
    <View style={styles.container}>
      <View style={styles.leftRow}>
        <View style={styles.protoPill}>
          <Ionicons name="flask-outline" size={13} color={COLORS.primary} />
          <Text style={styles.protoText} numberOfLines={1}>
            {s.prototypeLabel}
          </Text>
        </View>
        {aiMode === 'offline' && (
          <View style={styles.offlineBadge}>
            <Ionicons name="cloud-offline-outline" size={12} color={COLORS.warning} />
            <Text style={styles.offlineText}>{s.offlineAi}</Text>
          </View>
        )}
      </View>

      {showActions && (
        <View style={styles.rightRow}>
          {onPressProgress && (
            <TouchableOpacity
              onPress={onPressProgress}
              style={styles.iconBtn}
              accessibilityLabel="My Progress"
            >
              <Ionicons name="stats-chart-outline" size={18} color={COLORS.primary} />
            </TouchableOpacity>
          )}
          {onPressProfile && (
            <TouchableOpacity
              onPress={onPressProfile}
              style={styles.iconBtn}
              accessibilityLabel="Profile and Settings"
            >
              <Ionicons name="person-circle-outline" size={22} color={COLORS.primary} />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    flexWrap: 'wrap',
  },
  protoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.secondaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  protoText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  offlineText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.warning,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
