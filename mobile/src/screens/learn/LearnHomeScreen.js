import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Platform, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../../theme';
import { IslamicPattern } from '../../components/IslamicDesign';
import { Touchable, Reveal, ProgressBar, Skeleton, Pulse, CountUp } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../api';
import { fmt, LEVEL_COLORS } from '../../learn/format';
import { syncReviewReminder } from '../../learn/reminders';
import { getEnginePreference, setEnginePreference, serverAvailable } from '../../learn/engine';
import { FONTS } from '../../fonts';

export default function LearnHomeScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const [courses, setCourses] = useState(null);
  const [review, setReview] = useState({ due_count: 0, items: [] });
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [enginePref, setEnginePref] = useState('auto');
  const [serverUp, setServerUp] = useState(null);
  useEffect(() => {
    getEnginePreference().then(setEnginePref);
    serverAvailable({ refresh: true }).then(setServerUp).catch(() => setServerUp(false));
  }, []);
  const chooseEngine = (p) => { setEnginePref(p); setEnginePreference(p).catch(() => {}); };

  const load = useCallback(async () => {
    try {
      const [c, r] = await Promise.all([api.getLearnCourses(), api.getReviewQueue(30)]);
      setCourses(c);
      if (r && !r.error) {
        setReview(r);
        syncReviewReminder(lang, r);
      }
      setError(false);
    } catch (e) {
      setError(true);
      setCourses([]);
    }
  }, [lang]);

  // Refresh when coming back from a lesson so progress and due reviews update.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const skeleton = T.dark ? 'rgba(255,255,255,0.07)' : T.surfaceDeep;
  const dueCount = review?.due_count || 0;

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.accent} />}
      >
        <View style={styles.topBar}>
          <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]}>
            <Ionicons name="arrow-back" size={20} color={T.ink} />
          </Touchable>
        </View>

        <Reveal index={0} style={styles.header}>
          <Text style={[styles.title, { color: T.ink }]}>{t('learn_title')}</Text>
          <Text style={[styles.titleAr, { color: T.accent }]}>تعلّم القرآن</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>{t('learn_subtitle')}</Text>
        </Reveal>

        {/* Daily review */}
        <Reveal index={1} style={styles.block}>
          <Touchable
            haptic
            disabled={dueCount === 0}
            activeOpacity={dueCount ? 0.85 : 1}
            onPress={() => navigation.navigate('Recitation', { mode: 'review', reviewItems: review.items })}
          >
            <LinearGradient
              colors={dueCount ? [T.accent, T.accentDeep] : [T.surface, T.surfaceDeep]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.reviewCard, !dueCount && { borderWidth: 1, borderColor: T.hairline }]}
            >
              <IslamicPattern color={dueCount ? '#fff' : T.accent} opacity={0.1} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.reviewLabel, { color: dueCount ? 'rgba(255,255,255,0.75)' : T.muted }]}>
                  {t('learn_review_title').toUpperCase()}
                </Text>
                {dueCount ? (
                  <View style={styles.reviewRow}>
                    <CountUp value={dueCount} style={styles.reviewCount} />
                    <Text style={styles.reviewText}> {fmt(t('learn_review_due'), { n: '' }).trim()}</Text>
                  </View>
                ) : (
                  <Text style={[styles.reviewNone, { color: T.ink }]}>{t('learn_review_none')}</Text>
                )}
              </View>
              {dueCount ? (
                <Pulse to={1.12} duration={1000}>
                  <View style={styles.reviewPlay}>
                    <Ionicons name="play" size={20} color={T.accentDeep} />
                  </View>
                </Pulse>
              ) : (
                <Ionicons name="checkmark-circle" size={30} color={T.accent} />
              )}
            </LinearGradient>
          </Touchable>
        </Reveal>

        {/* Speech recognition engine */}
        <Reveal index={2} style={styles.block}>
          <Text style={[styles.engineLabel, { color: T.muted }]}>{t('recognition_engine')}</Text>
          <View style={styles.engineRow}>
            {[['auto', t('engine_auto')], ['device', t('engine_device')], ['server', t('engine_server')]].map(([k, label]) => (
              <Touchable key={k} haptic onPress={() => chooseEngine(k)}
                style={[styles.enginePill, { borderColor: enginePref === k ? T.accent : T.hairlineStrong, backgroundColor: enginePref === k ? T.accent : 'transparent' }]}>
                <Text style={{ color: enginePref === k ? '#fff' : T.ink, fontSize: 12, fontWeight: '700' }}>{label}</Text>
              </Touchable>
            ))}
          </View>
          <Text style={[styles.engineHint, { color: serverUp ? '#2E9E6B' : T.muted }]}>
            {serverUp === null ? '…' : serverUp ? t('engine_server_up') : t('engine_server_down')}
          </Text>
        </Reveal>

        {/* Courses */}
        <Reveal index={2} style={styles.block}>
          <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('learn_courses')}</Text>
        </Reveal>

        {courses === null ? (
          <View style={[styles.block, { gap: 12 }]}>
            {[0, 1, 2].map(i => <Skeleton key={i} height={118} radius={20} color={skeleton} />)}
          </View>
        ) : courses.length === 0 ? (
          <Text style={[styles.empty, { color: T.muted }]}>{error ? t('learn_load_failed') : t('learn_empty_courses')}</Text>
        ) : (
          courses.map((c, i) => {
            const levelColor = LEVEL_COLORS[c.level] || T.accent;
            const progress = c.lesson_count ? c.completed_lessons / c.lesson_count : 0;
            const done = c.lesson_count > 0 && c.completed_lessons === c.lesson_count;
            return (
              <Reveal key={c.id} index={3 + i} style={styles.block}>
                <Touchable
                  haptic
                  onPress={() => navigation.navigate('LearnCourse', { course: c })}
                  style={[styles.courseCard, { backgroundColor: T.surface, borderColor: T.hairline }]}
                >
                  <View style={[styles.courseBadge, { backgroundColor: levelColor + '1F' }]}>
                    {done
                      ? <Ionicons name="trophy" size={24} color={levelColor} />
                      : <Text style={[styles.courseNum, { color: levelColor }]}>{i + 1}</Text>}
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.courseTitleRow}>
                      <Text style={[styles.courseTitle, { color: T.ink }]} numberOfLines={1}>
                        {lang === 'ar' && c.title_ar ? c.title_ar : c.title}
                      </Text>
                    </View>
                    {!!c.title_ar && lang !== 'ar' && (
                      <Text style={[styles.courseTitleAr, { color: T.accentDeep }]}>{c.title_ar}</Text>
                    )}
                    <Text style={[styles.courseDesc, { color: T.muted }]} numberOfLines={2}>{c.description}</Text>
                    <View style={styles.courseMeta}>
                      <View style={[styles.levelPill, { backgroundColor: levelColor + '1F' }]}>
                        <Text style={[styles.levelText, { color: levelColor }]}>{t(`level_${c.level}`)}</Text>
                      </View>
                      <Text style={[styles.metaText, { color: T.muted }]}>
                        {fmt(t('learn_lessons_done'), { done: c.completed_lessons, total: c.lesson_count })}
                      </Text>
                    </View>
                    <ProgressBar progress={progress} color={levelColor} track={T.hairline} style={{ marginTop: 10 }} />
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={T.muted} />
                </Touchable>
              </Reveal>
            );
          })
        )}
      </ScrollView>
    </Page>
  );
}

