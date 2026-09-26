import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Touchable, Reveal, Pulse } from './motion';
import { IslamicPattern } from './IslamicDesign';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { toHijri, nextGregorianFor } from '../prayer/hijri';
import { getFasts, toggleFast, hasFasted } from '../prayer/fasting';

const fmtDuration = (ms) => {
  const m = Math.max(0, Math.round(ms / 60000));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};

/**
 * Shown on Home during Ramadan (iftar / suhoor countdown, fasting log) and in
 * the 30 days before it (countdown). Hidden the rest of the year.
 * `times`: today's rows from computePrayerTimes; `tomorrowFajr`: Date.
 */
export default function RamadanCard({ T, navigation, times, tomorrowFajr, hijriAdjust = 0, index = 2 }) {
  const { t } = useLanguage();
  const [now, setNow] = useState(new Date());
  const [fasts, setFasts] = useState(new Set());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    getFasts().then(setFasts);
    return () => clearInterval(id);
  }, []);

  const h = toHijri(now, hijriAdjust);
  const inRamadan = h.month === 9;

  if (!inRamadan) {
    const start = nextGregorianFor(9, 1, now, hijriAdjust);
    const days = start ? Math.round((start - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000) : null;
    if (days === null || days > 30) return null;
    return (
      <Reveal index={index} style={styles.wrap}>
        <Touchable onPress={() => navigation.navigate('Calendar')} style={[styles.soon, { backgroundColor: T.surface, borderColor: T.hairline }]}>
          <Ionicons name="moon" size={20} color={T.accent} />
          <Text style={[styles.soonText, { color: T.ink }]}>{t('ramadan_in_days', { n: days })}</Text>
          <Ionicons name="chevron-forward" size={16} color={T.muted} />
        </Touchable>
      </Reveal>
    );
  }

  const fajr = times?.find(p => p.key === 'fajr')?.at;
  const maghrib = times?.find(p => p.key === 'maghrib')?.at;
  // Between Fajr and Maghrib: counting down to iftar; otherwise to the end of suhoor.
  const fasting = fajr && maghrib && now >= fajr && now < maghrib;
  const target = fasting ? maghrib : (now < fajr ? fajr : tomorrowFajr);
  const fastedToday = hasFasted(fasts, h);

  const toggle = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setFasts(await toggleFast(h));
  };

  return (
    <Reveal index={index} style={styles.wrap}>
      <LinearGradient colors={['#0F2A24', '#1F4D40']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        <IslamicPattern color="#E6C17A" opacity={0.08} size={44} />
        <View style={styles.row}>
          <Pulse to={1.1} duration={1600}><Ionicons name="moon" size={22} color="#E6C17A" /></Pulse>
          <Text style={styles.label}>{t('ramadan_day', { n: h.day })}</Text>
          <Text style={styles.ar}>رمضان كريم</Text>
        </View>
        {target && (
          <>
            <Text style={styles.countLabel}>{fasting ? t('until_iftar') : t('until_suhoor_ends')}</Text>
            <Text style={styles.count}>{fmtDuration(target - now)}</Text>
            <Text style={styles.times}>
              {t('suhoor')} {times?.find(p => p.key === 'fajr')?.t}  ·  {t('iftar')} {times?.find(p => p.key === 'maghrib')?.t}
            </Text>
          </>
        )}
        <View style={styles.actions}>
          <Touchable haptic onPress={toggle} style={[styles.btn, fastedToday && { backgroundColor: '#E6C17A' }]}>
            <Ionicons name={fastedToday ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={fastedToday ? '#0F2A24' : '#fff'} />
            <Text style={[styles.btnText, fastedToday && { color: '#0F2A24' }]}>{t('fasting_today')}</Text>
          </Touchable>
          <Touchable onPress={() => navigation.navigate('Calendar')} style={styles.btn}>
            <Ionicons name="calendar-outline" size={16} color="#fff" />
            <Text style={styles.btnText}>{t('calendar')}</Text>
          </Touchable>
        </View>
      </LinearGradient>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 22, marginTop: 12 },
  card: { borderRadius: 22, padding: 18, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { color: '#fff', fontWeight: '800', fontSize: 14, letterSpacing: 0.5, flex: 1 },
  ar: { color: '#E6C17A', fontFamily: FONTS.arabic, fontSize: 18 },
  countLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 14, textTransform: 'uppercase' },
  count: { color: '#fff', fontSize: 36, fontWeight: '800', marginTop: 2 },
  times: { color: 'rgba(255,255,255,0.75)', fontSize: 13, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', paddingHorizontal: 12, paddingVertical: 9 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: 1, padding: 16 },
  soonText: { flex: 1, fontSize: 15, fontWeight: '600' },
});
