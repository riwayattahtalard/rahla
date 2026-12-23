import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../theme';
import { Touchable, Reveal, CountUp, Burst } from '../components/motion';
import { useLanguage } from '../context/LanguageContext';
import { NotificationService } from '../notificationService';
import { api } from '../api';
import { FONTS } from '../fonts';
import { getPlace, getPrayerSettings } from '../prayer/settings';
import { hijriOn, ramadanDays, isoDay } from '../prayer/season';

const DURATIONS = [7, 10, 15, 20, 30, 40, 60, 90];
const TOTAL_PAGES = 604;

// A khatm over Ramadan: the whole month when it is coming (starting on its
// 1st, within the 90 days the API accepts), or the days left once it has begun.
const RAMADAN_LEAD_DAYS = 90;
async function ramadanPlan() {
  const settings = await getPrayerSettings(await getPlace());
  const today = new Date();
  const days = ramadanDays(settings, today);
  if (!days.length) return null;
  if (hijriOn(today, settings).month === 9) {
    const left = days.filter((d) => d.date >= new Date(today.getFullYear(), today.getMonth(), today.getDate())).length;
    return left > 0 ? { days: left, start: null } : null;
  }
  const inDays = Math.round((days[0].date - today) / 86400000);
  return inDays <= RAMADAN_LEAD_DAYS ? { days: days.length, start: days[0].date } : null;
}

// A day ticked offline: the plan as the server will see it once the outbox
// sends it (portions, done count, how far behind).
function tickLocally(status, dayIndex, done) {
  if (!status) return status;
  const portions = status.portions.map((x) => (x.day_index === dayIndex ? { ...x, done } : x));
  return {
    ...status,
    portions,
    done_count: portions.filter((x) => x.done).length,
    behind: portions.filter((x) => !x.done && x.day_index <= status.today_index).length,
  };
}

export default function KhatmScreen({ T, navigation, route }) {
  const { t, lang } = useLanguage();
  const [status, setStatus] = useState(undefined); // undefined = loading, null = no plan
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(0);
  const [ramadan, setRamadan] = useState(null); // { days, start } or null
  const [useRamadan, setUseRamadan] = useState(!!route?.params?.ramadan);
  useEffect(() => { ramadanPlan().then(setRamadan).catch(() => {}); }, []);

  const load = useCallback(async () => {
    const res = await api.getKhatm().catch(() => ({ error: true }));
    const st = res && !res.error && res.plan ? res : null;
    setStatus(st);
    NotificationService.scheduleKhatmReminder(st, lang).catch(() => {});
  }, [lang]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const start = async () => {
    setBusy(true);
    const r = useRamadan && ramadan;
    const res = r ? await api.startKhatm(r.days, r.start ? isoDay(r.start) : undefined) : await api.startKhatm(days);
    setBusy(false);
    if (res && !res.error) {
      setStatus(res);
      NotificationService.scheduleKhatmReminder(res, lang).catch(() => {});
    } else {
      Alert.alert(t('error'), res?.error || t('check_connection'));
    }
  };

  const toggleDay = async (p) => {
    const res = await api.markKhatmDay(p.day_index, !p.done);
    if (res?.queued) { setStatus((s) => tickLocally(s, p.day_index, !p.done)); return; } // sent when back online
    if (res && !res.error) {
      if (res.plan.completed_at && !status?.plan?.completed_at) setBurst(b => b + 1);
      setStatus(res);
      NotificationService.scheduleKhatmReminder(res, lang).catch(() => {});
    }
  };

  const abandon = () => {
    Alert.alert(t('khatm_abandon'), t('khatm_abandon_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('khatm_abandon'), style: 'destructive', onPress: async () => {
          await api.abandonKhatm();
          setStatus(null);
          NotificationService.scheduleKhatmReminder(null, lang).catch(() => {});
        },
      },
    ]);
  };

  if (status === undefined) {
    return <Page T={T} scroll={false}><View style={styles.center}><ActivityIndicator color={T.accent} /></View></Page>;
  }

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>
        <Reveal index={0}>
          <Text style={[styles.title, { color: T.ink }]}>{t('khatm')}</Text>
          <Text style={[styles.titleAr, { color: T.accent }]}>ختم القرآن</Text>
        </Reveal>

        {!status ? (
          <Setup T={T} t={t} lang={lang} days={days} setDays={(d) => { setUseRamadan(false); setDays(d); }} onStart={start} busy={busy}
            ramadan={ramadan} useRamadan={useRamadan && !!ramadan} onRamadan={() => setUseRamadan(true)} />
        ) : (
          <Active T={T} t={t} lang={lang} status={status} navigation={navigation} onToggle={toggleDay} onAbandon={abandon} burst={burst} />
        )}
      </ScrollView>
    </Page>
  );
}

