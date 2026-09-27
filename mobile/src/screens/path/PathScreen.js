// The Path: the whole learning journey as one map. Each section (course) is a
// landscape, each surah (unit) a khatam star on a winding trail, and each
// section ends with a challenge gate. Streak, daily goal, league and quests
// live in the header so every visit starts with "what do I do now?".
import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, useWindowDimensions, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import Svg, { Path } from 'react-native-svg';
import { Page } from '../../theme';
import { Touchable, Reveal, ProgressBar } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../api';
import { FONTS } from '../../fonts';
import LeagueIcon from '../../path/LeagueIcon';
import Ring from '../../path/Ring';
import {
  windingPositions, smoothPath, focusIndex, sectionHeight, sectionOffsets, focusOffset,
  MAP_ROW as ROW, MAP_TOP, MAP_GATE_ROOM as GATE_ROOM, SECTION_BANNER, SECTION_GAP,
} from '../../path/geometry';
import { Scenery, sectionTheme } from '../../path/scenery';
import { UnitNode, ChallengeGate } from '../../path/nodes';
import { UnitSheet, ChallengeSheet, GoalSheet, StreakSheet, LeagueChangeModal, QuestsCard, EngineSheet, tierKey } from '../../path/sheets';
import { syncReviewReminder } from '../../learn/reminders';
import { NotificationService } from '../../notificationService';
import { updateStreakWidget } from '../../widgets';


function deviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch (_e) {
    return null;
  }
}

// ── One section: banner + landscape + winding trail ─────────────────────────
// Memoised: the map holds ~160 surahs, and opening a sheet must not redraw them.
const Section = memo(function Section({ section, index, width, t, lang, onUnit, onChallenge }) {
  const theme = sectionTheme(index);
  const units = section.units;
  const points = windingPositions(units.length, { width, rowHeight: ROW, top: MAP_TOP, phase: index * 1.3 });
  const gate = { x: width / 2, y: MAP_TOP + units.length * ROW + 30 };
  const trail = [...points, gate];
  const lastMastered = units.reduce((acc, u, i) => (u.state === 'mastered' ? i : acc), -1);
  const walked = trail.slice(0, Math.min(trail.length, lastMastered + 2));
  const height = MAP_TOP + units.length * ROW + GATE_ROOM;
  const course = section.course;
  // Text on the banner: the landscape's contrast colour, or the muted ink when locked.
  const on = section.unlocked ? theme.onAccent : theme.ink;

  return (
    <View style={{ backgroundColor: theme.bg, height: sectionHeight(units.length) }}>
      <View style={[styles.banner, { backgroundColor: section.unlocked ? theme.accent : theme.locked }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.bannerKicker, { color: on }]}>{t('path_section', { n: index + 1 })} · {t(`level_${course.level}`)}</Text>
          <Text style={[styles.bannerTitle, { color: on }]} numberOfLines={1} adjustsFontSizeToFit>{lang === 'ar' && course.title_ar ? course.title_ar : course.title}</Text>
          {section.unlocked ? (
            <>
              <ProgressBar progress={section.mastered / units.length} color={on} track={on + '4D'} height={6} style={{ marginTop: 10 }} />
              <Text style={[styles.bannerMeta, { color: on }]}>{t('path_mastered_count', { n: section.mastered, total: units.length })}</Text>
              {section.challenge.can_test_out && (
                <Touchable haptic onPress={() => onChallenge(section, index)} style={[styles.skipBtn, { borderColor: on }]}>
                  <Ionicons name="play-skip-forward" size={13} color={on} />
                  <Text style={[styles.skipText, { color: on }]}>{t('path_test_out')}</Text>
                </Touchable>
              )}
            </>
          ) : (
            <Text style={[styles.bannerMeta, { color: on }]}>🔒 {t('path_section_locked')}</Text>
          )}
        </View>
        {!!course.title_ar && lang !== 'ar' && <Text style={[styles.bannerAr, { color: on }]}>{course.title_ar}</Text>}
      </View>

      <View style={{ height }}>
        <Scenery theme={theme} width={width} height={height} />
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path d={smoothPath(trail)} stroke={theme.locked} strokeWidth={10} strokeLinecap="round" strokeDasharray="2 18" fill="none" />
          {walked.length > 1 && <Path d={smoothPath(walked)} stroke={theme.accent} strokeWidth={10} strokeLinecap="round" fill="none" opacity={0.55} />}
        </Svg>
        {units.map((unit, i) => (
          <View key={unit.lesson.id} style={[styles.nodeWrap, { left: points[i].x - 60, top: points[i].y - 50 }]}>
            <UnitNode unit={unit} theme={theme} startLabel={unit.steps.some((s) => s.done) ? t('path_continue_caps') : t('path_start_caps')}
              bubbleSide={points[i].x > width / 2 ? 'left' : 'right'} onPress={() => onUnit(unit, index)} />
            <Text style={[styles.nodeLabel, { color: theme.ink }]} numberOfLines={1}>{unit.lesson.surah_name_ar}</Text>
            {/* The lesson title carries the verse range when a surah is split (Al-Fatiha 1–4 / 5–7). */}
            <Text style={[styles.nodeSub, { color: theme.muted }]} numberOfLines={1}>{unit.lesson.title || unit.lesson.surah_name_en}</Text>
          </View>
        ))}
        <View style={[styles.nodeWrap, { left: gate.x - 60, top: gate.y - 50 }]}>
          <ChallengeGate state={section.challenge.state} theme={theme} label={t('path_challenge_caps')} onPress={() => onChallenge(section, index)} />
        </View>
      </View>
    </View>
  );
});

