import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert, Modal, Dimensions, AppState, Switch, Platform } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Touchable, Reveal } from '../components/motion';
import * as Haptics from 'expo-haptics';
import { Page } from '../theme';

import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { NotificationService, getReminderPrefs, saveReminderPrefs, remindersAvailable } from '../notificationService';
import AppOnlyNote from '../components/AppOnlyNote';
import { useLanguage } from '../context/LanguageContext';
import { computePrayerTimes, METHODS, DEFAULT_SETTINGS } from '../prayer/times';
import { getPlace, getPrayerSettings, savePrayerSettings, placeFromGPS } from '../prayer/settings';
import { resolveSettings, methodForCountry, countryCodeOf } from '../prayer/methods';
import { toHijri, formatHijri } from '../prayer/hijri';
import { FONTS } from '../fonts';
import { updatePrayerWidget } from '../widgets';
import BackgroundWorkCard from '../components/BackgroundWorkCard';
import { canScheduleExactAlarms, openExactAlarmSettings } from '../../modules/exact-alarms';
import { useFocusRefresh } from '../utils/hooks';
import PrayerAdjustSheet, { MAX_ADJUST } from '../components/PrayerAdjustSheet';
import AdhanDua from '../components/AdhanDua';
import { playAdhan } from '../prayer/adhanPlayer';
import { adhanIsFresh } from '../prayer/sound';
import { hasDeed, toggleDeed, prayerStreak, lastWeek } from '../prayer/deeds';
import { getDeeds, saveDeeds } from '../prayer/deedsStore';
import { getSeasonCalendar, refreshSeasonCalendar } from '../prayer/seasonStore';
import { devLog } from '../utils/devLog';

const SHEET_MAX = Dimensions.get('window').height * 0.75;

