import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, Dimensions, Animated, ActivityIndicator } from 'react-native';
import { Page, Typography } from '../theme';
import { IslamicPattern, Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import { NotificationService } from '../notificationService';
import { useLanguage } from '../context/LanguageContext';

import { UmmahPulse } from '../components/UmmahPulse';

const { width } = Dimensions.get('window');

const PRAYER_NAMES = {
  Fajr: { en: 'Fajr', ar: 'الفجر' },
  Dhuhr: { en: 'Dhuhr', ar: 'الظهر' },
  Asr: { en: 'Asr', ar: 'العصر' },
  Maghrib: { en: 'Maghrib', ar: 'المغرب' },
  Isha: { en: 'Isha', ar: 'العشاء' },
};

export default function HomeScreen({ T, navigation }) {
  const { lang, t } = useLanguage();
  const [user, setUser] = useState(null);
  const [prayers, setPrayers] = useState([]);
  const [nextPrayer, setNextPrayer] = useState(null);
  const [journey, setJourney] = useState(null);
  const [loading, setLoading] = useState(true);


  // Entrance Animations
  const fade1 = useRef(new Animated.Value(0)).current;
  const fade2 = useRef(new Animated.Value(0)).current;
  const fade3 = useRef(new Animated.Value(0)).current;
  const fade4 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(150, [
      Animated.timing(fade1, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(fade2, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(fade3, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(fade4, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]).start();
  }, []);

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
        const list = [
          { name: 'Fajr', time: timings.Fajr, ar: 'الفجر' },
          { name: 'Dhuhr', time: timings.Dhuhr, ar: 'الظهر' },
          { name: 'Asr', time: timings.Asr, ar: 'العصر' },
          { name: 'Maghrib', time: timings.Maghrib, ar: 'المغرب' },
          { name: 'Isha', time: timings.Isha, ar: 'العشاء' },
        ];

        // NEW: Schedule Localized Notifications
        const hasPermission = await NotificationService.requestPermissions();
        if (hasPermission) {
          NotificationService.schedulePrayerNotifications(list, lang);
        }

        // Calculate next prayer
        const now = new Date();
        const currentMins = now.getHours() * 60 + now.getMinutes();
        
        let next = null;
        for (let p of list) {
          const [h, m] = p.time.split(':').map(Number);
          const pMins = h * 60 + m;
          if (pMins > currentMins) {
            const diff = pMins - currentMins;
            const dh = Math.floor(diff / 60);
            const dm = diff % 60;
            next = { ...p, in: `${dh}h ${dm}m` };
            break;
          }
        }
        
        // If all prayers passed, next is Fajr tomorrow
        if (!next) {
          next = { ...list[0], in: 'tomorrow' };
        }

        setPrayers(list);
        setNextPrayer(next);
      }
    } catch (e) {
      console.log('Error fetching prayer times:', e);
    } finally {
      // Also fetch journey for streak info
      api.getUserJourney().then(data => {
        setJourney(data);
        if (data) {
          NotificationService.scheduleSmartReminders(data, lang);
        }
      }).catch(console.log);
      setLoading(false);
    }
  };



  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const greeting = lang === 'ar' ? 'السلام عليكم' : lang === 'fr' ? 'Assalamu alaykum' : 'Assalamu Alaikum';
  const subtitle = user?.full_name ? 
    (lang === 'ar' ? `يوم مبارك، ${user.full_name}` : lang === 'fr' ? `Une journée bénie, ${user.full_name}` : `A blessed day, ${user.full_name}`) : 
    (lang === 'ar' ? 'يوم مبارك' : lang === 'fr' ? 'Une journée bénie' : 'A blessed day');

  const cats = [
    { id: 'morning', en: t('morning'), ar: 'أذكار الصباح', icon: 'sunny', count: 28 },
    { id: 'evening', en: t('evening'), ar: 'أذكار المساء', icon: 'moon', count: 26 },
    { id: 'sleep',   en: t('sleep'), ar: 'أذكار النوم', icon: 'bed', count: 14 },
    { id: 'wake',    en: t('wake'), ar: 'أذكار الاستيقاظ', icon: 'alarm', count: 8 },
    { id: 'after',   en: 'After Salah', ar: 'أدبار الصلوات', icon: 'calendar', count: 16 },
    { id: 'dua',     en: "Prophet's Duas", ar: 'أدعية نبوية', icon: 'heart', count: 42 },
  ];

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
    <Page T={T} pad={false} scroll={false}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <Animated.View style={[styles.header, { opacity: fade1, transform: [{ translateY: fade1.interpolate({ inputRange:[0,1], outputRange:[10,0] }) }] }]}>
          <View style={styles.headerTop}>
            <Text style={[styles.dateText, { color: T.muted }]}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Search')}>
               <Ionicons name="search" size={20} color={T.ink} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.greeting, { color: T.ink }]}>{greeting}</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>{subtitle}</Text>
        </Animated.View>

        {/* Hero Card */}
        <Animated.View style={[styles.heroWrapper, { opacity: fade2, transform: [{ translateY: fade2.interpolate({ inputRange:[0,1], outputRange:[15,0] }) }] }]}>
          <View style={[styles.heroCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <IslamicPattern color={T.accent} opacity={0.12} size={48} />
            <View style={styles.heroContent}>
              <View style={styles.heroTopRow}>
                <Text style={[styles.label, { color: T.muted }]}>{t('next_prayer')}</Text>
                <Text style={[styles.inTime, { color: T.accentDeep }]}>{nextPrayer?.in ? `${t('in')} ${nextPrayer.in}` : 'Upcoming'}</Text>
              </View>
              <View style={styles.heroNameRow}>
                <Text style={[styles.heroPrayerName, { color: T.ink }]}>{nextPrayer?.name || '---'}</Text>
                <Text style={[styles.heroPrayerAr, { color: T.accent }]}>{PRAYER_NAMES[nextPrayer?.name]?.ar || ''}</Text>
              </View>
              <Text style={[styles.heroSub, { color: T.muted }]}>
                {nextPrayer?.time || '--:--'} · {user?.city || 'Tunis'}, {user?.country || 'Tunisia'}
              </Text>
              <Ornament color={T.accent} width={80} style={{ marginTop: 14, opacity: 0.7 }} />
            </View>
          </View>
        </Animated.View>

        {/* Journey Streak Card */}

        <Animated.View style={[styles.heroWrapper, { opacity: fade2, marginTop: 12 }]}>
          <TouchableOpacity 
            onPress={() => navigation.navigate('Journey')}
            style={[styles.journeyCard, { backgroundColor: T.accent }]}
          >
             <View style={styles.journeyInfo}>
                <Text style={styles.journeyLabel}>SPIRITUAL JOURNEY</Text>
                <Text style={styles.journeyStreak}>{journey?.current_streak || 0} DAY STREAK</Text>
             </View>
             <Ionicons name="flame" size={32} color="#fff" />
             <Ionicons name="chevron-forward" size={18} color="#fff" opacity={0.6} />
          </TouchableOpacity>
        </Animated.View>


        {/* Prayer Strip */}
        <Animated.View style={[styles.stripWrapper, { opacity: fade2 }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stripContent}>
            {prayers.map((p, i) => {
              const now = new Date();
              const [h, m] = p.time.split(':').map(Number);
              const isNow = p.name === nextPrayer?.name;
              const isPast = (now.getHours() * 60 + now.getMinutes()) > (h * 60 + m);
              
              return (
                <View key={i} style={[styles.stripItem, { 
                  backgroundColor: isNow ? T.accent : (T.dark ? 'rgba(255,255,255,0.04)' : '#FFF7F1'), 
                  borderColor: isNow ? 'transparent' : T.hairline 
                }]}>
                  <Text style={[styles.stripName, { color: isNow ? '#fff' : T.muted }]}>{p.name.toUpperCase()}</Text>
                  <Text style={[styles.stripTime, { color: isNow ? '#fff' : T.ink }]}>{p.time}</Text>
                  {isPast && !isNow && <Ionicons name="checkmark" size={10} color={T.muted} style={styles.checkIcon} />}
                </View>
              );
            })}
          </ScrollView>
        </Animated.View>

        {/* Ummah Pulse */}
        <Animated.View style={{ opacity: fade2 }}>
           <UmmahPulse T={T} t={t} lang={lang} />
        </Animated.View>

        {/* Category Grid */}
        <Animated.View style={[styles.gridSection, { opacity: fade3, transform: [{ translateY: fade3.interpolate({ inputRange:[0,1], outputRange:[20,0] }) }] }]}>
          <View style={styles.gridHeader}>
             <Text style={[styles.gridTitle, { color: T.ink }]}>{t('remembrance')}</Text>
             <Text style={[styles.gridTitleAr, { color: T.muted }]}>الأذكار</Text>
          </View>
          <View style={styles.grid}>
            {cats.map(c => (
              <TouchableOpacity 
                key={c.id} 
                onPress={() => navigation.navigate('Azkar', { screen: 'DhikrReader', params: { id: c.id, title: c.en }})} 
                style={[styles.gridCard, { backgroundColor: T.surface, borderColor: T.hairline }]}
              >
                <View style={[styles.gridIconBox, { backgroundColor: T.accent + '20' }]}>
                   <Ionicons name={c.icon} size={18} color={T.accentDeep} />
                </View>
                <Text style={[styles.gridName, { color: T.ink }]}>{c.en}</Text>
                <Text style={[styles.gridAr, { color: T.muted }]}>{c.ar}</Text>
                <Text style={[styles.gridCount, { color: T.muted }]}>{c.count}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>

        {/* Verse of the Day */}
        <Animated.View style={[styles.verseWrapper, { opacity: fade4, transform: [{ translateY: fade4.interpolate({ inputRange:[0,1], outputRange:[25,0] }) }] }]}>
          <View style={[styles.verseCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <Text style={[styles.label, { color: T.muted }]}>{t('verse_of_day')} · 2:286</Text>
            <Text style={[styles.verseAr, { color: T.ink }]}>لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا</Text>
            <Text style={[styles.verseEn, { color: T.muted }]}>"Allah does not burden a soul beyond that it can bear."</Text>
            <Ornament color={T.accent} width={60} style={{ alignSelf: 'center', marginTop: 14, opacity: 0.6 }} />
          </View>
        </Animated.View>

        {/* Innovation Hub */}
        <Animated.View style={[styles.gridSection, { opacity: fade4, marginTop: 26 }]}>
           <View style={styles.gridHeader}>
              <Text style={[styles.gridTitle, { color: T.ink }]}>Innovation Hub</Text>
              <Ionicons name="flash" size={18} color={T.accent} />
           </View>
           <View style={styles.innovationGrid}>
              <InnovationCard 
                label="Alphabet" 
                icon="book" 
                color="#E91E63" 
                T={T} 
                onPress={() => navigation.navigate('Alphabet')} 
              />
              <InnovationCard 
                label="Garden" 
                icon="leaf" 
                color="#4CAF50" 
                T={T} 
                onPress={() => navigation.navigate('Garden')} 
              />
              <InnovationCard 
                label="Compass" 
                icon="compass" 
                color="#2196F3" 
                T={T} 
                onPress={() => navigation.navigate('Compass')} 
              />
              <InnovationCard 
                label="AR Qibla" 
                icon="camera" 
                color="#FF9800" 
                T={T} 
                onPress={() => navigation.navigate('ARQibla')} 
              />
              <InnovationCard 
                label="Planner" 
                icon="calendar" 
                color="#9C27B0" 
                T={T} 
                onPress={() => navigation.navigate('Planner')} 
              />
           </View>
        </Animated.View>

        {/* Quick Actions */}
        <Animated.View style={[styles.actionsRow, { opacity: fade4 }]}>
          {['Tasbih', 'Circles', 'Qibla', 'Saved'].map((act, i) => (
            <TouchableOpacity 
              key={act}
              onPress={() => {
                if (act === 'Tasbih') navigation.navigate('Tasbih');
                else if (act === 'Qibla') navigation.navigate('Qibla');
                else if (act === 'Circles') navigation.navigate('Circles');
                else navigation.navigate('More', { screen: 'Saved' });
              }} 
              style={[styles.actionBtn, { borderColor: T.hairlineStrong }]}
            >
               <Ionicons name={act === 'Tasbih' ? 'disc' : act === 'Qibla' ? 'compass' : act === 'Circles' ? 'people' : 'heart'} size={18} color={T.ink} />
               <Text style={[styles.actionText, { color: T.ink }]}>{act}</Text>
            </TouchableOpacity>
          ))}

        </Animated.View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </Page>
  );
}

function InnovationCard({ label, icon, color, T, onPress }) {
  return (
    <TouchableOpacity 
      onPress={onPress}
      style={[styles.innovCard, { backgroundColor: T.surface, borderColor: T.hairline }]}
    >
      <View style={[styles.innovIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.innovLabel, { color: T.ink }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 22, marginTop: 20 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dateText: { fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', fontWeight: '600' },
  greeting: { fontSize: 32, fontStyle: 'italic', fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif', marginTop: 4 },
  subtitle: { fontSize: 14, marginTop: 2 },
  heroWrapper: { paddingHorizontal: 22, marginTop: 22 },
  heroCard: { borderRadius: 22, borderWidth: 1, padding: 22, position: 'relative', overflow: 'hidden' },
  heroContent: { zIndex: 1 },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 11, letterSpacing: 1.6, fontWeight: '600' },
  inTime: { fontSize: 11, fontWeight: '600' },
  heroNameRow: { flexDirection: 'row', alignItems: 'baseline', gap: 14, marginTop: 10 },
  heroPrayerName: { fontSize: 44, fontStyle: 'italic', fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif', lineHeight: 48 },
  heroPrayerAr: { fontSize: 26, fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif' },
  heroSub: { fontSize: 13, letterSpacing: 0.4, marginTop: 6 },
  journeyCard: {
    borderRadius: 22,
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  journeyInfo: {
    flex: 1,
  },
  journeyLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  journeyStreak: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  stripWrapper: { marginTop: 18 },

  stripContent: { paddingHorizontal: 22, gap: 8 },
  stripItem: { minWidth: 70, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  stripName: { fontSize: 10, letterSpacing: 0.8, fontWeight: '700' },
  stripTime: { fontSize: 13, fontWeight: '600', marginTop: 3 },
  checkIcon: { marginTop: 4 },
  gridSection: { paddingHorizontal: 22, marginTop: 26 },
  gridHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
  gridTitle: { fontSize: 22, fontStyle: 'italic', fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif' },
  gridTitleAr: { fontSize: 18, fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gridCard: { width: (width - 54) / 2, minHeight: 112, borderRadius: 18, borderWidth: 1, padding: 16 },
  gridIconBox: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  gridName: { fontSize: 18, fontWeight: '500', fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif', marginTop: 16 },
  gridAr: { fontSize: 14, fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif', marginTop: 2, textAlign: 'left' },
  gridCount: { position: 'absolute', bottom: 12, right: 14, fontSize: 11, fontWeight: '600' },
  verseWrapper: { paddingHorizontal: 22, marginTop: 26 },
  verseCard: { borderRadius: 20, borderWidth: 1, padding: 22, overflow: 'hidden' },
  verseAr: { fontSize: 24, lineHeight: 46, textAlign: 'center', marginTop: 14, fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif' },
  verseEn: { fontSize: 15, fontStyle: 'italic', textAlign: 'center', marginTop: 10, lineHeight: 22, fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif' },
  innovationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  innovCard: { width: (width - 54) / 2, padding: 16, borderRadius: 18, borderWidth: 1, alignItems: 'center' },
  innovIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  innovLabel: { fontSize: 12, fontWeight: '600' },
  actionsRow: { paddingHorizontal: 22, flexDirection: 'row', gap: 10, marginTop: 18, paddingBottom: 40 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 14, borderWidth: 1 },
  actionText: { fontSize: 13, fontWeight: '500' }
});