function Setup({ T, t, lang, days, setDays, onStart, busy, ramadan, useRamadan, onRamadan }) {
  const shown = useRamadan ? ramadan.days : days;
  const perDay = Math.ceil(TOTAL_PAGES / shown);
  const locale = lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US';
  return (
    <>
      <Reveal index={1}>
        <Text style={[styles.intro, { color: T.muted }]}>{t('khatm_intro')}</Text>
      </Reveal>
      {!!ramadan && (
        <Reveal index={1}>
          <Touchable haptic onPress={onRamadan} style={[styles.ramadanOpt, { borderColor: useRamadan ? T.accent : T.hairlineStrong, backgroundColor: useRamadan ? T.accent + '1F' : T.surface }]} accessibilityRole="radio" accessibilityState={{ checked: useRamadan }}>
            <Ionicons name="moon" size={20} color={T.accentDeep} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: T.ink, fontWeight: '700', fontSize: 15 }}>{t('khatm_ramadan')}</Text>
              <Text style={{ color: T.muted, fontSize: 12, marginTop: 2 }}>
                {ramadan.start
                  ? t('khatm_ramadan_from', { n: ramadan.days, date: ramadan.start.toLocaleDateString(locale, { day: 'numeric', month: 'long' }) })
                  : t('khatm_ramadan_left', { n: ramadan.days })}
              </Text>
            </View>
            {useRamadan && <Ionicons name="checkmark-circle" size={20} color={T.accent} />}
          </Touchable>
        </Reveal>
      )}
      <Reveal index={2} style={styles.chips}>
        {DURATIONS.map(d => (
          <Touchable
            key={d}
            haptic
            onPress={() => setDays(d)}
            style={[styles.chip, { borderColor: !useRamadan && d === days ? T.accent : T.hairlineStrong, backgroundColor: !useRamadan && d === days ? T.accent : T.surface }]}
          >
            <Text style={{ color: !useRamadan && d === days ? '#fff' : T.ink, fontWeight: '700' }}>{t('n_days', { n: d })}</Text>
          </Touchable>
        ))}
      </Reveal>
      <Reveal index={3}>
        <LinearGradient colors={[T.surface, T.surfaceDeep]} style={[styles.preview, { borderColor: T.hairline }]}>
          <Text style={[styles.previewBig, { color: T.ink }]}>{t('pages_per_day', { n: perDay })}</Text>
          <Text style={[styles.previewSub, { color: T.muted }]}>{t('minutes_per_day', { n: Math.round(perDay * 2) })}</Text>
        </LinearGradient>
      </Reveal>
      <Reveal index={4}>
        <Touchable haptic disabled={busy} onPress={onStart} style={[styles.mainBtn, { backgroundColor: T.accent }]}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.mainBtnText}>{t('khatm_start')}</Text>}
        </Touchable>
      </Reveal>
    </>
  );
}

function Ring({ progress, T, size = 150 }) {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={T.hairlineStrong} strokeWidth={7} fill="none" />
      <Circle
        cx={size / 2} cy={size / 2} r={r} stroke={T.accent} strokeWidth={7} fill="none"
        strokeDasharray={c} strokeDashoffset={c * (1 - progress)} strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
}

// The plan's start date as the calendar day the server stored (not shifted by time zones).
const localDay = (iso) => {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};

