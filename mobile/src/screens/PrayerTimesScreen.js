import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Platform, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { Touchable, Reveal } from '../components/motion';
import * as Haptics from 'expo-haptics';
import { Page } from '../theme';

import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import { NotificationService } from '../notificationService';
import { useLanguage } from '../context/LanguageContext';
import { getReminderPrefs, saveReminderPrefs } from '../notificationService';

// The notification service expects { name, ar, time }; this screen's rows also
// include Sunrise, which isn't a prayer to be called to.
const toSchedule = (list) => list.filter(p => !p.nonFard).map(p => ({ name: p.en, ar: p.ar, time: p.t }));

export default function PrayerTimesScreen({ T }) {
  const { t, lang } = useLanguage();
  const [user, setUser] = useState(null);
  const [prayers, setPrayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hijri, setHijri] = useState('');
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

  const fetchData = async () => {
    try {
      const profile = await api.getProfile();
      setUser(profile);

      const city = profile?.city || 'Tunis';
      const country = profile?.country || 'Tunisia';

      const response = await fetch(`https://api.aladhan.com/v1/timingsByCity?city=${city}&country=${country}&method=3`);
      const json = await response.json();
      
      if (json.data) {
        const timings = json.data.timings;
        setHijri(`${json.data.date.hijri.day} ${json.data.date.hijri.month.en} ${json.data.date.hijri.year}`);
        
        const list = [
          { en: 'Fajr', ar: 'الفجر', t: timings.Fajr, icon: 'sunny-outline' },
          { en: 'Sunrise', label: t('sunrise'), ar: 'الشروق', t: timings.Sunrise, icon: 'sunny', nonFard: true },
          { en: 'Dhuhr', ar: 'الظهر', t: timings.Dhuhr, icon: 'sunny' },
          { en: 'Asr', ar: 'العصر', t: timings.Asr, icon: 'sunny' },
          { en: 'Maghrib', ar: 'المغرب', t: timings.Maghrib, icon: 'sunny' },
          { en: 'Isha', ar: 'العشاء', t: timings.Isha, icon: 'moon' },
        ];
        setPrayers(list);
        
        // Auto-schedule if enabled
        // The service itself skips this when adhan reminders are turned off.
        NotificationService.schedulePrayerNotifications(toSchedule(list), lang);
      }
    } catch (e) {
      console.log('Error fetching prayer times:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const calculateNow = (pTime) => {
    const now = new Date();
    const [h, m] = pTime.split(':').map(Number);
    const pMins = h * 60 + m;
    const nowMins = now.getHours() * 60 + now.getMinutes();
    
    // This is a simplified "is now" logic for the UI indicator
    // In a real app we'd find the interval between current and next
    return false; // Will be handled by matching nextPrayer logic if needed
  };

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

      {/* Location */}
      <View style={styles.locationWrapper}>
        <View style={[styles.locationBox, { backgroundColor: T.surface, borderColor: T.hairline }]}>
          <Ionicons name="globe-outline" size={15} color={T.ink} />
          <Text style={[styles.locationText, { color: T.ink }]}>
            {user?.city || 'Tunis'}, {user?.country || 'Tunisia'}
          </Text>
          <Text style={[styles.methodText, { color: T.muted }]}>MWL</Text>
        </View>
      </View>

      {/* Date */}
      <View style={styles.dateRow}>
        <View>
          <Text style={[styles.dateText, { color: T.ink }]}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </Text>
          <Text style={[styles.hijriText, { color: T.muted }]}>{hijri}</Text>
        </View>
        <Touchable onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); fetchData(); }} style={[styles.todayBtn, { borderColor: T.hairlineStrong }]}>
          <Text style={[styles.todayText, { color: T.ink }]}>{t('refresh')}</Text>
        </Touchable>
      </View>



      {/* Times List */}
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {prayers.map((p, i) => {
          const now = new Date();
          const [h, m] = p.t.split(':').map(Number);
          const isPast = (now.getHours() * 60 + now.getMinutes()) > (h * 60 + m);
          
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
    </Page>
  );
}

const styles = StyleSheet.create({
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