export default function PathScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const { width } = useWindowDimensions();
  const [path, setPath] = useState(null);
  const [progress, setProgress] = useState(null);
  const [review, setReview] = useState(null);
  const [mistakes, setMistakes] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [unitSheet, setUnitSheet] = useState(null);         // { unit, index }
  const [challengeSheet, setChallengeSheet] = useState(null); // { section, index }
  const [goalOpen, setGoalOpen] = useState(false);
  const [streakOpen, setStreakOpen] = useState(false);
  const [leagueChange, setLeagueChange] = useState(0);
  const [engineOpen, setEngineOpen] = useState(false);
  const list = useRef(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const scrolled = useRef(false);
  const tzSent = useRef(false);

  const load = useCallback(async () => {
    if (!tzSent.current) {
      tzSent.current = true;
      const tz = deviceTimezone();
      if (tz) await api.updateProgressSettings({ timezone: tz }).catch(() => {});
    }
    const [p, prog, rq, mk] = await Promise.all([api.getLearnPath(), api.getProgress(), api.getReviewQueue(20), api.getMistakes(10)]);
    setPath(p || { sections: [], due_total: 0 });
    setProgress(prog);
    NotificationService.scheduleStreakGuard(prog, lang).catch(() => {});
    updateStreakWidget(prog, lang);
    setReview(rq);
    if (rq && !rq.error) syncReviewReminder(lang, rq);
    setMistakes(mk);
    if (prog && !prog.goal_set) setGoalOpen(true);
    // A league change is announced once per week.
    if (prog?.league?.last_change) {
      const key = `leagueSeen-${prog.streak.week[0]?.day}`;
      const seen = await SecureStore.getItemAsync(key).catch(() => null);
      if (!seen) {
        setLeagueChange(prog.league.last_change);
        SecureStore.setItemAsync(key, '1').catch(() => {});
      }
    }
  }, [lang]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  // Section sizes are known in advance, so the list can render lazily and
  // still jump straight to where the learner is.
  const unitCounts = useMemo(() => (path?.sections || []).map((s) => s.units.length), [path]);
  const offsets = useMemo(() => sectionOffsets(unitCounts), [unitCounts]);
  const getItemLayout = useCallback((_, index) => ({
    length: sectionHeight(unitCounts[index]), offset: headerHeight + offsets[index], index,
  }), [unitCounts, offsets, headerHeight]);

  const onHeaderLayout = (e) => {
    const h = e.nativeEvent.layout.height;
    setHeaderHeight(h);
    if (scrolled.current || !path?.sections.length) return;
    scrolled.current = true;
    const target = path.sections.findIndex((s) => s.unlocked && s.units.some((u) => u.state !== 'mastered'));
    const si = target >= 0 ? target : path.sections.length - 1;
    const y = focusOffset(unitCounts, si, focusIndex(path.sections[si].units), h);
    setTimeout(() => list.current?.scrollToOffset({ offset: y, animated: true }), 300);
  };

  const openUnit = useCallback((unit, index) => setUnitSheet({ unit, index }), []);
  const openChallenge = useCallback((section, index) => setChallengeSheet({ section, index }), []);

  const startUnit = (steps) => {
    const lesson = unitSheet.unit.lesson;
    setUnitSheet(null);
    navigation.navigate('Recitation', { lesson, steps });
  };

  const startChallenge = () => {
    const { section } = challengeSheet;
    setChallengeSheet(null);
    navigation.navigate('Recitation', {
      challenge: { courseId: section.course.id, title: section.course.title },
      reviewItems: section.challenge.ayahs,
    });
  };

  const saveGoal = async (xp) => {
    try {
      setProgress(await api.updateProgressSettings({ daily_goal: xp }));
    } finally {
      setGoalOpen(false);
    }
  };

  const claimQuest = async (key) => {
    try {
      setProgress(await api.claimQuest(key));
      return true;
    } catch (_e) {
      return false;
    }
  };

  const goal = progress?.daily_goal || 20;
  const todayXP = progress?.today_xp || 0;
  const goalDone = todayXP >= goal;
  const dueCount = review?.due_count || 0;

  return (
    <Page T={T} pad={false} scroll={false}>
      {/* Header: back, streak, daily goal ring, league */}
      <View style={[styles.header, { borderBottomColor: T.hairline }]}>
        <Touchable onPress={() => navigation.goBack()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        <Touchable haptic onPress={() => setStreakOpen(true)} style={styles.chip}>
          <Ionicons name="flame" size={22} color={progress?.streak.current ? '#FF8A1F' : T.muted} />
          <Text style={[styles.chipText, { color: progress?.streak.current ? '#FF8A1F' : T.muted }]}>{progress?.streak.current ?? '–'}</Text>
        </Touchable>
        <Touchable haptic onPress={() => setStreakOpen(true)} style={styles.chip}>
          <Ring size={36} stroke={5} progress={todayXP / goal} color={goalDone ? '#2EAD6B' : T.accent} track={T.hairline}>
            <Ionicons name={goalDone ? 'checkmark' : 'flash'} size={15} color={goalDone ? '#2EAD6B' : T.accent} />
          </Ring>
          <Text style={[styles.chipText, { color: T.ink }]}>{todayXP}<Text style={{ color: T.muted, fontSize: 12 }}>/{goal}</Text></Text>
        </Touchable>
        <Touchable haptic onPress={() => navigation.navigate('Leagues')} style={styles.chip}>
          <LeagueIcon tier={progress?.league.tier || 0} size={34} />
          <Text style={[styles.chipText, { color: T.ink }]} numberOfLines={1}>{t(`league_${tierKey(progress?.league.tier || 0)}`)}</Text>
        </Touchable>
        <Touchable onPress={() => setEngineOpen(true)} style={styles.headerBtn} accessibilityLabel={t('recognition_engine')}>
          <Ionicons name="mic-circle-outline" size={24} color={T.muted} />
        </Touchable>
      </View>

      {!path ? (
        <ActivityIndicator color={T.accent} style={{ flex: 1 }} />
      ) : (
        <FlatList
          ref={list}
          data={path.sections}
          keyExtractor={(s) => String(s.course.id)}
          renderItem={({ item, index }) => (
            <Section section={item} index={index} width={width} t={t} lang={lang} onUnit={openUnit} onChallenge={openChallenge} />
          )}
          getItemLayout={getItemLayout}
          initialNumToRender={1}
          maxToRenderPerBatch={1}
          windowSize={3}
          removeClippedSubviews
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 80 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.accent} />}
          ListEmptyComponent={<Text style={[styles.empty, { color: T.muted }]}>{t('path_empty')}</Text>}
          ListHeaderComponent={
            <View style={styles.top} onLayout={onHeaderLayout}>
              <Reveal index={0}>
                <Text style={[styles.title, { color: T.ink }]}>{t('path_title')}</Text>
                <Text style={[styles.subtitle, { color: T.muted }]}>{t('path_subtitle')}</Text>
              </Reveal>

              <Reveal index={1} style={styles.actions}>
                <Touchable haptic disabled={!dueCount} onPress={() => navigation.navigate('Recitation', { reviewItems: review.items })}
                  style={[styles.action, { backgroundColor: dueCount ? '#FF8A1F' : T.surface, borderColor: dueCount ? '#FF8A1F' : T.hairline }]}>
                  <Ionicons name="refresh-circle" size={26} color={dueCount ? '#fff' : T.muted} />
                  <Text style={[styles.actionTitle, { color: dueCount ? '#fff' : T.ink }]}>{t('path_daily_review')}</Text>
                  <Text style={[styles.actionSub, { color: dueCount ? 'rgba(255,255,255,0.9)' : T.muted }]}>
                    {dueCount ? t('path_due_count', { n: dueCount }) : t('path_nothing_due')}
                  </Text>
                </Touchable>
                <Touchable haptic disabled={!mistakes.length} onPress={() => navigation.navigate('Recitation', { reviewItems: mistakes })}
                  style={[styles.action, { backgroundColor: T.surface, borderColor: mistakes.length ? '#E5484D' : T.hairline }]}>
                  <Ionicons name="bandage" size={24} color={mistakes.length ? '#E5484D' : T.muted} />
                  <Text style={[styles.actionTitle, { color: T.ink }]}>{t('path_mistakes')}</Text>
                  <Text style={[styles.actionSub, { color: T.muted }]}>
                    {mistakes.length ? t('path_mistakes_count', { n: mistakes.length }) : t('path_no_mistakes')}
                  </Text>
                </Touchable>
              </Reveal>

              <Reveal index={2}>
                <QuestsCard quests={progress?.quests} T={T} t={t} onClaim={claimQuest} />
              </Reveal>
            </View>
          }
        />
      )}

      {unitSheet && (
        <UnitSheet unit={unitSheet.unit} theme={sectionTheme(unitSheet.index)} T={T} t={t} lang={lang}
          onStart={startUnit} onClose={() => setUnitSheet(null)} />
      )}
      {challengeSheet && (
        <ChallengeSheet section={challengeSheet.section} theme={sectionTheme(challengeSheet.index)} T={T} t={t}
          onStart={startChallenge} onClose={() => setChallengeSheet(null)} />
      )}
      <GoalSheet visible={goalOpen} current={progress?.goal_set ? goal : 20} T={T} t={t} onSave={saveGoal} onClose={() => setGoalOpen(false)} />
      <StreakSheet visible={streakOpen} progress={progress} T={T} t={t} lang={lang}
        onChangeGoal={() => { setStreakOpen(false); setGoalOpen(true); }} onClose={() => setStreakOpen(false)} />
      <EngineSheet visible={engineOpen} T={T} t={t} onClose={() => setEngineOpen(false)} />
      <LeagueChangeModal change={leagueChange} tier={progress?.league.tier || 0} T={T} t={t} onClose={() => setLeagueChange(0)} />
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingTop: 50, paddingBottom: 10, borderBottomWidth: 1 },
  headerBtn: { padding: 6, marginRight: 2 },
  chip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4 },
  chipText: { fontSize: 16, fontWeight: '900', flexShrink: 1 },
  top: { padding: 20, paddingBottom: 26, gap: 16 },
  title: { fontSize: 30, fontFamily: FONTS.serifSemiBold },
  subtitle: { fontSize: 14, marginTop: 4, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 12 },
  action: { flex: 1, borderRadius: 20, borderWidth: 1.5, padding: 14, gap: 4 },
  actionTitle: { fontSize: 15, fontWeight: '900', marginTop: 4 },
  actionSub: { fontSize: 12, fontWeight: '600' },
  empty: { textAlign: 'center', padding: 40, fontSize: 15 },
  banner: { height: SECTION_BANNER, marginHorizontal: 16, marginTop: SECTION_GAP, borderRadius: 24, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 10 },
  bannerKicker: { opacity: 0.85, fontSize: 11, fontWeight: '900', letterSpacing: 1.4, textTransform: 'uppercase' },
  bannerTitle: { fontSize: 20, fontWeight: '900', marginTop: 4 },
  bannerMeta: { opacity: 0.9, fontSize: 12, fontWeight: '700', marginTop: 6 },
  bannerAr: { fontFamily: FONTS.arabicBold, fontSize: 22, lineHeight: 40, maxWidth: 110, textAlign: 'center' },
  skipBtn: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5, marginTop: 10 },
  skipText: { fontSize: 12, fontWeight: '900' },
  nodeWrap: { position: 'absolute', width: 120, alignItems: 'center' },
  nodeLabel: { fontFamily: FONTS.arabicBold, fontSize: 16, lineHeight: 26, marginTop: 2 },
  nodeSub: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
});