function Active({ T, t, lang, status, navigation, onToggle, onAbandon, burst }) {
  const { plan, portions, done_count: done, behind } = status;
  const completed = !!plan.completed_at;
  const todayIdx = Math.min(status.today_index, plan.days - 1);
  // Next portion to read: the first not done from the start (catching up first).
  const next = portions.find(p => !p.done) || portions[todayIdx];

  return (
    <>
      <Reveal index={1} style={styles.ringWrap}>
        <Ring progress={done / plan.days} T={T} />
        <View style={styles.ringCenter}>
          <CountUp value={done} style={[styles.ringNum, { color: T.ink }]} />
          <Text style={[styles.ringSub, { color: T.muted }]}>/ {plan.days}</Text>
        </View>
        <Burst trigger={burst} color={T.accent} radius={120} count={18} />
      </Reveal>

      {completed ? (
        <Animated.View entering={ZoomIn.springify()} style={[styles.card, { backgroundColor: T.accent }]}>
          <Text style={styles.doneTitle}>{t('khatm_done')}</Text>
          <Text style={styles.doneDua}>اللَّهُمَّ ارْحَمْنِي بِالقُرْآنِ</Text>
        </Animated.View>
      ) : next && (
        <Reveal index={2} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline, borderWidth: 1 }]}>
          <Text style={[styles.cardLabel, { color: T.muted }]}>
            {status.today_index < 0
              ? t('khatm_starts_on', { date: localDay(plan.start_date).toLocaleDateString(lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'long' }) })
              : next.day_index === todayIdx ? t('todays_portion') : t('day_n', { n: next.day_index + 1 })}
          </Text>
          <Text style={[styles.cardPages, { color: T.ink }]}>{t('pages_range', { a: next.from_page, b: next.to_page })}</Text>
          {next.start && next.end && (
            <Text style={[styles.cardRange, { color: T.accentDeep }]}>
              {next.start.surah_name_en} {next.start.ayah_number} → {next.end.surah_name_en} {next.end.ayah_number}
            </Text>
          )}
          {behind > 1 && <Text style={[styles.behind, { color: '#E6A23C' }]}>{t('khatm_behind', { n: behind })}</Text>}
          <View style={styles.cardActions}>
            <Touchable
              haptic
              onPress={() => navigation.navigate('Mushaf', { khatm: { dayIndex: next.day_index, fromPage: next.from_page, toPage: next.to_page } })}
              style={[styles.readBtn, { backgroundColor: T.accent }]}
            >
              <Ionicons name="book" size={16} color="#fff" />
              <Text style={styles.mainBtnText}>{t('read')}</Text>
            </Touchable>
            <Touchable haptic onPress={() => onToggle(next)} style={[styles.readBtn, { borderWidth: 1, borderColor: T.hairlineStrong }]}>
              <Ionicons name="checkmark" size={16} color={T.ink} />
              <Text style={{ color: T.ink, fontWeight: '700' }}>{t('mark_read')}</Text>
            </Touchable>
          </View>
        </Reveal>
      )}

      <Reveal index={3}>
        <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('khatm_days')}</Text>
        <View style={styles.grid}>
          {portions.map(p => {
            const isToday = p.day_index === status.today_index;
            const missed = !p.done && p.day_index < status.today_index;
            return (
              <Touchable
                key={p.day_index}
                onPress={() => onToggle(p)}
                scaleTo={0.85}
                style={[
                  styles.dayDot,
                  { borderColor: isToday ? T.accent : T.hairlineStrong },
                  p.done && { backgroundColor: T.accent, borderColor: T.accent },
                  missed && { borderColor: '#E6A23C' },
                ]}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: p.done ? '#fff' : T.muted }}>{p.day_index + 1}</Text>
              </Touchable>
            );
          })}
        </View>
      </Reveal>

      <Touchable onPress={onAbandon} style={styles.abandon}>
        <Text style={{ color: T.muted, textDecorationLine: 'underline', fontSize: 13 }}>{t('khatm_abandon')}</Text>
      </Touchable>
    </>
  );
}

const styles = StyleSheet.create({
  ramadanOpt: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: 16, padding: 14, marginTop: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 22, paddingBottom: 60 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 32, fontFamily: FONTS.serifItalic, marginTop: 16 },
  titleAr: { fontSize: 22, fontFamily: FONTS.arabic },
  intro: { fontSize: 15, lineHeight: 22, marginTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 },
  chip: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10 },
  preview: { borderRadius: 20, borderWidth: 1, padding: 20, marginTop: 20, alignItems: 'center' },
  previewBig: { fontSize: 26, fontWeight: '800' },
  previewSub: { fontSize: 13, marginTop: 4 },
  mainBtn: { height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  mainBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  ringWrap: { alignItems: 'center', justifyContent: 'center', marginVertical: 20 },
  ringCenter: { position: 'absolute', alignItems: 'center' },
  ringNum: { fontSize: 36, fontWeight: '800' },
  ringSub: { fontSize: 13 },
  card: { borderRadius: 22, padding: 18, marginTop: 6 },
  cardLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  cardPages: { fontSize: 22, fontWeight: '800', marginTop: 6 },
  cardRange: { fontSize: 14, marginTop: 4 },
  behind: { fontSize: 13, marginTop: 8, fontWeight: '600' },
  cardActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  readBtn: { flex: 1, height: 48, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  doneTitle: { color: '#fff', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  doneDua: { color: '#fff', fontSize: 22, fontFamily: FONTS.arabic, textAlign: 'center', marginTop: 10 },
  sectionTitle: { fontSize: 18, fontFamily: FONTS.serifItalic, marginTop: 28, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayDot: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  abandon: { alignItems: 'center', marginTop: 28 },
});
