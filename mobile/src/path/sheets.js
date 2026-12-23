// Bottom sheets and cards of the Path screen.
import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import Animated, { ZoomIn, FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Touchable, ProgressBar, Burst } from '../components/motion';
import LeagueIcon from './LeagueIcon';
import { getEnginePreference, setEnginePreference, serverAvailable } from '../learn/engine';
import { FONTS } from '../fonts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const FLAME = '#FF8A1F';
const ICE = '#5BB8F5';

export function Sheet({ visible, onClose, T, children }) {
  const insets = useSafeAreaInsets(); // clear Android's navigation bar
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: T.page }, insets.bottom > 0 && { paddingBottom: (styles.sheet.paddingBottom || 24) + insets.bottom }]} onPress={() => {}}>
          <View style={[styles.grabber, { backgroundColor: T.hairlineStrong }]} />
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const STEP_ICONS = { listen: 'headset', read: 'book', memory: 'sparkles' };

// ── A surah (unit) ─────────────────────────────────────────────────────────
export function UnitSheet({ unit, theme, T, t, lang, onStart, onClose }) {
  if (!unit) return null;
  const { lesson, steps, state, strength, gold, due } = unit;
  const mastered = state === 'mastered';
  const firstOpen = steps.findIndex((s) => !s.done);
  const remaining = firstOpen < 0 ? [] : steps.slice(firstOpen).map((s) => s.mode);
  return (
    <Sheet visible onClose={onClose} T={T}>
      <Text style={[styles.surahAr, { color: theme.accent }]}>{lesson.surah_name_ar}</Text>
      <Text style={[styles.sheetTitle, { color: T.ink }]}>{lang === 'ar' ? lesson.surah_name_ar : lesson.title}</Text>
      <Text style={[styles.sheetSub, { color: T.muted }]}>
        {t('path_ayahs', { s: lesson.surah_number, a: lesson.ayah_start, b: lesson.ayah_end })}
      </Text>

      {mastered && (
        <View style={[styles.strengthBox, { borderColor: T.hairline, backgroundColor: T.surface }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.label, { color: T.ink }]}>{t('path_strength')}</Text>
            <Text style={[styles.label, { color: unit.weak ? '#F28C28' : theme.accent }]}>{Math.round((strength ?? 1) * 100)}%</Text>
          </View>
          <ProgressBar progress={strength ?? 1} color={unit.weak ? '#F28C28' : gold ? '#F2B92C' : theme.accent} track={T.hairline} height={8} style={{ marginTop: 8 }} />
          <Text style={[styles.hint, { color: T.muted }]}>
            {gold ? `⭐ ${t('path_gold')}` : due > 0 ? t('path_due_hint', { n: due }) : t('path_gold_hint')}
          </Text>
        </View>
      )}

      <View style={{ marginTop: 16, gap: 10 }}>
        {steps.map((s, i) => (
          <Touchable key={s.mode} haptic onPress={() => onStart([s.mode])}
            style={[styles.stepRow, { borderColor: s.done ? theme.accent : T.hairline, backgroundColor: T.surface }]}>
            <View style={[styles.stepIcon, { backgroundColor: s.done ? theme.accent : theme.accent + '22' }]}>
              <Ionicons name={s.done ? 'checkmark' : STEP_ICONS[s.mode]} size={20} color={s.done ? theme.onAccent : theme.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.stepTitle, { color: T.ink }]}>{i + 1}. {t(`path_step_${s.mode}`)}</Text>
              <Text style={[styles.stepDesc, { color: T.muted }]}>{t(`path_step_${s.mode}_desc`)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={T.muted} />
          </Touchable>
        ))}
      </View>

      <Touchable haptic onPress={() => onStart(mastered ? ['memory'] : remaining)} style={[styles.cta, { backgroundColor: theme.accent }]}>
        <Ionicons name={mastered ? 'refresh' : 'play'} size={18} color={theme.onAccent} />
        <Text style={[styles.ctaText, { color: theme.onAccent }]}>
          {mastered ? t('path_review_surah') : firstOpen > 0 ? t('path_continue') : t('path_full_path')}
        </Text>
      </Touchable>
    </Sheet>
  );
}

