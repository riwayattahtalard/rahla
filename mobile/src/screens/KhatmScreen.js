import React, { useCallback, useState } from 'react';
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

const DURATIONS = [7, 10, 15, 20, 30, 40, 60, 90];
const TOTAL_PAGES = 604;

export default function KhatmScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const [status, setStatus] = useState(undefined); // undefined = loading, null = no plan
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(0);

  const load = useCallback(async () => {
    const res = await api.getKhatm().catch(() => ({ error: true }));
    const st = res && !res.error && res.plan ? res : null;
    setStatus(st);
    NotificationService.scheduleKhatmReminder(st, lang).catch(() => {});
  }, [lang]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const start = async () => {
    setBusy(true);
    const res = await api.startKhatm(days);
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
          <Setup T={T} t={t} days={days} setDays={setDays} onStart={start} busy={busy} />
        ) : (
          <Active T={T} t={t} status={status} navigation={navigation} onToggle={toggleDay} onAbandon={abandon} burst={burst} />
        )}
      </ScrollView>
    </Page>
  );
}

function Setup({ T, t, days, setDays, onStart, busy }) {
  const perDay = Math.ceil(TOTAL_PAGES / days);
  return (
    <>
      <Reveal index={1}>
        <Text style={[styles.intro, { color: T.muted }]}>{t('khatm_intro')}</Text>
      </Reveal>
      <Reveal index={2} style={styles.chips}>
        {DURATIONS.map(d => (
          <Touchable
            key={d}
            haptic
            onPress={() => setDays(d)}
            style={[styles.chip, { borderColor: d === days ? T.accent : T.hairlineStrong, backgroundColor: d === days ? T.accent : T.surface }]}
          >
            <Text style={{ color: d === days ? '#fff' : T.ink, fontWeight: '700' }}>{t('n_days', { n: d })}</Text>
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

function Active({ T, t, status, navigation, onToggle, onAbandon, burst }) {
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
            {next.day_index === todayIdx ? t('todays_portion') : t('day_n', { n: next.day_index + 1 })}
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
