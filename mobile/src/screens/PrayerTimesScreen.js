import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Platform, ScrollView, ActivityIndicator, Alert, Modal } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Touchable, Reveal } from '../components/motion';
import * as Haptics from 'expo-haptics';
import { Page } from '../theme';

import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import { NotificationService } from '../notificationService';
import { useLanguage } from '../context/LanguageContext';
import { getReminderPrefs, saveReminderPrefs } from '../notificationService';
import { computePrayerTimes, METHODS, DEFAULT_SETTINGS } from '../prayer/times';
import { getPlace, getPrayerSettings, savePrayerSettings, placeFromGPS } from '../prayer/settings';
import { toHijri, formatHijri } from '../prayer/hijri';

// The notification service expects { name, ar, time }; this screen's rows also
// include Sunrise, which isn't a prayer to be called to.
const toSchedule = (list) => list.filter(p => !p.nonFard).map(p => ({ name: p.en, ar: p.ar, time: p.t }));

export default function PrayerTimesScreen({ T }) {
  const { t, lang } = useLanguage();
  const [place, setPlace] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [prayers, setPrayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  useEffect(() => { getReminderPrefs().then(p => setRemindersEnabled(p.adhan)); }, []);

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
      if (prayers.length > 0) {
        await NotificationService.schedulePrayerNotifications(toSchedule(prayers), lang);
      }
      Alert.alert(t('adhan_reminders'), t('adhan_enabled'));
    } else {
      setRemindersEnabled(false);
      // Only the prayer reminders: review and azkar reminders stay scheduled.
      await saveReminderPrefs({ ...(await getReminderPrefs()), adhan: false });
      await NotificationService.schedulePrayerNotifications([], lang);
    }
  };

  // Computed on the phone with adhan-js — works offline, no third-party API.
  const recompute = (where, s) => {
    const list = computePrayerTimes(where, s).map(p => ({ ...p, label: p.nonFard ? t('sunrise') : undefined }));
    setPrayers(list);
    NotificationService.schedulePrayerNotifications(toSchedule(list), lang);
  };

  const fetchData = async () => {
    try {
      const [where, s] = await Promise.all([getPlace(), getPrayerSettings()]);
      setPlace(where);
      setSettings(s);
      recompute(where, s);
    } catch (e) {
      console.log('Error computing prayer times:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const updateSettings = async (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    await savePrayerSettings(next);
    if (place) recompute(place, next);
    Haptics.selectionAsync().catch(() => {});
  };

  const useGPS = async () => {
    setLocating(true);
    try {
      const where = await placeFromGPS();
      if (!where) {
        Alert.alert(t('location_denied_title'), t('location_denied_body'));
        return;
      }
      setPlace(where);
      recompute(where, settings);
      // Keep the profile in sync for Circles / the pulse map.
      if (where.city && where.country) api.updateLocation(where.city, where.country).catch(() => {});
    } catch (e) {
      Alert.alert(t('location_denied_title'), t('location_failed'));
    } finally {
      setLocating(false);
    }
  };

  const hijri = formatHijri(toHijri(new Date(), settings.hijriAdjust || 0), lang);
  const nowMins = new Date().getHours() * 60 + new Date().getMinutes();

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
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.topTitle, { color: T.ink }]}>{t('prayer_times')}</Text>
          <Text style={[styles.topArabic, { color: T.muted }]}>مواقيت الصلاة</Text>
        </View>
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
          <Text style={[styles.dateText, { color: T.ink }]}>
            {new Date().toLocaleDateString(lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </Text>
          <Text style={[styles.hijriText, { color: T.muted }]}>{hijri}</Text>
        </View>
        <Touchable onPress={useGPS} disabled={locating} style={[styles.todayBtn, { borderColor: T.hairlineStrong }]}>
          {locating
            ? <ActivityIndicator size="small" color={T.accent} />
            : <Text style={[styles.todayText, { color: T.ink }]}>{t('my_location')}</Text>}
        </Touchable>
      </View>

      {/* Times List */}
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {prayers.map((p, i) => {
          const [h, m] = p.t.split(':').map(Number);
          const isPast = nowMins > (h * 60 + m);
          return (
            <Reveal key={p.en} index={i} delay={60} style={[styles.item, i < prayers.length - 1 && { borderBottomColor: T.hairline }, p.nonFard && { opacity: 0.6 }]}>
              <View style={[styles.iconBox, { backgroundColor: (T.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)') }]}>
                <Ionicons name={p.icon} size={20} color={T.accentDeep} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameArRow}>
                  <Text style={[styles.nameEn, { color: T.ink, fontWeight: '500' }]}>{p.label || p.en}</Text>
                  <Text style={[styles.nameAr, { color: T.muted }]}>{p.ar}</Text>
                </View>
              </View>
              <Text style={[styles.timeText, { color: T.ink, fontWeight: '400' }]}>{p.t}</Text>
              {isPast && (
                <Ionicons name="checkmark" size={14} color={T.muted} style={{ marginLeft: 8 }} />
              )}
            </Reveal>
          );
        })}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Reminder Bar */}
      <View style={styles.reminderWrapper}>
        <Touchable
          onPress={toggleReminders}
          activeOpacity={0.8}
          style={[styles.reminderBox, { backgroundColor: T.surface, borderColor: T.hairline }]}
        >
          <Ionicons name={remindersEnabled ? "notifications-outline" : "notifications-off-outline"} size={16} color={T.ink} />
          <Text style={[styles.reminderText, { color: T.ink }]}>
            {remindersEnabled ? t('adhan_on') : t('adhan_off')}
          </Text>
          <Text style={[styles.onLabel, { color: remindersEnabled ? T.accent : T.muted }]}>
            {remindersEnabled ? t('on_caps') : t('off_caps')}
          </Text>
        </Touchable>
      </View>

      {/* Calculation settings */}
      <Modal visible={showSettings} transparent animationType="fade" onRequestClose={() => setShowSettings(false)}>
        <Touchable activeOpacity={1} style={styles.overlay} onPress={() => setShowSettings(false)}>
          <Animated.View entering={SlideInDown.springify().damping(20)} style={[styles.sheet, { backgroundColor: T.page }]}>
            <Touchable activeOpacity={1} onPress={() => {}}>
              <Text style={[styles.sheetTitle, { color: T.ink }]}>{t('calculation_settings')}</Text>

              <Text style={[styles.sheetLabel, { color: T.muted }]}>{t('asr_madhab')}</Text>
              <View style={styles.segment}>
                {[['shafi', t('madhab_shafi')], ['hanafi', t('madhab_hanafi')]].map(([k, label]) => (
                  <Touchable key={k} onPress={() => updateSettings({ madhab: k })}
                    style={[styles.segmentBtn, { borderColor: T.hairlineStrong }, settings.madhab === k && { backgroundColor: T.accent, borderColor: T.accent }]}>
                    <Text style={{ color: settings.madhab === k ? '#fff' : T.ink, fontWeight: '600', fontSize: 13 }}>{label}</Text>
                  </Touchable>
                ))}
              </View>

              <Text style={[styles.sheetLabel, { color: T.muted }]}>{t('hijri_adjust')}</Text>
              <View style={styles.stepper}>
                <Touchable onPress={() => updateSettings({ hijriAdjust: Math.max(-2, (settings.hijriAdjust || 0) - 1) })} style={[styles.stepBtn, { borderColor: T.hairlineStrong }]}>
                  <Ionicons name="remove" size={18} color={T.ink} />
                </Touchable>
                <Text style={{ color: T.ink, fontWeight: '700', minWidth: 48, textAlign: 'center' }}>
                  {(settings.hijriAdjust || 0) > 0 ? '+' : ''}{settings.hijriAdjust || 0}
                </Text>
                <Touchable onPress={() => updateSettings({ hijriAdjust: Math.min(2, (settings.hijriAdjust || 0) + 1) })} style={[styles.stepBtn, { borderColor: T.hairlineStrong }]}>
                  <Ionicons name="add" size={18} color={T.ink} />
                </Touchable>
                <Text style={{ color: T.muted, fontSize: 12, flex: 1, marginLeft: 10 }}>{hijri}</Text>
              </View>

              <Text style={[styles.sheetLabel, { color: T.muted }]}>{t('calculation_method')}</Text>
              <ScrollView style={{ maxHeight: 260 }}>
                {Object.entries(METHODS).map(([k, label]) => (
                  <Touchable key={k} onPress={() => updateSettings({ method: k })} style={[styles.methodRow, { borderBottomColor: T.hairline }]}>
                    <Text style={{ color: T.ink, flex: 1 }}>{label}</Text>
                    {settings.method === k && <Ionicons name="checkmark-circle" size={18} color={T.accent} />}
                  </Touchable>
                ))}
              </ScrollView>
            </Touchable>
          </Animated.View>
        </Touchable>
      </Modal>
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
  topBar: {
    paddingHorizontal: 22,
    paddingTop: 56,
    marginBottom: 10,
  },
  topTitle: {
    fontSize: 28,
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
  },
  topArabic: {
    fontSize: 16,
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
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
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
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
    paddingHorizontal: 22,
    marginTop: 16,
    flex: 1,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    gap: 14,
  },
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
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
  },
  nameAr: {
    fontSize: 15,
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
  },
  timeText: {
    fontSize: 22,
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
  },
  reminderWrapper: {
    paddingHorizontal: 22,
    marginTop: 18,
    marginBottom: 40,
  },
  reminderBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  reminderText: {
    flex: 1,
    fontSize: 13,
  },
  onLabel: {
    fontSize: 11,
    fontWeight: '600',
  }
});