// ── Section challenge ──────────────────────────────────────────────────────
export function ChallengeSheet({ section, theme, T, t, onStart, onClose }) {
  if (!section) return null;
  const ch = section.challenge;
  const testOut = ch.state === 'locked' && ch.can_test_out; // placement: skip a section already known
  const locked = ch.state === 'locked' && !testOut;
  return (
    <Sheet visible onClose={onClose} T={T}>
      <View style={[styles.trophy, { backgroundColor: ch.state === 'passed' ? '#F2B92C' : theme.accent }]}>
        <Ionicons name="trophy" size={38} color={ch.state === 'passed' ? '#fff' : theme.onAccent} />
      </View>
      <Text style={[styles.sheetTitle, { color: T.ink, textAlign: 'center' }]}>{testOut ? t('path_test_out_title') : t('path_challenge')}</Text>
      <Text style={[styles.sheetSub, { color: T.muted, textAlign: 'center' }]}>
        {t(testOut ? 'path_test_out_desc' : 'path_challenge_desc', { n: ch.ayahs?.length || 8 })}
      </Text>
      {ch.best_score > 0 && (
        <Text style={[styles.hint, { color: T.muted, textAlign: 'center' }]}>{t('path_best', { p: Math.round(ch.best_score * 100) })}</Text>
      )}
      {locked ? (
        <Text style={[styles.lockedText, { color: T.muted }]}>🔒 {t('path_challenge_locked')}</Text>
      ) : (
        <Touchable haptic onPress={onStart} style={[styles.cta, { backgroundColor: theme.accent }]}>
          <Ionicons name="flag" size={18} color={theme.onAccent} />
          <Text style={[styles.ctaText, { color: theme.onAccent }]}>{ch.state === 'passed' ? t('path_challenge_again') : t('path_challenge_start')}</Text>
        </Touchable>
      )}
    </Sheet>
  );
}

// ── Daily goal ─────────────────────────────────────────────────────────────
export const GOALS = [
  { xp: 10, key: 'goal_casual', minutes: 5 },
  { xp: 20, key: 'goal_regular', minutes: 10 },
  { xp: 40, key: 'goal_serious', minutes: 20 },
  { xp: 60, key: 'goal_intense', minutes: 30 },
];

export function GoalSheet({ visible, current, T, t, onSave, onClose }) {
  const [picked, setPicked] = useState(current || 20);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (visible) setPicked(current || 20); }, [visible, current]);
  const save = async () => {
    setSaving(true);
    try { await onSave(picked); } finally { setSaving(false); }
  };
  return (
    <Sheet visible={visible} onClose={onClose} T={T}>
      <Text style={[styles.sheetTitle, { color: T.ink }]}>{t('goal_title')}</Text>
      <Text style={[styles.sheetSub, { color: T.muted }]}>{t('goal_sub')}</Text>
      <View style={{ gap: 10, marginTop: 16 }}>
        {GOALS.map((g) => {
          const on = picked === g.xp;
          return (
            <Touchable key={g.xp} haptic onPress={() => setPicked(g.xp)}
              style={[styles.goalRow, { borderColor: on ? T.accent : T.hairline, backgroundColor: on ? T.accent + '14' : T.surface }]}>
              <Text style={[styles.goalName, { color: T.ink }]}>{t(g.key)}</Text>
              <Text style={[styles.goalMeta, { color: T.muted }]}>{t('goal_meta', { xp: g.xp, m: g.minutes })}</Text>
            </Touchable>
          );
        })}
      </View>
      <Touchable haptic disabled={saving} onPress={save} style={[styles.cta, { backgroundColor: T.accent }]}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>{t('goal_save')}</Text>}
      </Touchable>
    </Sheet>
  );
}