export default function PrayerTimesScreen({ T, navigation, route }) {
  const { t, lang } = useLanguage();
  const [place, setPlace] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [prayers, setPrayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAdjust, setShowAdjust] = useState(false);
  // A clock, so "next" and the ticks follow the time while the page stays open.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  // The prayers the user marked as prayed (kept on the phone, prayer/deeds.js).
  const [deeds, setDeeds] = useState({});
  const toggleDeedNow = (key) => {
    Haptics.selectionAsync().catch(() => {});
    setDeeds((log) => {
      const next = toggleDeed(log, new Date(), key);
      saveDeeds(next).catch(() => {});
      return next;
    });
  };
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [sound, setSound] = useState('adhan'); // what plays at prayer time: 'adhan' | 'default'
  const [showDua, setShowDua] = useState(false);
  useEffect(() => {
    getReminderPrefs().then((p) => { setRemindersEnabled(p.adhan); setSound(p.sound === 'default' ? 'default' : 'adhan'); });
  }, []);

  // The full adhan, played in the app (preview, or after opening a prayer notification).
  const [adhanPlaying, setAdhanPlaying] = useState(false);
  const adhanRef = useRef(null);
  const stopAdhan = () => { adhanRef.current?.stop(); adhanRef.current = null; setAdhanPlaying(false); };
  // prayer 'fajr': the Fajr adhan. adhanPlaying holds which one plays (or false).
  const toggleAdhan = async (prayer) => {
    if (adhanRef.current) { stopAdhan(); return; }
    setAdhanPlaying(prayer === 'fajr' ? 'fajr' : 'adhan');
    const ctl = await playAdhan({ prayer, onEnd: () => { if (adhanRef.current === ctl) adhanRef.current = null; setAdhanPlaying(false); } });
    adhanRef.current = ctl;
  };
  useEffect(() => () => adhanRef.current?.stop(), []);
  useEffect(() => navigation.addListener('blur', () => { adhanRef.current?.stop(); adhanRef.current = null; setAdhanPlaying(false); }), [navigation]);

  // Opened from the notification of a prayer that has just begun.
  const adhanPrayer = route?.params?.adhan && adhanIsFresh(route.params.at) ? route.params.adhan : null;
  const dismissAdhanCard = () => { stopAdhan(); navigation.setParams({ adhan: undefined, at: undefined }); };

  const chooseSound = async (choice) => {
    if (choice === sound) return;
    Haptics.selectionAsync().catch(() => {});
    setSound(choice);
    await saveReminderPrefs({ ...(await getReminderPrefs()), sound: choice });
    if (place && remindersEnabled) NotificationService.schedulePrayerNotifications(place, settings, lang);
  };

  // Android 12+: without "Alarms & reminders", a reminder can arrive many
  // minutes late. Ask once it's needed; reschedule when the user comes back
  // from the settings with it granted (alarms already set stay inexact).
  const [exactAlarms, setExactAlarms] = useState(canScheduleExactAlarms());
  const latest = React.useRef({});
  latest.current = { place, settings, lang, exactAlarms };
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const ok = canScheduleExactAlarms();
      const { place: where, settings: s, lang: l, exactAlarms: was } = latest.current;
      if (ok && !was && where) NotificationService.schedulePrayerNotifications(where, s, l);
      setExactAlarms(ok);
    });
    return () => sub.remove();
  }, []);

  const toggleReminders = async () => {
    Haptics.selectionAsync();
    const newState = !remindersEnabled;
    if (newState) {
      const granted = await NotificationService.requestPermissions();
      if (!granted) {
        Alert.alert(t('permission_required'), t('enable_notifications'));
        return;
      }
      setRemindersEnabled(true);
      await saveReminderPrefs({ ...(await getReminderPrefs()), adhan: true });
      if (place) await NotificationService.schedulePrayerNotifications(place, settings, lang);
      Alert.alert(t('adhan_reminders'), t('adhan_enabled'));
    } else {
      setRemindersEnabled(false);
      // Only the prayer reminders: review and azkar reminders stay scheduled.
      await saveReminderPrefs({ ...(await getReminderPrefs()), adhan: false });
      await NotificationService.cancelPrayerNotifications();
    }
  };

  // Computed on the phone with adhan-js — works offline, no third-party API.
  const recompute = (where, s) => {
    const list = computePrayerTimes(where, s).map(p => ({ ...p, label: p.nonFard ? t('sunrise') : undefined }));
    setPrayers(list);
    NotificationService.schedulePrayerNotifications(where, s, lang);
  };

  const fetchData = async () => {
    try {
      const where = await getPlace();
      const s = await getPrayerSettings(where);
      setPlace(where);
      setSettings(s);
      recompute(where, s);
      setDeeds(await getDeeds());
    } catch (e) {
      devLog('Error computing prayer times:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusRefresh(() => { fetchData(); });

  // Saves what the user chose; the method/madhab left on "auto" follow the place's country.
  const updateSettings = async (patch) => {
    const saved = { ...settings, ...patch };
    const next = resolveSettings(saved, place, DEFAULT_SETTINGS, await getSeasonCalendar());
    setSettings(next);
    await savePrayerSettings(saved);
    if (place) recompute(place, next);
    updatePrayerWidget(lang);
    Haptics.selectionAsync().catch(() => {});
  };

  const adjust = (key, delta) => {
    const adj = { ...DEFAULT_SETTINGS.adjustments, ...(settings.adjustments || {}) };
    adj[key] = Math.max(-MAX_ADJUST, Math.min(MAX_ADJUST, (adj[key] || 0) + delta));
    updateSettings({ adjustments: adj });
  };
  const resetAdjustments = () => updateSettings({ adjustments: { ...DEFAULT_SETTINGS.adjustments } });

  const useGPS = async () => {
    setLocating(true);
    try {
      const where = await placeFromGPS();
      if (!where) {
        Alert.alert(t('location_denied_title'), t('location_denied_body'));
        return;
      }
      setPlace(where);
      // A new country may mean another default method, and another calendar.
      const next = resolveSettings(settings, where, DEFAULT_SETTINGS, await refreshSeasonCalendar(api, where).catch(() => null));
      setSettings(next);
      recompute(where, next);
      updatePrayerWidget(lang);
      // Keep the profile in sync for Circles / the pulse map.
      if (where.city && where.country) api.updateLocation(where.city, where.country).catch(() => {});
    } catch (e) {
      Alert.alert(t('location_denied_title'), t('location_failed'));
    } finally {
      setLocating(false);
    }
  };

  const hijri = formatHijri(toHijri(now, settings.hijriAdjust || 0), lang);
  // The next obligatory prayer today (none after Isha: tomorrow's Fajr is on the Home screen).
  const nextKey = prayers.find((p) => !p.nonFard && p.at > now)?.key;
  const prayerName = (p) => (lang === 'ar' ? p.ar : p.label || p.en);
  // The italic Latin face clips the first Arabic letter (الفجر read as لفجر).
  const arabicFont = lang === 'ar' ? { fontFamily: FONTS.arabic, fontStyle: 'normal' } : null;
  const adjustedCount = Object.values(settings.adjustments || {}).filter(Boolean).length;

  if (loading) {
    return (
      <Page T={T}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator color={T.accent} />
        </View>
      </Page>
    );
  }

  return (
    <Page T={T} pad={false}>
      <View style={[styles.topBar, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <View>
          <Text style={[styles.topTitle, arabicFont, { color: T.ink }]}>{t('prayer_times')}</Text>
          <Text style={[styles.topArabic, { color: T.muted }]}>مواقيت الصلاة</Text>
        </View>
        <Touchable onPress={() => navigation.navigate('Qibla')} style={[styles.qiblaBtn, { borderColor: T.hairlineStrong }]} accessibilityLabel={t('qibla_compass')}>
          <Ionicons name="compass-outline" size={18} color={T.accentDeep} />
          <Text style={{ color: T.ink, fontWeight: '700', fontSize: 12 }}>{t('qibla')}</Text>
        </Touchable>
      </View>

      {/* Location + method */}
      <View style={styles.locationWrapper}>
        <Touchable onPress={() => setShowSettings(true)} style={[styles.locationBox, { backgroundColor: T.surface, borderColor: T.hairline }]}>
          <Ionicons name={place?.isDefault ? 'location-outline' : 'location'} size={15} color={T.ink} />
          <Text style={[styles.locationText, { color: T.ink }]} numberOfLines={1}>
            {place?.city || t('unknown_place')}{place?.country ? `, ${place.country}` : ''}
          </Text>
          <Text style={[styles.methodText, { color: T.muted }]} numberOfLines={1}>{METHODS[settings.method]}</Text>
          <Ionicons name="options-outline" size={15} color={T.accentDeep} />
        </Touchable>
        {place?.isDefault && (
          <Touchable onPress={useGPS} style={styles.gpsHint}>
            <Text style={{ color: T.accentDeep, fontSize: 12, fontWeight: '600' }}>{t('set_my_location')}</Text>
          </Touchable>
        )}
      </View>

      {/* Date */}
      <View style={styles.dateRow}>
        <View>
          <Text style={[styles.dateText, arabicFont, { color: T.ink }]}>
            {new Date().toLocaleDateString(lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </Text>
          <Touchable onPress={() => navigation?.navigate('Calendar')}>
            <Text style={[styles.hijriText, { color: T.accentDeep, textDecorationLine: 'underline' }]}>{hijri}</Text>
          </Touchable>
        </View>
        <Touchable onPress={useGPS} disabled={locating} style={[styles.todayBtn, { borderColor: T.hairlineStrong }]}>
          {locating
            ? <ActivityIndicator size="small" color={T.accent} />
            : <Text style={[styles.todayText, { color: T.ink }]}>{t('my_location')}</Text>}
        </Touchable>
      </View>

      {/* Adjust the times: kept in sight, not buried in the settings */}
      <View style={styles.adjustWrapper}>
        <Touchable
          onPress={() => setShowAdjust(true)}
          style={[styles.adjustBtn, { backgroundColor: T.surface, borderColor: adjustedCount ? T.accent : T.hairlineStrong }]}
          accessibilityRole="button"
          accessibilityLabel={t('adjust_times_btn')}
          accessibilityHint={t('adjust_times_sub')}
        >
          <View style={[styles.adjustIcon, { backgroundColor: T.accent + '22' }]}>
            <Ionicons name="time-outline" size={20} color={T.accentDeep} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.adjustTitle, { color: T.ink }]}>{t('adjust_times_btn')}</Text>
            <Text style={[styles.adjustSub, { color: T.muted }]}>
              {adjustedCount ? t('adjust_count', { n: adjustedCount }) : t('adjust_times_sub')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={T.muted} />
        </Touchable>
      </View>

      {/* The prayer that has just begun (opened from its notification) */}
      {!!adhanPrayer && (() => {
        const p = prayers.find((x) => x.key === adhanPrayer);
        return (
          <View style={[styles.adhanNow, { backgroundColor: T.accent + '1f', borderColor: T.accent }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.adhanNowTitle, { color: T.ink }]} accessibilityRole="header">
                {t('adhan_now', { p: p ? prayerName(p) : adhanPrayer })}
              </Text>
              <Touchable onPress={() => toggleAdhan(adhanPrayer)} style={[styles.adhanNowBtn, { backgroundColor: T.accent }]} accessibilityRole="button">
                <Ionicons name={adhanPlaying ? 'stop' : 'play'} size={16} color={T.dark ? '#1a1a1a' : '#fff'} />
                <Text style={{ color: T.dark ? '#1a1a1a' : '#fff', fontWeight: '700' }}>{adhanPlaying ? t('adhan_stop') : t('adhan_play_full')}</Text>
              </Touchable>
              <AdhanDua T={T} />
            </View>
            <Touchable onPress={dismissAdhanCard} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('adhan_dismiss')}>
              <Ionicons name="close" size={22} color={T.muted} />
            </Touchable>
          </View>
        );
      })()}

      {/* Times */}
      <View style={styles.list}>
        {prayers.map((p, i) => {
          const isPast = p.at <= now;
          const isNext = p.key === nextKey;
          const delta = settings.adjustments?.[p.key] || 0;
          const status = isNext ? t('prayer_next') : isPast ? t('prayer_passed_a11y') : '';
          return (
            <Reveal
              key={p.key}
              index={i}
              delay={60}
              style={[
                styles.item,
                i < prayers.length - 1 && !isNext && { borderBottomColor: T.hairline },
                isNext && [styles.itemNext, { backgroundColor: T.surface, borderColor: T.accent }],
                p.nonFard && { opacity: 0.65 },
              ]}
            >
              <View
                style={styles.itemInner}
                accessible
                accessibilityLabel={[prayerName(p), lang !== 'ar' ? p.ar : null, p.t, delta ? t('adjusted_badge', { v: `${delta > 0 ? '+' : ''}${delta}` }) : null, status].filter(Boolean).join(', ')}
              >
                <View style={[styles.iconBox, { backgroundColor: isNext ? T.accent + '2a' : (T.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)') }]}>
                  <Ionicons name={p.icon} size={20} color={T.accentDeep} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameArRow}>
                    <Text style={[styles.nameEn, arabicFont, { color: T.ink }]}>{prayerName(p)}</Text>
                    {lang !== 'ar' && <Text style={[styles.nameAr, { color: T.muted }]}>{p.ar}</Text>}
                  </View>
                  {(isNext || !!delta) && (
                    <View style={styles.tags}>
                      {isNext && <Text style={[styles.tag, { color: T.dark ? '#1a1a1a' : '#fff', backgroundColor: T.accent }]}>{t('prayer_next')}</Text>}
                      {!!delta && <Text style={[styles.tag, { color: T.accentDeep, borderColor: T.accent, borderWidth: 1 }]}>{t('adjusted_badge', { v: `${delta > 0 ? '+' : ''}${delta}` })}</Text>}
                    </View>
                  )}
                </View>
                <Text style={[styles.timeText, { color: isPast && !isNext ? T.muted : T.ink }, isNext && { fontWeight: '700' }]}>{p.t}</Text>
                {!p.nonFard && (() => {
                  const prayed = hasDeed(deeds, now, p.key);
                  const excused = hasDeed(deeds, now, 'excused');
                  if (!isPast || excused) return <View style={styles.prayedBtn} />;
                  return (
                    <Touchable
                      onPress={() => toggleDeedNow(p.key)}
                      hitSlop={8}
                      style={[styles.prayedBtn, { borderColor: prayed ? T.accent : T.hairlineStrong, backgroundColor: prayed ? T.accent : 'transparent' }]}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: prayed }}
                      accessibilityLabel={t('prayed_a11y', { p: prayerName(p) })}
                    >
                      <Ionicons name="checkmark" size={16} color={prayed ? '#fff' : T.subtle} />
                    </Touchable>
                  );
                })()}
              </View>
            </Reveal>
          );
        })}
      </View>

      {/* The week of prayers (what the user ticked above) */}
      {(() => {
        const week = lastWeek(deeds, now);
        const streak = prayerStreak(deeds, now);
        const excused = hasDeed(deeds, now, 'excused');
        const localeOf = lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US';
        return (
          <View style={[styles.weekCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <View style={styles.adhanRow}>
              <Ionicons name="checkmark-done-outline" size={20} color={T.accentDeep} />
              <Text style={[styles.adhanTitle, { color: T.ink }]}>{t('prayer_tracker')}</Text>
              {streak > 0 && <Text style={{ color: T.accentDeep, fontWeight: '800' }}>{t('prayer_streak', { n: streak })}</Text>}
            </View>
            <View style={styles.weekRow}>
              {week.map((d) => (
                <View key={d.date.toDateString()} style={styles.weekDay} accessible accessibilityLabel={`${d.date.toLocaleDateString(localeOf, { weekday: 'long' })}: ${d.excused ? t('prayer_excused') : `${d.prayed}/5`}`}>
                  <View style={[styles.weekBarTrack, { backgroundColor: T.hairline }]}>
                    <View style={[styles.weekBar, { height: `${(d.excused ? 100 : d.prayed * 20)}%`, backgroundColor: d.excused ? T.hairlineStrong : T.accent }]} />
                  </View>
                  <Text style={{ color: T.muted, fontSize: 11, marginTop: 4 }}>{d.date.toLocaleDateString(localeOf, { weekday: 'narrow' })}</Text>
                </View>
              ))}
            </View>
            <Touchable onPress={() => toggleDeedNow('excused')} style={styles.excusedRow} accessibilityRole="switch" accessibilityState={{ checked: excused }}>
              <Ionicons name={excused ? 'pause-circle' : 'pause-circle-outline'} size={18} color={excused ? T.accentDeep : T.muted} />
              <Text style={{ color: excused ? T.accentDeep : T.muted, fontSize: 13, fontWeight: '600', flex: 1 }}>{excused ? t('prayer_excused_on') : t('prayer_excused_off')}</Text>
            </Touchable>
          </View>
        );
      })()}

      {remindersAvailable && remindersEnabled && !exactAlarms && (
        <View style={[styles.exactBox, { backgroundColor: T.surface, borderColor: T.accent + '55' }]}>
          <Ionicons name="alarm-outline" size={18} color={T.accentDeep} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: T.ink, fontWeight: '700', fontSize: 13 }}>{t('exact_alarms_title')}</Text>
            <Text style={{ color: T.muted, fontSize: 12, marginTop: 2, lineHeight: 17 }}>{t('exact_alarms_body')}</Text>
          </View>
          <Touchable onPress={openExactAlarmSettings} style={[styles.exactBtn, { backgroundColor: T.accent }]} accessibilityRole="button">
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{t('exact_alarms_allow')}</Text>
          </Touchable>
        </View>
      )}

      <BackgroundWorkCard T={T} t={t} />

      {/* Adhan at prayer time: on/off, the sound, and a preview */}
      {!remindersAvailable ? (
        <AppOnlyNote T={T} title={t('adhan_title')} icon="notifications-outline" style={{ marginHorizontal: 22, marginTop: 18 }} />
      ) : (
      <View style={[styles.adhanCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
        <View style={styles.adhanRow}>
          <Ionicons name={remindersEnabled ? 'notifications' : 'notifications-off-outline'} size={20} color={T.accentDeep} />
          <Text style={[styles.adhanTitle, { color: T.ink }]}>{t('adhan_title')}</Text>
          <Switch
            value={remindersEnabled}
            onValueChange={toggleReminders}
            trackColor={{ true: T.accent, false: T.hairlineStrong }}
            thumbColor="#fff"
            accessibilityLabel={t('adhan_title')}
          />
        </View>
        {remindersEnabled && (
          <>
            <Text style={[styles.sheetLabel, { color: T.muted, marginTop: 14 }]}>{t('adhan_sound')}</Text>
            <View style={styles.segment} accessibilityRole="radiogroup">
              {[['adhan', t('adhan_sound_adhan'), 'musical-notes'], ['default', t('adhan_sound_default'), 'notifications-outline']].map(([k, label, icon]) => (
                <Touchable
                  key={k}
                  onPress={() => chooseSound(k)}
                  style={[styles.segmentBtn, styles.segmentRow, { borderColor: T.hairlineStrong }, sound === k && { backgroundColor: T.accent, borderColor: T.accent }]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: sound === k }}
                >
                  <Ionicons name={icon} size={16} color={sound === k ? '#fff' : T.ink} />
                  <Text style={{ color: sound === k ? '#fff' : T.ink, fontWeight: '700', fontSize: 14 }}>{label}</Text>
                </Touchable>
              ))}
            </View>
            {sound === 'adhan' && (
              <>
                {[['adhan', t('adhan_listen')], ['fajr', t('adhan_listen_fajr')]].map(([which, label]) => (
                  <Touchable key={which} onPress={() => toggleAdhan(which)} disabled={!!adhanPlaying && adhanPlaying !== which}
                    style={[styles.listenBtn, { borderColor: T.hairlineStrong }, !!adhanPlaying && adhanPlaying !== which && { opacity: 0.4 }]} accessibilityRole="button">
                    <Ionicons name={adhanPlaying === which ? 'stop-circle' : 'play-circle'} size={22} color={T.accentDeep} />
                    <Text style={{ color: T.ink, fontWeight: '600', fontSize: 14 }}>{adhanPlaying === which ? t('adhan_stop') : label}</Text>
                  </Touchable>
                ))}
                <Text style={[styles.adhanNote, { color: T.muted }]}>{t('adhan_credit')}</Text>
                {Platform.OS === 'ios' && <Text style={[styles.adhanNote, { color: T.muted }]}>{t('adhan_ios_note')}</Text>}
              </>
            )}
            <Touchable onPress={() => setShowDua((v) => !v)} style={[styles.listenBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityState={{ expanded: showDua }}>
              <Ionicons name="hand-left-outline" size={18} color={T.accentDeep} />
              <Text style={{ color: T.ink, fontWeight: '600', fontSize: 14 }}>{t('adhan_dua_title')}</Text>
              <Ionicons name={showDua ? 'chevron-up' : 'chevron-down'} size={16} color={T.muted} />
            </Touchable>
            {showDua && <AdhanDua T={T} />}
          </>
        )}
      </View>
      )}
      <View style={{ height: 40 }} />

      {/* Calculation settings */}
      <Modal visible={showSettings} transparent animationType="fade" onRequestClose={() => setShowSettings(false)}>
        <Touchable activeOpacity={1} style={styles.overlay} onPress={() => setShowSettings(false)}>
          <Animated.View entering={SlideInDown.springify().damping(20)} style={[styles.sheet, { backgroundColor: T.page }]}>
            <Touchable activeOpacity={1} onPress={() => {}}>
              <ScrollView style={{ maxHeight: SHEET_MAX }} showsVerticalScrollIndicator={false}>
              <Text style={[styles.sheetTitle, { color: T.ink }]}>{t('calculation_settings')}</Text>

              <Text style={[styles.sheetLabel, { color: T.muted }]}>{t('asr_madhab')}</Text>
              <View style={styles.segment}>
                {[['shafi', t('madhab_shafi')], ['hanafi', t('madhab_hanafi')]].map(([k, label]) => (
                  <Touchable key={k} onPress={() => updateSettings({ madhab: k, madhabSource: 'user' })}
                    style={[styles.segmentBtn, { borderColor: T.hairlineStrong }, settings.madhab === k && { backgroundColor: T.accent, borderColor: T.accent }]}>
                    <Text style={{ color: settings.madhab === k ? '#fff' : T.ink, fontWeight: '600', fontSize: 13 }}>{label}</Text>
                  </Touchable>
                ))}
              </View>

              <Text style={[styles.sheetLabel, { color: T.muted }]}>{t('hijri_adjust')}</Text>
              <View style={styles.stepper}>
                <Touchable onPress={() => updateSettings({ hijriAdjust: Math.max(-2, (settings.hijriAdjust || 0) - 1), hijriSource: 'user' })} style={[styles.stepBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('remove_a11y')}>
                  <Ionicons name="remove" size={18} color={T.ink} />
                </Touchable>
                <Text style={{ color: T.ink, fontWeight: '700', minWidth: 48, textAlign: 'center' }}>
                  {(settings.hijriAdjust || 0) > 0 ? '+' : ''}{settings.hijriAdjust || 0}
                </Text>
                <Touchable onPress={() => updateSettings({ hijriAdjust: Math.min(2, (settings.hijriAdjust || 0) + 1), hijriSource: 'user' })} style={[styles.stepBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('add_a11y')}>
                  <Ionicons name="add" size={18} color={T.ink} />
                </Touchable>
                <Text style={{ color: T.muted, fontSize: 12, flex: 1, marginLeft: 10 }}>{hijri}</Text>
              </View>
              <Touchable onPress={() => updateSettings({ hijriSource: 'auto', hijriAdjust: 0 })} style={[styles.methodRow, { borderBottomColor: T.hairline }]} accessibilityRole="radio" accessibilityState={{ checked: settings.hijriSource !== 'user' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: T.ink, fontWeight: '600' }}>{t('hijri_auto')}</Text>
                  <Text style={{ color: T.muted, fontSize: 12, marginTop: 2 }}>{t('hijri_auto_sub')}</Text>
                </View>
                {settings.hijriSource !== 'user' && <Ionicons name="checkmark-circle" size={18} color={T.accent} />}
              </Touchable>

              <Text style={[styles.sheetLabel, { color: T.muted }]}>{t('calculation_method')}</Text>
              <View>
                <Touchable onPress={() => updateSettings({ methodSource: 'auto', madhabSource: 'auto' })} style={[styles.methodRow, { borderBottomColor: T.hairline }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: T.ink, fontWeight: '600' }}>{t('method_auto')}</Text>
                    <Text style={{ color: T.muted, fontSize: 12, marginTop: 2 }}>{METHODS[methodForCountry(countryCodeOf(place))]}</Text>
                  </View>
                  {settings.methodSource !== 'user' && <Ionicons name="checkmark-circle" size={18} color={T.accent} />}
                </Touchable>
                {Object.entries(METHODS).map(([k, label]) => (
                  <Touchable key={k} onPress={() => updateSettings({ method: k, methodSource: 'user' })} style={[styles.methodRow, { borderBottomColor: T.hairline }]}>
                    <Text style={{ color: T.ink, flex: 1 }}>{label}</Text>
                    {settings.methodSource === 'user' && settings.method === k && <Ionicons name="checkmark-circle" size={18} color={T.accent} />}
                  </Touchable>
                ))}
              </View>

              <Touchable onPress={() => { setShowSettings(false); setShowAdjust(true); }} style={[styles.listenBtn, { borderColor: T.hairlineStrong, marginTop: 20 }]} accessibilityRole="button">
                <Ionicons name="time-outline" size={20} color={T.accentDeep} />
                <Text style={{ color: T.ink, fontWeight: '600', fontSize: 14 }}>{t('adjust_times_btn')}</Text>
              </Touchable>
              </ScrollView>
            </Touchable>
          </Animated.View>
        </Touchable>
      </Modal>

      <PrayerAdjustSheet
        visible={showAdjust}
        onClose={() => setShowAdjust(false)}
        T={T}
        t={t}
        lang={lang}
        place={place}
        settings={settings}
        onAdjust={adjust}
        onReset={resetAdjustments}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  gpsHint: { paddingTop: 8, paddingLeft: 4 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 36 },
  sheetTitle: { fontSize: 20, fontWeight: '700', marginBottom: 6 },
  sheetLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 18, marginBottom: 8 },
  segment: { flexDirection: 'row', gap: 10 },
  segmentBtn: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  methodRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  qiblaBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  exactBox: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 22, marginBottom: 10, padding: 12, borderRadius: 14, borderWidth: 1 },
  exactBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  topBar: {
    paddingHorizontal: 22,
    paddingTop: 56,
    marginBottom: 10,
  },
  topTitle: {
    fontSize: 28,
    fontFamily: FONTS.serifItalic,
  },
  topArabic: {
    fontSize: 16,
    fontFamily: FONTS.arabic,
    marginTop: -4,
  },
  locationWrapper: {
    paddingHorizontal: 22,
  },
  locationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  locationText: {
    flex: 1,
    fontSize: 13,
  },
  methodText: {
    fontSize: 11,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    marginTop: 20,
  },
  dateText: {
    fontSize: 22,
    fontFamily: FONTS.serifItalic,
  },
  hijriText: {
    fontSize: 12,
    marginTop: 2,
  },
  todayBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  todayText: {
    fontSize: 12,
  },
  list: {
    paddingHorizontal: 16,
    marginTop: 12,
  },
  item: {
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'transparent',
  },
  itemNext: { borderWidth: 1.5, borderRadius: 16, marginVertical: 4, paddingHorizontal: 10 },
  itemInner: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 14, minHeight: 64 },
  tags: { flexDirection: 'row', gap: 6, marginTop: 4 },
  tag: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  adjustWrapper: { paddingHorizontal: 22, marginTop: 16 },
  adjustBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: 16, padding: 14, minHeight: 64 },
  adjustIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  adjustTitle: { fontSize: 16, fontWeight: '700' },
  adjustSub: { fontSize: 13, marginTop: 2 },
  adhanNow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginHorizontal: 22, marginTop: 14, padding: 16, borderRadius: 16, borderWidth: 1.5 },
  adhanNowTitle: { fontSize: 18, fontWeight: '700' },
  adhanNowBtn: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, marginTop: 10, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  adhanCard: { marginHorizontal: 22, marginTop: 18, padding: 16, borderRadius: 16, borderWidth: 1 },
  prayedBtn: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginLeft: 8, borderColor: 'transparent' },
  weekCard: { marginHorizontal: 22, marginTop: 14, marginBottom: 6, padding: 16, borderRadius: 16, borderWidth: 1 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  weekDay: { alignItems: 'center', flex: 1 },
  weekBarTrack: { width: 10, height: 44, borderRadius: 5, overflow: 'hidden', justifyContent: 'flex-end' },
  weekBar: { width: '100%', borderRadius: 5 },
  excusedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, minHeight: 36 },
  adhanRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  adhanTitle: { flex: 1, fontSize: 16, fontWeight: '700' },
  segmentRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, minHeight: 48 },
  listenBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, borderWidth: 1, borderRadius: 14, paddingVertical: 12, minHeight: 48 },
  adhanNote: { fontSize: 12, lineHeight: 17, marginTop: 8 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameArRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  nameEn: {
    fontSize: 20,
    fontFamily: FONTS.serifItalic,
  },
  nameAr: {
    fontSize: 15,
    fontFamily: FONTS.arabic,
  },
  timeText: {
    fontSize: 22,
    fontFamily: FONTS.serifItalic,
  },
});
