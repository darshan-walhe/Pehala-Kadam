import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS, SPACING } from '../constants/theme';
import { useApp } from '../context/AppContext';
import SaathiChatView from './SaathiChatView';

export default function FloatingSaathi() {
  const { currentScreen, saathiOpen, setSaathiOpen, navigationRef } = useApp();

  // Hide FAB when already on the full Saathi chat tab
  const hideFab = currentScreen === 'Saathi';

  return (
    <>
      {!hideFab && (
        <TouchableOpacity
          style={[styles.fab, SHADOWS.card]}
          onPress={() => setSaathiOpen(true)}
          activeOpacity={0.85}
          accessibilityLabel="Ask Saathi AI Assistant"
        >
          <Ionicons name="sparkles" size={20} color={COLORS.white} />
          <Text style={styles.fabText}>Saathi</Text>
        </TouchableOpacity>
      )}

      <Modal
        visible={saathiOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSaathiOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <View style={styles.titleRow}>
                <View style={styles.avatar}>
                  <Ionicons name="sparkles" size={18} color={COLORS.white} />
                </View>
                <View>
                  <Text style={styles.sheetTitle}>Saathi AI</Text>
                  <Text style={styles.sheetSubtitle}>Aware of: {currentScreen} screen</Text>
                </View>
              </View>

              <View style={styles.headerActions}>
                <TouchableOpacity
                  style={styles.expandBtn}
                  onPress={() => {
                    setSaathiOpen(false);
                    navigationRef.current?.navigate('Tabs', { screen: 'Saathi' });
                  }}
                >
                  <Text style={styles.expandText}>Full view</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSaathiOpen(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={22} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.chatContainer}>
              <SaathiChatView compact />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: COLORS.accent,
    zIndex: 40,
  },
  fabText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 14,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(29, 27, 46, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '80%',
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  sheetSubtitle: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  expandBtn: {
    backgroundColor: COLORS.secondaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  expandText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatContainer: {
    flex: 1,
  },
});