// ── Streak ─────────────────────────────────────────────────────────────────
function weekdayLetter(day, lang) {
  const d = new Date(`${day}T12:00:00Z`);
  try {
    return d.toLocaleDateString(lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US', { weekday: 'narrow', timeZone: 'UTC' });
  } catch (_e) {
    return 'MTWTFSS'[(d.getUTCDay() + 6) % 7];
  }
}

export function StreakSheet({ visible, progress, T, t, lang, onChangeGoal, onClose }) {
  if (!progress) return null;
  const { streak, daily_goal: goal, today_xp: today } = progress;
  const todayKey = progress.today;
  return (
    <Sheet visible={visible} onClose={onClose} T={T}>
      <View style={styles.flameHero}>
        <Animated.View entering={ZoomIn.springify()} style={[styles.flameCircle, { backgroundColor: streak.current > 0 ? FLAME : T.hairlineStrong }]}>
          <Ionicons name="flame" size={56} color="#fff" />
        </Animated.View>
        <Text style={[styles.streakBig, { color: T.ink }]}>{streak.current}</Text>
        <Text style={[styles.sheetSub, { color: T.muted }]}>{t('streak_days')} · {t('streak_record', { n: streak.longest })}</Text>
      </View>

      <View style={styles.week}>
        {streak.week.map((d) => {
          const future = d.day > todayKey;
          const bg = d.met ? FLAME : d.frozen ? ICE : 'transparent';
          return (
            <View key={d.day} style={styles.weekDay}>
              <Text style={[styles.weekLetter, { color: T.muted }]}>{weekdayLetter(d.day, lang)}</Text>
              <View style={[styles.weekDot, { backgroundColor: bg, borderColor: d.met ? FLAME : d.frozen ? ICE : T.hairlineStrong, opacity: future && !d.met ? 0.4 : 1 }]}>
                {d.met && <Ionicons name="flame" size={16} color="#fff" />}
                {d.frozen && !d.met && <Ionicons name="snow" size={15} color="#fff" />}
              </View>
            </View>
          );
        })}
      </View>

      <View style={[styles.strengthBox, { borderColor: T.hairline, backgroundColor: T.surface }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.label, { color: T.ink }]}>{t('streak_today', { xp: today, goal })}</Text>
          <Touchable onPress={onChangeGoal}><Text style={[styles.link, { color: T.accent }]}>{t('goal_change')}</Text></Touchable>
        </View>
        <ProgressBar progress={Math.min(1, today / goal)} color={FLAME} track={T.hairline} height={8} style={{ marginTop: 8 }} />
        <View style={[styles.rowBetween, { marginTop: 14 }]}>
          <Text style={[styles.label, { color: T.ink }]}>{t('streak_freezes')}</Text>
          <Text style={{ fontSize: 18 }}>{'❄️'.repeat(streak.freezes)}{'▫️'.repeat(Math.max(0, 2 - streak.freezes))}</Text>
        </View>
        <Text style={[styles.hint, { color: T.muted }]}>{t('streak_freeze_hint')}</Text>
      </View>
    </Sheet>
  );
}

// ── League change (shown once after a week ends) ──────────────────────────
export function LeagueChangeModal({ change, tier, T, t, onClose }) {
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (change > 0) {
      const id = setTimeout(() => setBurst(1), 500);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [change]);
  if (!change) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { justifyContent: 'center', alignItems: 'center' }]}>
        <View style={[styles.card, { backgroundColor: T.page }]}>
          <View>
            <Animated.View entering={ZoomIn.delay(150).springify().damping(9)}>
              <LeagueIcon tier={tier} size={130} />
            </Animated.View>
            <Burst trigger={burst} color="#F2B92C" radius={150} count={20} size={9} />
          </View>
          <Text style={[styles.sheetTitle, { color: T.ink, textAlign: 'center', marginTop: 16 }]}>
            {change > 0 ? t('league_up', { name: t(`league_${tierKey(tier)}`) }) : t('league_down', { name: t(`league_${tierKey(tier)}`) })}
          </Text>
          <Text style={[styles.sheetSub, { color: T.muted, textAlign: 'center' }]}>{change > 0 ? t('league_up_sub') : t('league_down_sub')}</Text>
          <Touchable haptic onPress={onClose} style={[styles.cta, { backgroundColor: T.accent, alignSelf: 'stretch' }]}>
            <Text style={styles.ctaText}>{t('continue')}</Text>
          </Touchable>
        </View>
      </View>
    </Modal>
  );
}

const TIER_KEYS = ['seed', 'sprout', 'palm', 'lantern', 'crescent', 'star'];
export const tierKey = (tier) => TIER_KEYS[tier] || 'seed';

// ── Speech recognition engine (moved here from the old Learn home) ────────
export function EngineSheet({ visible, T, t, onClose }) {
  const [pref, setPref] = useState('auto');
  const [serverUp, setServerUp] = useState(null);
  useEffect(() => {
    if (!visible) return;
    getEnginePreference().then(setPref);
    serverAvailable({ refresh: true }).then(setServerUp).catch(() => setServerUp(false));
  }, [visible]);
  const choose = (p) => { setPref(p); setEnginePreference(p).catch(() => {}); };
  return (
    <Sheet visible={visible} onClose={onClose} T={T}>
      <Text style={[styles.sheetTitle, { color: T.ink }]}>{t('recognition_engine')}</Text>
      <View style={{ gap: 10, marginTop: 16 }}>
        {[['auto', t('engine_auto')], ['device', t('engine_device')], ['server', t('engine_server')]].map(([k, label]) => (
          <Touchable key={k} haptic onPress={() => choose(k)}
            style={[styles.goalRow, { borderColor: pref === k ? T.accent : T.hairline, backgroundColor: pref === k ? T.accent + '14' : T.surface }]}>
            <Text style={[styles.goalName, { color: T.ink }]}>{label}</Text>
            {pref === k && <Ionicons name="checkmark-circle" size={22} color={T.accent} />}
          </Touchable>
        ))}
      </View>
      <Text style={[styles.hint, { color: serverUp ? '#2E9E6B' : T.muted, textAlign: 'center' }]}>
        {serverUp === null ? '…' : serverUp ? t('engine_server_up') : t('engine_server_down')}
      </Text>
    </Sheet>
  );
}

// ── Daily quests ───────────────────────────────────────────────────────────
const QUEST_ICONS = { xp: 'flash', learn_sessions: 'mic', review_ayahs: 'refresh', perfect_ayahs: 'ribbon', azkar: 'sunny' };

