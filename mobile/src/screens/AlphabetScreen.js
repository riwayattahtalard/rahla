import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, Dimensions, ScrollView } from 'react-native';
import { Touchable, Reveal, ProgressBar, Pulse, Skeleton } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { ALPHABET_DATA } from '../data/alphabet';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';

const { width } = Dimensions.get('window');
const COLUMN_COUNT = 4;
const ITEM_SIZE = (width - 60) / COLUMN_COUNT;

export default function AlphabetScreen({ T, navigation }) {
  const { t } = useLanguage();
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sound, setSound] = useState(null);
  const [playingId, setPlayingId] = useState(null);
  const [audioError, setAudioError] = useState(null);

  const fetchLessons = useCallback(async () => {
    setLoading(true);
    const data = await api.getAlphabetLessons();
    setLessons(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchLessons();
    return () => {
      if (sound) sound.unloadAsync();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', fetchLessons);
    return unsubscribe;
  }, [navigation, fetchLessons]);

  async function playLetterSound(item) {
    try {
      setAudioError(null);
      setPlayingId(item.id);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      if (sound) await sound.unloadAsync();

      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: item.sound },
        { shouldPlay: true }
      );
      setSound(newSound);
      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) setPlayingId(null);
        if (status.error) {
          setPlayingId(null);
          setAudioError(t('audio_play_failed', { name: item.name }));
        }
      });
    } catch {
      setPlayingId(null);
      setAudioError(t('audio_play_failed', { name: item.name }));
    }
  }

  const completedCount = lessons.filter(l => l.completed_at).length;
  const totalLessons = lessons.length;

  const renderLetter = ({ item, index }) => {
    const isPlaying = playingId === item.id;
    return (
      <Reveal index={index} delay={25} cap={28}>
      <Touchable
        haptic
        onPress={() => playLetterSound(item)}
        style={[
          styles.letterItem,
          {
            backgroundColor: T.surface,
            borderColor: isPlaying ? T.accent : T.hairline,
            borderBottomWidth: isPlaying ? 2 : 4,
          },
        ]}
      >
        <Text style={[styles.letterChar, { color: T.ink }]}>{item.char}</Text>
        <Text style={[styles.letterTrans, { color: T.muted }]}>{item.trans}</Text>
        {isPlaying && (
          <Pulse to={1.6} duration={500} style={styles.playingDot}>
            <View style={[styles.playingDotInner, { backgroundColor: T.accent }]} />
          </Pulse>
        )}
      </Touchable>
      </Reveal>
    );
  };

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Header */}
        <View style={styles.topBar}>
          <Touchable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={t('close')}>
            <Ionicons name="close" size={24} color={T.ink} />
          </Touchable>
          <Text style={[styles.screenTitle, { color: T.ink }]}>{t('arabic_alphabet')}</Text>
          <View style={{ width: 34 }} />
        </View>

        {/* Progress summary */}
        {totalLessons > 0 && (
          <View style={[styles.progressCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <View style={styles.progressRow}>
              <Text style={[styles.progressLabel, { color: T.muted }]}>{t('lessons_completed')}</Text>
              <Text style={[styles.progressValue, { color: T.accent }]}>
                {completedCount}/{totalLessons}
              </Text>
            </View>
            <View style={[styles.progressBarTrack, { backgroundColor: T.hairline }]}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    backgroundColor: T.accent,
                    width: totalLessons > 0 ? `${(completedCount / totalLessons) * 100}%` : '0%',
                  },
                ]}
              />
            </View>
          </View>
        )}

        {/* Lessons */}
        <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('structured_lessons')}</Text>
        {loading ? (
          <View style={{ gap: 12, marginVertical: 12 }}>
            {[0, 1, 2].map(i => (
              <Skeleton key={i} height={92} radius={18} color={T.dark ? 'rgba(255,255,255,0.07)' : T.surfaceDeep} />
            ))}
          </View>
        ) : lessons.length === 0 ? (
          <Text style={[styles.emptyText, { color: T.muted }]}>
            {t('no_lessons')}
          </Text>
        ) : (
          lessons.map((lesson, i) => (
            <Reveal key={lesson.id} index={i} delay={60}>
              <LessonCard
                lesson={lesson}
                T={T}
                onPress={() => navigation.navigate('AlphabetExercise', { lesson })}
              />
            </Reveal>
          ))
        )}

        {/* Character Reference Grid */}
        <Text style={[styles.sectionTitle, { color: T.ink, marginTop: 28 }]}>{t('character_reference')}</Text>
        <Text style={[styles.sectionSub, { color: T.muted }]}>{t('tap_letter')}</Text>

        {audioError && (
          <View style={[styles.errorBanner, { backgroundColor: '#FFF3F3', borderColor: '#FFD0D0' }]}>
            <Ionicons name="warning-outline" size={16} color="#E53935" />
            <Text style={styles.errorText}>{audioError}</Text>
          </View>
        )}

        <FlatList
          data={ALPHABET_DATA}
          renderItem={renderLetter}
          keyExtractor={(item) => item.id}
          numColumns={COLUMN_COUNT}
          scrollEnabled={false}
          contentContainerStyle={styles.grid}
        />

        <View style={{ height: 40 }} />
      </ScrollView>
    </Page>
  );
}

