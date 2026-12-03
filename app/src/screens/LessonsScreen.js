import React, { useCallback, useState } from 'react';
import {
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
import { api } from '../services/api';
import PrototypeBanner from '../components/PrototypeBanner';
import { hapticLight, hapticSuccess } from '../utils/haptics';

export default function LessonsScreen() {
  const navigation = useNavigation();
  const { language, lessons, aiMode, refreshAll, setScreenContext } = useApp();
  const [completingId, setCompletingId] = useState(null);

  useFocusEffect(
    useCallback(() => {
      setScreenContext('Lessons', {
        completedCount: lessons.filter((l) => l.completed).length,
      });
    }, [setScreenContext, lessons])
  );

  const handleComplete = async (lessonId) => {
    if (completingId) return;
    hapticLight();
    setCompletingId(lessonId);
    try {
      await api.request(`/lessons/${lessonId}/complete`, { method: 'POST' });
      hapticSuccess();
      await refreshAll({ silent: true });
    } finally {
      setCompletingId(null);
    }
  };

  const pickText = (lesson, field) => {
    if (language === 'hi') return lesson[`${field}Hi`] || lesson[field];
    if (language === 'mr') return lesson[`${field}Mr`] || lesson[field];
    return lesson[field];
  };

  const doneCount = lessons.filter((l) => l.completed).length;

  return (
    <SafeAreaView style={styles.container}>
      <PrototypeBanner
        language={language}
        aiMode={aiMode}
        onPressProgress={() => navigation.navigate('Progress')}
        onPressProfile={() => navigation.navigate('Profile')}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.topHeader}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>First-Step Lessons</Text>
            <Text style={styles.sub}>{doneCount} of 3 completed · Optional before investing</Text>
          </View>
        </View>

        {lessons.map((lesson) => (
          <View key={lesson.id} style={[styles.card, SHADOWS.card]}>
            <View style={styles.cardHeader}>
              <View style={styles.orderBadge}>
                <Text style={styles.orderText}>Lesson {lesson.order}</Text>
              </View>
              <Text style={styles.durationText}>{lesson.durationSec}s read</Text>
            </View>

            <Text style={styles.lessonTitle}>{pickText(lesson, 'title')}</Text>
            <Text style={styles.lessonSummary}>{pickText(lesson, 'summary')}</Text>
            <Text style={styles.lessonBody}>{pickText(lesson, 'body')}</Text>

            <View style={styles.takeawayBox}>
              <Ionicons name="bulb-outline" size={16} color={COLORS.primary} />
              <Text style={styles.takeawayText}>{lesson.keyTakeaway}</Text>
            </View>

            <TouchableOpacity
              style={[styles.completeBtn, lesson.completed && styles.completeBtnDone]}
              onPress={() => handleComplete(lesson.id)}
              disabled={lesson.completed || completingId === lesson.id}
            >
              <Ionicons
                name={lesson.completed ? 'checkmark-circle' : 'checkmark-circle-outline'}
                size={18}
                color={lesson.completed ? COLORS.success : COLORS.white}
              />
              <Text
                style={[styles.completeText, lesson.completed && { color: COLORS.success }]}
              >
                {lesson.completed
                  ? 'Completed'
                  : completingId === lesson.id
                    ? 'Saving...'
                    : 'Mark as Complete'}
              </Text>
            </TouchableOpacity>
          </View>
        ))}

        <TouchableOpacity
          style={styles.goInvestBtn}
          onPress={() => navigation.navigate('Tabs', { screen: 'Invest' })}
        >
          <Text style={styles.goInvestText}>Go to Simulated Investments →</Text>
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
  title: { fontSize: 21, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  orderBadge: {
    backgroundColor: COLORS.secondaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  orderText: { fontSize: 11, fontWeight: '800', color: COLORS.primary },
  durationText: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  lessonTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  lessonSummary: { fontSize: 13, fontWeight: '700', color: COLORS.secondary, marginTop: 4 },
  lessonBody: { fontSize: 14, color: COLORS.text, lineHeight: 21, marginTop: 8 },
  takeawayBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.background,
    padding: 10,
    borderRadius: RADII.md,
    marginTop: 12,
  },
  takeawayText: { flex: 1, fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: RADII.md,
    marginTop: 12,
  },
  completeBtnDone: {
    backgroundColor: COLORS.successLight,
  },
  completeText: { color: COLORS.white, fontWeight: '800', fontSize: 14 },
  goInvestBtn: {
    backgroundColor: COLORS.secondary,
    paddingVertical: 15,
    borderRadius: RADII.md,
    alignItems: 'center',
    marginTop: 4,
  },
  goInvestText: { color: COLORS.white, fontWeight: '800', fontSize: 15 },
});