function Chest({ onPress }) {
  const r = useSharedValue(0);
  useEffect(() => {
    r.value = withRepeat(withSequence(
      withTiming(-8, { duration: 90 }), withTiming(8, { duration: 90 }),
      withTiming(-5, { duration: 90 }), withTiming(0, { duration: 90 }),
      withTiming(0, { duration: 1200 }),
    ), -1);
  }, [r]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return (
    <Touchable haptic onPress={onPress} scaleTo={0.85}>
      <Animated.View style={[styles.chest, style]}>
        <Text style={{ fontSize: 24 }}>🎁</Text>
      </Animated.View>
    </Touchable>
  );
}

export function QuestsCard({ quests, T, t, onClaim }) {
  const [reward, setReward] = useState(null);
  if (!quests?.length) return null;
  const claim = async (q) => {
    const ok = await onClaim(q.key);
    if (ok) {
      setReward(`${q.key}-${Date.now()}`);
    }
  };
  return (
    <View style={[styles.questCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
      <View style={styles.rowBetween}>
        <Text style={[styles.questTitle, { color: T.ink }]}>{t('quests_title')}</Text>
        <Text style={[styles.hint, { color: T.muted, marginTop: 0 }]}>{t('quests_reset')}</Text>
      </View>
      {quests.map((q) => {
        const done = q.progress >= q.target;
        return (
          <View key={q.key} style={styles.questRow}>
            <View style={[styles.questIcon, { backgroundColor: T.accent + '1F' }]}>
              <Ionicons name={QUEST_ICONS[q.counter] || 'flag'} size={18} color={T.accentDeep || T.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.questLabel, { color: T.ink }]}>{t(`quest_${q.counter}`, { n: q.target })}</Text>
              <ProgressBar progress={q.progress / q.target} color={done ? '#2EAD6B' : T.accent} track={T.hairline} height={7} style={{ marginTop: 6 }} />
            </View>
            {q.claimed ? (
              <Ionicons name="checkmark-circle" size={26} color="#2EAD6B" />
            ) : done ? (
              <Chest onPress={() => claim(q)} />
            ) : (
              <Text style={[styles.questCount, { color: T.muted }]}>{q.progress}/{q.target}</Text>
            )}
          </View>
        );
      })}
      {reward && (
        <Animated.Text key={reward} entering={FadeInUp.springify()} style={styles.rewardText}>+10 XP ✨</Animated.Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(10,8,20,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 38 },
  grabber: { width: 44, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 14 },
  surahAr: { fontFamily: FONTS.arabicBold, fontSize: 30, textAlign: 'center', lineHeight: 52 },
  sheetTitle: { fontSize: 21, fontWeight: '900', textAlign: 'center' },
  sheetSub: { fontSize: 14, marginTop: 6, lineHeight: 20, textAlign: 'center' },
  strengthBox: { borderWidth: 1, borderRadius: 18, padding: 14, marginTop: 16 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 14, fontWeight: '800' },
  hint: { fontSize: 12, marginTop: 8, lineHeight: 17 },
  link: { fontWeight: '800', fontSize: 13 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: 18, padding: 12 },
  stepIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontSize: 15, fontWeight: '800' },
  stepDesc: { fontSize: 12, marginTop: 2 },
  cta: { height: 54, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 18 },
  ctaText: { color: '#fff', fontWeight: '900', fontSize: 15, letterSpacing: 0.5 },
  trophy: { width: 76, height: 76, borderRadius: 38, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  lockedText: { textAlign: 'center', marginTop: 18, fontSize: 14, fontWeight: '700' },
  goalRow: { borderWidth: 2, borderRadius: 18, padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  goalName: { fontSize: 16, fontWeight: '800' },
  goalMeta: { fontSize: 13, fontWeight: '600' },
  flameHero: { alignItems: 'center' },
  flameCircle: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  streakBig: { fontSize: 44, fontWeight: '900', marginTop: 6 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  weekDay: { alignItems: 'center', gap: 6 },
  weekLetter: { fontSize: 12, fontWeight: '800' },
  weekDot: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  card: { width: '86%', borderRadius: 28, padding: 24, alignItems: 'center' },
  questCard: { borderWidth: 1, borderRadius: 22, padding: 16, gap: 14 },
  questTitle: { fontSize: 16, fontWeight: '900' },
  questRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  questIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  questLabel: { fontSize: 14, fontWeight: '700' },
  questCount: { fontSize: 13, fontWeight: '800', minWidth: 40, textAlign: 'right' },
  chest: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFF3D6', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#F2B92C' },
  rewardText: { alignSelf: 'center', fontSize: 16, fontWeight: '900', color: '#2EAD6B' },
});