function LessonCard({ lesson, T, onPress }) {
  const isCompleted = !!lesson.completed_at;
  const progress =
    lesson.total_exercises > 0
      ? (lesson.done_exercises || 0) / lesson.total_exercises
      : 0;

  const diffColor = {
    beginner: '#4CAF50',
    intermediate: '#FF9800',
    advanced: '#F44336',
  }[lesson.difficulty] || T.accent;

  return (
    <Touchable
      onPress={onPress}
      style={[styles.lessonCard, { backgroundColor: T.surface, borderColor: T.hairline }]}
      activeOpacity={0.75}
    >
      <View style={styles.lessonLeft}>
        <View style={[styles.lessonIcon, { backgroundColor: diffColor + '22' }]}>
          {isCompleted ? (
            <Ionicons name="checkmark-circle" size={26} color={diffColor} />
          ) : (
            <Text style={[styles.lessonLetter, { color: diffColor }]}>{lesson.letter_focus}</Text>
          )}
        </View>
      </View>
      <View style={styles.lessonMid}>
        <Text style={[styles.lessonTitle, { color: T.ink }]}>{lesson.title}</Text>
        <Text style={[styles.lessonDesc, { color: T.muted }]} numberOfLines={1}>
          {lesson.description}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 8 }}>
          <View style={[styles.diffBadge, { backgroundColor: diffColor + '22' }]}>
            <Text style={[styles.diffText, { color: diffColor }]}>{lesson.difficulty}</Text>
          </View>
          <Text style={[styles.exerciseCount, { color: T.muted }]}>
            {lesson.done_exercises || 0}/{lesson.total_exercises} exercises
          </Text>
          {lesson.best_score != null && (
            <Text style={[styles.scoreText, { color: T.accent }]}>
              Best: {Math.round(lesson.best_score)}%
            </Text>
          )}
        </View>
        <ProgressBar progress={progress} color={diffColor} track={T.hairline} style={[styles.lessonProgress, { marginTop: 8 }]} />
      </View>
      <Ionicons name="chevron-forward" size={20} color={T.muted} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 40 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
  },
  backBtn: { padding: 5 },
  screenTitle: { fontSize: 18, fontWeight: '700' },
  progressCard: {
    marginHorizontal: 20,
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  progressLabel: { fontSize: 14, fontWeight: '500' },
  progressValue: { fontSize: 14, fontWeight: '700' },
  progressBarTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '700', paddingHorizontal: 20, marginTop: 24, marginBottom: 12 },
  sectionSub: { fontSize: 13, paddingHorizontal: 20, marginTop: -8, marginBottom: 12 },
  emptyText: { textAlign: 'center', fontSize: 14, marginVertical: 20, paddingHorizontal: 20 },
  lessonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  lessonLeft: { alignItems: 'center', justifyContent: 'center' },
  lessonIcon: { width: 50, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  lessonLetter: { fontSize: 26, fontWeight: '700' },
  lessonMid: { flex: 1 },
  lessonTitle: { fontSize: 15, fontWeight: '700' },
  lessonDesc: { fontSize: 13, marginTop: 2 },
  diffBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  diffText: { fontSize: 11, fontWeight: '600' },
  exerciseCount: { fontSize: 12 },
  scoreText: { fontSize: 12, fontWeight: '600' },
  lessonProgress: { height: 4, borderRadius: 2, overflow: 'hidden' },
  lessonProgressFill: { height: '100%', borderRadius: 2 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  errorText: { color: '#E53935', fontSize: 13, flex: 1 },
  grid: { paddingHorizontal: 20 },
  letterItem: {
    width: ITEM_SIZE,
    height: ITEM_SIZE * 1.2,
    margin: 5,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  letterChar: { fontSize: 30, fontWeight: '700' },
  letterTrans: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  playingDot: { position: 'absolute', bottom: 8 },
  playingDotInner: { width: 20, height: 3, borderRadius: 2 },
});
