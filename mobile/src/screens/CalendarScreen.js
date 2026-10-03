import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Page } from '../theme';
import { Touchable, Reveal } from '../components/motion';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { getPrayerSettings } from '../prayer/settings';
import { toHijri, formatHijri, hijriMonthDays, upcomingEvents, isWhiteDay, HIJRI_MONTHS } from '../prayer/hijri';
import { getFasts, toggleFast, hasFasted, countInMonth } from '../prayer/fasting';

const localeOf = (lang) => (lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US');

export default function CalendarScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const [adjust, setAdjust] = useState(0);
  const [fasts, setFasts] = useState(new Set());

  useFocusEffect(useCallback(() => {
    getPrayerSettings().then(s => setAdjust(s.hijriAdjust || 0));
    getFasts().then(setFasts);
  }, []));

  const today = new Date();
  const todayH = toHijri(today, adjust);
  const month = hijriMonthDays(today, adjust);
  const events = upcomingEvents(today, adjust);
  const fastedThisMonth = countInMonth(fasts, month.year, month.month);

  const onDay = async (d) => {
    if (d.date > today) return; // only past days and today can be marked
    Haptics.selectionAsync().catch(() => {});
    setFasts(await toggleFast({ year: month.year, month: month.month, day: d.hijriDay }));
  };

  // Leading blanks so the first day sits under its weekday (week starts Saturday).
  const lead = (month.days[0].date.getDay() + 1) % 7;
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 0, 3 + i).toLocaleDateString(localeOf(lang), { weekday: 'narrow' }));

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>

        <Reveal index={0}>
          <Text style={[styles.title, { color: T.ink }]}>{t('islamic_calendar')}</Text>
          <Text style={[styles.today, { color: T.accentDeep }]}>{formatHijri(todayH, lang)}</Text>
          <Text style={[styles.sub, { color: T.muted }]}>{today.toLocaleDateString(localeOf(lang), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</Text>
        </Reveal>

        <Reveal index={1} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
          <View style={styles.monthHead}>
            <Text style={[styles.monthName, { color: T.ink }]}>{(HIJRI_MONTHS[lang] || HIJRI_MONTHS.en)[month.month - 1]} {month.year}</Text>
            <Text style={[styles.fastCount, { color: T.muted }]}>{t('fasts_this_month', { n: fastedThisMonth })}</Text>
          </View>
          <View style={styles.weekRow}>
            {weekdays.map((w, i) => <Text key={i} style={[styles.weekday, { color: T.muted }]}>{w}</Text>)}
          </View>
          <View style={styles.grid}>
            {Array.from({ length: lead }).map((_, i) => <View key={`b${i}`} style={styles.cell} />)}
            {month.days.map(d => {
              const h = { year: month.year, month: month.month, day: d.hijriDay };
              const isToday = d.hijriDay === todayH.day;
              const fasted = hasFasted(fasts, h);
              const white = isWhiteDay(h);
              const monThu = [1, 4].includes(d.date.getDay());
              return (
                <Touchable key={d.hijriDay} onPress={() => onDay(d)} scaleTo={0.85} activeOpacity={d.date > today ? 1 : 0.8} style={styles.cell}>
                  <View style={[
                    styles.dayBox,
                    white && { backgroundColor: T.accent + '1A' },
                    isToday && { borderColor: T.accent, borderWidth: 1.5 },
                    fasted && { backgroundColor: T.accent },
                  ]}>
                    <Text style={[styles.dayNum, { color: fasted ? '#fff' : T.ink }]}>{d.hijriDay}</Text>
                    <Text style={[styles.dayGreg, { color: fasted ? 'rgba(255,255,255,0.8)' : T.muted }]}>{d.date.getDate()}</Text>
                    {monThu && !fasted && <View style={[styles.dot, { backgroundColor: T.accentDeep }]} />}
                  </View>
                </Touchable>
              );
            })}
          </View>
          <View style={styles.legend}>
            <Legend color={T.accent} label={t('fasted')} T={T} />
            <Legend color={T.accent + '33'} label={t('white_days')} T={T} />
            <Legend color={T.accentDeep} label={t('mon_thu')} T={T} dot />
          </View>
          <Text style={[styles.tip, { color: T.muted }]}>{t('tap_to_log_fast')}</Text>
        </Reveal>

        <Reveal index={2}>
          <Text style={[styles.section, { color: T.ink }]}>{t('upcoming_events')}</Text>
        </Reveal>
        {events.map((e, i) => (
          <Reveal key={e.key} index={3 + i} style={[styles.event, { borderBottomColor: T.hairline }]}>
            <View style={[styles.eventIcon, { backgroundColor: T.accent + '1F' }]}>
              <Ionicons name={e.icon} size={18} color={T.accentDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eventName, { color: T.ink }]}>{t(`ev_${e.key}`)}</Text>
              <Text style={[styles.eventDate, { color: T.muted }]}>
                {e.date.toLocaleDateString(localeOf(lang), { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
              </Text>
            </View>
            <Text style={[styles.eventIn, { color: e.inDays === 0 ? T.accent : T.ink }]}>
              {e.inDays === 0 ? t('today') : t('in_days', { n: e.inDays })}
            </Text>
          </Reveal>
        ))}
        <Text style={[styles.note, { color: T.subtle }]}>{t('calendar_note')}</Text>
      </ScrollView>
    </Page>
  );
}

function Legend({ color, label, T, dot }) {
  return (
    <View style={styles.legendItem}>
      <View style={dot ? [styles.dot, { backgroundColor: color, position: 'relative', bottom: 0 }] : [styles.legendSwatch, { backgroundColor: color }]} />
      <Text style={{ color: T.muted, fontSize: 11 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 22, paddingBottom: 60 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, fontFamily: FONTS.serifItalic, marginTop: 16 },
  today: { fontSize: 20, fontFamily: FONTS.arabic, marginTop: 4 },
  sub: { fontSize: 13, marginTop: 2 },
  card: { borderRadius: 22, borderWidth: 1, padding: 14, marginTop: 20 },
  monthHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10, paddingHorizontal: 4 },
  monthName: { fontSize: 17, fontWeight: '700' },
  fastCount: { fontSize: 12 },
  weekRow: { flexDirection: 'row' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, fontWeight: '700', marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, padding: 3 },
  dayBox: { aspectRatio: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontSize: 14, fontWeight: '700' },
  dayGreg: { fontSize: 9 },
  dot: { position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12, paddingHorizontal: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 12, height: 12, borderRadius: 4 },
  tip: { fontSize: 11, marginTop: 10, paddingHorizontal: 4 },
  section: { fontSize: 20, fontFamily: FONTS.serifItalic, marginTop: 28, marginBottom: 6 },
  event: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1 },
  eventIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  eventName: { fontSize: 15, fontWeight: '600' },
  eventDate: { fontSize: 12, marginTop: 2 },
  eventIn: { fontSize: 13, fontWeight: '700' },
  note: { fontSize: 11, marginTop: 18, lineHeight: 16 },
});
