import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Share, Switch } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Page } from '../theme';
import { Touchable, Reveal, Pulse } from '../components/motion';
import { IslamicPattern } from '../components/IslamicDesign';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { getPlace, getPrayerSettings } from '../prayer/settings';
import { computePrayerTimes } from '../prayer/times';
import { hijriOn, ramadanDays, ramadanStart, isOddLastNightEve } from '../prayer/season';
import { getFasts, toggleFast, hasFasted, getMissed, setMissed, missedReason, getMadeUp, changeMadeUp } from '../prayer/fasting';
import { EXCUSES, qadaOwed, missedInYear } from '../prayer/qada';
import { PRAYER_KEYS, hasDeed, toggleDeed } from '../prayer/deeds';
import { getDeeds, saveDeeds } from '../prayer/deedsStore';
import { SUHOOR_CHOICES } from '../prayer/schedule';
import { getReminderPrefs, saveReminderPrefs, NotificationService } from '../notificationService';
import { RAMADAN_DUAS } from '../content/ramadanDuas';

const localeOf = (lang) => (lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US');
const fmtDuration = (ms) => {
  const m = Math.max(0, Math.round(ms / 60000));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};
const DAY = 86400000;
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// The daily checklist besides the fast and the five prayers.
const EXTRA_DEEDS = [
  ['tarawih', 'moon-outline'],
  ['quran', 'book-outline'],
  ['dhikr', 'ellipse-outline'],
  ['sadaqa', 'heart-outline'],
  ['dua', 'hand-left-outline'],
];

export default function RamadanScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const [now, setNow] = useState(new Date());
  const [place, setPlace] = useState(null);
  const [settings, setSettings] = useState(null);
  const [fasts, setFasts] = useState(new Set());
  const [missed, setMissedState] = useState({});
  const [madeUp, setMadeUp] = useState([]);
  const [deeds, setDeeds] = useState({});
  const [prefs, setPrefs] = useState(null);
  const [askExcuse, setAskExcuse] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  useFocusEffect(useCallback(() => {
    (async () => {
      const where = await getPlace();
      setPlace(where);
      setSettings(await getPrayerSettings(where));
      setFasts(await getFasts());
      setMissedState(await getMissed());
      setMadeUp(await getMadeUp());
      setDeeds(await getDeeds());
      setPrefs(await getReminderPrefs());
    })();
  }, []));

  const h = settings ? hijriOn(now, settings) : null;
  const inRamadan = h?.month === 9;
  // Recomputed once a day (finding the next Ramadan walks the calendar day by day).
  const todayKey = isoDay(now);
  const { days, start, timetable } = useMemo(() => {
    if (!settings || !place) return { days: [], start: null, timetable: [] };
    const [y, m, d] = todayKey.split('-').map(Number);
    const base = new Date(y, m - 1, d, 12);
    const list = ramadanDays(settings, base);
    return {
      days: list,
      start: ramadanStart(settings, base),
      timetable: list.map((x) => {
        const rows = computePrayerTimes(place, settings, x.date);
        return { ...x, fajr: rows.find((r) => r.key === 'fajr'), maghrib: rows.find((r) => r.key === 'maghrib') };
      }),
    };
  }, [settings, place, todayKey]);

  if (!settings || !place) return <Page T={T}><View /></Page>;

  const today = timetable.find((d) => d.date.toDateString() === now.toDateString());
  const tomorrow = timetable.find((d) => d.date.toDateString() === new Date(now.getTime() + DAY).toDateString());
  const fasting = today && now >= today.fajr.at && now < today.maghrib.at;
  const target = today ? (fasting ? today.maghrib.at : now < today.fajr.at ? today.fajr.at : tomorrow?.fajr.at) : null;
  const daysToStart = start && !inRamadan ? Math.round((new Date(start.getFullYear(), start.getMonth(), start.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / DAY) : 0;
  const hToday = h;
  const fastedToday = inRamadan && hasFasted(fasts, hToday);
  const excuseToday = inRamadan ? missedReason(missed, hToday) : null;
  const ramadanYear = inRamadan ? h.year : hijriOn(start || now, settings).year;
  const fastedCount = days.filter((d) => d.date <= now && hasFasted(fasts, { year: ramadanYear, month: 9, day: d.day })).length;
  const owed = qadaOwed(missed, madeUp);

  const toggleToday = async () => {
    Haptics.selectionAsync().catch(() => {});
    setAskExcuse(false);
    setFasts(await toggleFast(hToday));
    setMissedState(await getMissed());
  };
  const markExcuse = async (reason) => {
    Haptics.selectionAsync().catch(() => {});
    setMissedState(await setMissed(hToday, excuseToday === reason ? null : reason));
    setFasts(await getFasts());
    setAskExcuse(false);
  };
  const toggle = async (key) => {
    Haptics.selectionAsync().catch(() => {});
    const next = toggleDeed(deeds, now, key);
    setDeeds(next);
    saveDeeds(next).catch(() => {});
  };
  const madeUpOne = async (add) => {
    Haptics.selectionAsync().catch(() => {});
    setMadeUp(await changeMadeUp(isoDay(now), add));
  };
  const updatePrefs = async (patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    await saveReminderPrefs(next);
    if (patch.ramadan) await NotificationService.requestPermissions();
    NotificationService.refreshPrayerReminders(lang).catch(() => {});
  };

  const timeOf = (row) => row?.t || '';
  const dateLabel = (d, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => d.toLocaleDateString(localeOf(lang), opts);
  const shareTimetable = () => {
    const lines = timetable.map((d) => `${d.day}. ${dateLabel(d.date)} — ${t('rm_suhoor_short')} ${timeOf(d.fajr)} · ${t('iftar')} ${timeOf(d.maghrib)}`);
    Share.share({ message: `${t('rm_timetable_title', { city: place.city || '' })}\n${lines.join('\n')}\n\nRahla — رحلة` }).catch(() => {});
  };
  const prayedToday = PRAYER_KEYS.filter((k) => hasDeed(deeds, now, k)).length;
  const doneExtras = EXTRA_DEEDS.filter(([k]) => hasDeed(deeds, now, k)).length;

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>

        {/* Header: today's countdown, or the days until Ramadan */}
        <Reveal index={0}>
          <LinearGradient colors={['#0F2A24', '#1F4D40']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <IslamicPattern color="#E6C17A" opacity={0.08} size={44} />
            <View style={styles.row}>
              <Pulse to={1.1} duration={1600}><Ionicons name="moon" size={22} color="#E6C17A" /></Pulse>
              <Text style={styles.heroLabel}>{inRamadan ? t('ramadan_day', { n: h.day }) : t('ramadan')}</Text>
              <Text style={styles.heroAr}>رمضان</Text>
            </View>
            {inRamadan && target ? (
              <>
                <Text style={styles.countLabel}>{fasting ? t('until_iftar') : t('until_suhoor_ends')}</Text>
                <Text style={styles.count}>{fmtDuration(target - now)}</Text>
                <Text style={styles.heroSub}>{t('suhoor')} {timeOf(today?.fajr)}  ·  {t('iftar')} {timeOf(today?.maghrib)}  ·  {place.city}</Text>
              </>
            ) : start ? (
              <>
                <Text style={styles.count}>{daysToStart === 1 ? t('rm_tomorrow') : t('in_days', { n: daysToStart })}</Text>
                <Text style={styles.heroSub}>{t('rm_starts_on', { date: dateLabel(start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) })}</Text>
              </>
            ) : null}
            <Text style={styles.heroNote}>{settings.hijriSource === 'user' ? t('rm_note_user_shift') : t('rm_note_official')}</Text>
          </LinearGradient>
        </Reveal>

        {/* Today */}
        {inRamadan && (
          <Reveal index={1} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <View style={styles.cardHead}>
              <Text style={[styles.cardTitle, { color: T.ink }]}>{t('rm_today')}</Text>
              <Text style={{ color: T.muted, fontSize: 12 }}>{t('rm_today_count', { n: (fastedToday ? 1 : 0) + prayedToday + doneExtras, total: 1 + 5 + EXTRA_DEEDS.length })}</Text>
            </View>

            <Touchable haptic onPress={toggleToday} style={[styles.bigCheck, { borderColor: fastedToday ? T.accent : T.hairlineStrong, backgroundColor: fastedToday ? T.accent : 'transparent' }]} accessibilityRole="checkbox" accessibilityState={{ checked: fastedToday }}>
              <Ionicons name={fastedToday ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={fastedToday ? '#fff' : T.ink} />
              <Text style={[styles.bigCheckText, { color: fastedToday ? '#fff' : T.ink }]}>{t('fasting_today')}</Text>
            </Touchable>
            <Touchable onPress={() => setAskExcuse(!askExcuse)} style={styles.excuseLink} accessibilityRole="button">
              <Text style={{ color: excuseToday ? T.accentDeep : T.muted, fontSize: 13, fontWeight: '600' }}>
                {excuseToday ? t('rm_missed_because', { r: t(`rm_excuse_${excuseToday}`) }) : t('rm_not_fasting')}
              </Text>
            </Touchable>
            {askExcuse && (
              <View style={styles.chips}>
                {EXCUSES.map((r) => (
                  <Touchable key={r} onPress={() => markExcuse(r)} style={[styles.chip, { borderColor: excuseToday === r ? T.accent : T.hairlineStrong, backgroundColor: excuseToday === r ? T.accent + '22' : 'transparent' }]}>
                    <Text style={{ color: T.ink, fontSize: 13, fontWeight: '600' }}>{t(`rm_excuse_${r}`)}</Text>
                  </Touchable>
                ))}
              </View>
            )}

            <Text style={[styles.label, { color: T.muted }]}>{t('rm_prayers')}</Text>
            <View style={styles.prayerRow}>
              {PRAYER_KEYS.map((k) => {
                const on = hasDeed(deeds, now, k);
                return (
                  <Touchable key={k} onPress={() => toggle(k)} style={[styles.prayerDot, { borderColor: on ? T.accent : T.hairlineStrong, backgroundColor: on ? T.accent : 'transparent' }]} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={t(`prayer_${k}`)}>
                    <Ionicons name={on ? 'checkmark' : 'time-outline'} size={16} color={on ? '#fff' : T.muted} />
                    <Text style={{ color: on ? '#fff' : T.ink, fontSize: 11, fontWeight: '700', marginTop: 2 }}>{t(`prayer_${k}`)}</Text>
                  </Touchable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: T.muted }]}>{t('rm_deeds')}</Text>
            {EXTRA_DEEDS.map(([k, icon]) => {
              const on = hasDeed(deeds, now, k);
              return (
                <Touchable key={k} onPress={() => toggle(k)} style={[styles.deed, { borderBottomColor: T.hairline }]} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                  <Ionicons name={icon} size={18} color={T.accentDeep} />
                  <Text style={[styles.deedText, { color: T.ink }]}>{t(`rm_deed_${k}`)}</Text>
                  <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? T.accent : T.hairlineStrong} />
                </Touchable>
              );
            })}
          </Reveal>
        )}

        {/* Quran in Ramadan, zakat al-fitr, sharing */}
        <Reveal index={2} style={styles.links}>
          <LinkTile T={T} icon="book" label={t('rm_khatm')} onPress={() => navigation.navigate('Khatm', { ramadan: true })} />
          <LinkTile T={T} icon="cash-outline" label={t('zakat_al_fitr')} onPress={() => navigation.navigate('Zakat', { fitr: true })} />
          <LinkTile T={T} icon="share-social-outline" label={t('rm_greeting_card')} onPress={() => navigation.navigate('ShareVerse', { greeting: inRamadan ? 'ramadan' : h.month === 10 && h.day <= 3 ? 'eid' : 'ramadan_soon' })} />
        </Reveal>

        {/* The last ten nights */}
        {days.length > 0 && (
          <Reveal index={3} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <Text style={[styles.cardTitle, { color: T.ink }]}>{t('rm_last_ten')}</Text>
            <Text style={[styles.cardSub, { color: T.muted }]}>{t('rm_last_ten_sub')}</Text>
            <View style={styles.nights}>
              {days.filter((d) => isOddLastNightEve(d.day)).map((d) => {
                const tonight = d.date.toDateString() === now.toDateString();
                return (
                  <View key={d.day} style={[styles.night, { borderColor: tonight ? T.accent : T.hairlineStrong, backgroundColor: tonight ? T.accent + '22' : 'transparent' }]}>
                    <Text style={[styles.nightNum, { color: T.ink }]}>{d.day + 1}</Text>
                    <Text style={{ color: T.muted, fontSize: 10, textAlign: 'center' }}>{dateLabel(d.date, { weekday: 'short', day: 'numeric' })}</Text>
                  </View>
                );
              })}
            </View>
            <Text style={[styles.nightNote, { color: T.subtle }]}>{t('rm_night_begins_note')}</Text>
          </Reveal>
        )}

        {/* Invocations */}
        <Reveal index={4}>
          <Text style={[styles.section, { color: T.ink }]}>{t('rm_duas')}</Text>
        </Reveal>
        {RAMADAN_DUAS.map((d, i) => (
          <Reveal key={d.key} index={5 + i} style={[styles.dua, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <Text style={[styles.duaTitle, { color: T.accentDeep }]}>{t(`rm_dua_${d.key}`)}</Text>
            <Text style={[styles.duaAr, { color: T.ink }]}>{d.ar}</Text>
            {lang !== 'ar' && <Text style={[styles.duaTr, { color: T.muted }]}>{d.translit}</Text>}
            {lang !== 'ar' && <Text style={[styles.duaMeaning, { color: T.ink }]}>{lang === 'fr' ? d.fr : d.en}</Text>}
            <Text style={[styles.duaRef, { color: T.subtle }]}>{d.ref}</Text>
          </Reveal>
        ))}

        {/* Timetable */}
        {timetable.length > 0 && (
          <Reveal index={8} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <View style={styles.cardHead}>
              <Text style={[styles.cardTitle, { color: T.ink }]}>{t('rm_timetable')}</Text>
              <Touchable onPress={shareTimetable} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('share')}>
                <Ionicons name="share-outline" size={20} color={T.accentDeep} />
              </Touchable>
            </View>
            <Text style={[styles.cardSub, { color: T.muted }]}>{place.city ? `${place.city} · ` : ''}{t('rm_timetable_sub')}</Text>
            <View style={[styles.ttRow, { borderBottomColor: T.hairline }]}>
              <Text style={[styles.ttDay, styles.ttHead, { color: T.muted }]}>#</Text>
              <Text style={[styles.ttDate, styles.ttHead, { color: T.muted }]}>{t('rm_date')}</Text>
              <Text style={[styles.ttTime, styles.ttHead, { color: T.muted }]}>{t('rm_suhoor_short')}</Text>
              <Text style={[styles.ttTime, styles.ttHead, { color: T.muted }]}>{t('iftar')}</Text>
            </View>
            {timetable.map((d) => {
              const isToday = d.date.toDateString() === now.toDateString();
              const fasted = d.date <= now && hasFasted(fasts, { year: ramadanYear, month: 9, day: d.day });
              return (
                <View key={d.day} style={[styles.ttRow, { borderBottomColor: T.hairline }, isToday && { backgroundColor: T.accent + '1A', borderRadius: 8 }]}>
                  <Text style={[styles.ttDay, { color: T.ink }]}>{d.day}{fasted ? ' ✓' : ''}</Text>
                  <Text style={[styles.ttDate, { color: T.ink }]}>{dateLabel(d.date)}</Text>
                  <Text style={[styles.ttTime, { color: T.ink }]}>{timeOf(d.fajr)}</Text>
                  <Text style={[styles.ttTime, { color: T.ink, fontWeight: '700' }]}>{timeOf(d.maghrib)}</Text>
                </View>
              );
            })}
            <Text style={[styles.nightNote, { color: T.subtle }]}>{t('rm_timetable_note')}</Text>
          </Reveal>
        )}

        {/* Fasts of this Ramadan and fasts to make up */}
        <Reveal index={9} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
          <Text style={[styles.cardTitle, { color: T.ink }]}>{t('rm_my_fasts')}</Text>
          <View style={styles.stats}>
            <Stat T={T} value={fastedCount} label={t('rm_fasted_days')} />
            <Stat T={T} value={missedInYear(missed, ramadanYear)} label={t('rm_missed_days')} />
            <Stat T={T} value={owed} label={t('rm_to_make_up')} />
          </View>
          {(owed > 0 || madeUp.length > 0) && !inRamadan && (
            <View style={styles.qadaRow}>
              <Text style={{ color: T.muted, flex: 1, fontSize: 13 }}>{t('rm_made_up', { n: madeUp.length })}</Text>
              {madeUp.length > 0 && (
                <Touchable onPress={() => madeUpOne(false)} style={[styles.stepBtn, { borderColor: T.hairlineStrong }]} accessibilityLabel={t('remove_a11y')}>
                  <Ionicons name="remove" size={18} color={T.ink} />
                </Touchable>
              )}
              {owed > 0 && (
                <Touchable haptic onPress={() => madeUpOne(true)} style={[styles.mainBtn, { backgroundColor: T.accent }]}>
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{t('rm_made_up_today')}</Text>
                </Touchable>
              )}
            </View>
          )}
          <Touchable onPress={() => navigation.navigate('Calendar')} style={styles.excuseLink}>
            <Text style={{ color: T.accentDeep, fontSize: 13, fontWeight: '600' }}>{t('rm_open_calendar')}</Text>
          </Touchable>
        </Reveal>

        {/* Reminders */}
        {prefs && (
          <Reveal index={10} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <View style={styles.row}>
              <Ionicons name="notifications-outline" size={20} color={T.accentDeep} />
              <Text style={[styles.cardTitle, { color: T.ink, flex: 1 }]}>{t('rm_reminders')}</Text>
              <Switch value={!!prefs.ramadan} onValueChange={(v) => updatePrefs({ ramadan: v })} trackColor={{ true: T.accent, false: T.hairlineStrong }} thumbColor="#fff" accessibilityLabel={t('rm_reminders')} />
            </View>
            <Text style={[styles.cardSub, { color: T.muted }]}>{t('rm_reminders_sub')}</Text>
            {prefs.ramadan && (
              <>
                <Text style={[styles.label, { color: T.muted }]}>{t('rm_suhoor_lead')}</Text>
                <View style={styles.chips}>
                  {SUHOOR_CHOICES.map((m) => {
                    const on = (prefs.suhoorBefore || 30) === m;
                    return (
                      <Touchable key={m} onPress={() => updatePrefs({ suhoorBefore: m })} style={[styles.chip, { borderColor: on ? T.accent : T.hairlineStrong, backgroundColor: on ? T.accent : 'transparent' }]}>
                        <Text style={{ color: on ? '#fff' : T.ink, fontWeight: '700', fontSize: 13 }}>{t('rm_minutes', { n: m })}</Text>
                      </Touchable>
                    );
                  })}
                </View>
              </>
            )}
          </Reveal>
        )}
      </ScrollView>
    </Page>
  );
}

function LinkTile({ T, icon, label, onPress }) {
  return (
    <Touchable onPress={onPress} style={[styles.tile, { backgroundColor: T.surface, borderColor: T.hairline }]} accessibilityRole="button">
      <Ionicons name={icon} size={20} color={T.accentDeep} />
      <Text style={[styles.tileText, { color: T.ink }]} numberOfLines={2}>{label}</Text>
    </Touchable>
  );
}

function Stat({ T, value, label }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: T.ink }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: T.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 22, paddingBottom: 60 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  hero: { borderRadius: 22, padding: 18, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroLabel: { color: '#fff', fontWeight: '800', fontSize: 14, letterSpacing: 0.5, flex: 1 },
  heroAr: { color: '#E6C17A', fontFamily: FONTS.arabic, fontSize: 20 },
  countLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 14, textTransform: 'uppercase' },
  count: { color: '#fff', fontSize: 36, fontWeight: '800', marginTop: 8 },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 4 },
  heroNote: { color: 'rgba(255,255,255,0.55)', fontSize: 11, marginTop: 12, lineHeight: 15 },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, marginTop: 16 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 17, fontWeight: '700' },
  cardSub: { fontSize: 12, marginTop: 4, lineHeight: 17 },
  bigCheck: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderRadius: 14, padding: 14, marginTop: 14, minHeight: 52 },
  bigCheckText: { fontSize: 16, fontWeight: '700' },
  excuseLink: { paddingVertical: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, minHeight: 36, justifyContent: 'center' },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 16, marginBottom: 8 },
  prayerRow: { flexDirection: 'row', gap: 6 },
  prayerDot: { flex: 1, borderWidth: 1.5, borderRadius: 12, alignItems: 'center', paddingVertical: 8, minHeight: 52, justifyContent: 'center' },
  deed: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, minHeight: 48 },
  deedText: { flex: 1, fontSize: 15 },
  links: { flexDirection: 'row', gap: 10, marginTop: 16 },
  tile: { flex: 1, borderWidth: 1, borderRadius: 16, padding: 12, gap: 8, minHeight: 86 },
  tileText: { fontSize: 13, fontWeight: '700' },
  nights: { flexDirection: 'row', gap: 8, marginTop: 12 },
  night: { flex: 1, borderWidth: 1.5, borderRadius: 12, paddingVertical: 8, alignItems: 'center' },
  nightNum: { fontSize: 18, fontWeight: '800' },
  nightNote: { fontSize: 11, marginTop: 10, lineHeight: 15 },
  section: { fontSize: 20, fontFamily: FONTS.serifItalic, marginTop: 26, marginBottom: 4 },
  dua: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 10 },
  duaTitle: { fontSize: 12, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  duaAr: { fontSize: 22, fontFamily: FONTS.arabic, textAlign: 'right', lineHeight: 40, marginTop: 8 },
  duaTr: { fontSize: 12, fontStyle: 'italic', paddingHorizontal: 3, marginTop: 6, lineHeight: 17 },
  duaMeaning: { fontSize: 14, marginTop: 6, lineHeight: 20 },
  duaRef: { fontSize: 11, marginTop: 8 },
  ttRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, paddingHorizontal: 4, borderBottomWidth: 1 },
  ttHead: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  ttDay: { width: 40, fontSize: 13, fontWeight: '700' },
  ttDate: { flex: 1, fontSize: 13 },
  ttTime: { width: 64, fontSize: 13, textAlign: 'right' },
  stats: { flexDirection: 'row', marginTop: 12 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 26, fontWeight: '800' },
  statLabel: { fontSize: 11, textAlign: 'center', marginTop: 2 },
  qadaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  stepBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  mainBtn: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
});