const serif = FONTS.serifItalic;
const arabic = FONTS.arabic;

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 22, paddingTop: 12 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: 22, marginTop: 14 },
  title: { fontSize: 34, fontFamily: serif },
  titleAr: { fontSize: 22, fontFamily: arabic, marginTop: 2 },
  subtitle: { fontSize: 14, marginTop: 6 },
  block: { paddingHorizontal: 22, marginTop: 18 },
  reviewCard: { borderRadius: 22, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 14, overflow: 'hidden' },
  reviewLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.6 },
  reviewRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 6 },
  reviewCount: { color: '#fff', fontSize: 30, fontWeight: '800' },
  reviewText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  reviewNone: { fontSize: 16, fontWeight: '600', marginTop: 6 },
  reviewPlay: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  engineLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 8 },
  engineRow: { flexDirection: 'row', gap: 8 },
  enginePill: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  engineHint: { fontSize: 12, marginTop: 8 },
  sectionTitle: { fontSize: 22, fontFamily: serif },
  empty: { paddingHorizontal: 22, marginTop: 20, fontSize: 14 },
  courseCard: { borderRadius: 20, borderWidth: 1, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  courseBadge: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  courseNum: { fontSize: 22, fontWeight: '800' },
  courseTitleRow: { flexDirection: 'row', alignItems: 'center' },
  courseTitle: { fontSize: 17, fontWeight: '700', flexShrink: 1 },
  courseTitleAr: { fontSize: 15, fontFamily: arabic, marginTop: 2 },
  courseDesc: { fontSize: 12, marginTop: 4, lineHeight: 17 },
  courseMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  levelPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  levelText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  metaText: { fontSize: 11, fontWeight: '600' },
});
