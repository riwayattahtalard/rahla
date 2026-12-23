import React, { useEffect, useRef, useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Dimensions, I18nManager } from 'react-native';
import Animated, { useSharedValue, useAnimatedScrollHandler, useAnimatedStyle, interpolate, Extrapolation } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Page } from '../theme';
import { Touchable, Reveal, PressableScale, Pulse, ProgressBar, CountUp, Skeleton, Drift } from '../components/motion';
import VerifyEmailCard from '../components/VerifyEmail';
import { IslamicPattern, Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { updateStreakWidget, updatePrayerWidget, updateVerseWidget } from '../widgets';
import { verseRefForDay, dayKey } from '../widgets/model';
import { NotificationService } from '../notificationService';
import { useLanguage } from '../context/LanguageContext';

import { UmmahPulse } from '../components/UmmahPulse';
import { computePrayerTimes } from '../prayer/times';
import { getPlace, getPrayerSettings, placeFromCity } from '../prayer/settings';
import { FONTS } from '../fonts';
import RamadanCard from '../components/RamadanCard';
import AnnouncementBanner from '../components/AnnouncementBanner';
import { intlLocale } from '../utils/intl';
import { useAuth } from '../context/AuthContext';
import { useFocusRefresh } from '../utils/hooks';
import { devLog } from '../utils/devLog';
import HadithOfDayCard from '../components/HadithOfDayCard';

const { width } = Dimensions.get('window');

const PRAYER_NAMES = {
  Fajr: { en: 'Fajr', ar: 'الفجر' },
  Dhuhr: { en: 'Dhuhr', ar: 'الظهر' },
  Asr: { en: 'Asr', ar: 'العصر' },
  Maghrib: { en: 'Maghrib', ar: 'المغرب' },
  Isha: { en: 'Isha', ar: 'العشاء' },
};

const STRIP_ITEM_WIDTH = 78; // minWidth 70 + gap 8

const toMins = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

// Next prayer, countdown and how far we are between the previous and next prayer (0..1).
// After Isha (and before Fajr) the span wraps around midnight.
function prayerStatus(list, now) {
  if (!list.length) return null;
  const cur = now.getHours() * 60 + now.getMinutes();
  const idx = list.findIndex(p => toMins(p.time) > cur);
  const wraps = idx <= 0;
  const next = wraps ? list[0] : list[idx];
  const prev = wraps ? list[list.length - 1] : list[idx - 1];
  const span = toMins(next.time) - toMins(prev.time) + (wraps ? 1440 : 0);
  let elapsed = cur - toMins(prev.time);
  if (elapsed < 0) elapsed += 1440;
  const remaining = Math.max(0, span - elapsed);
  return {
    ...next,
    in: `${Math.floor(remaining / 60)}h ${remaining % 60}m`,
    progress: span > 0 ? elapsed / span : 0,
  };
}

export default function HomeScreen({ T, navigation }) {
  const { lang, t } = useLanguage();
  const { isGuest, leaveGuest } = useAuth();
  const [user, setUser] = useState(null);
  const [prayers, setPrayers] = useState([]);
  const [progress, setProgress] = useState(null); // the one streak + daily goal (the Path)
  const [loading, setLoading] = useState(true);

  // Live clock so the countdown and progress bar stay current.
  const [now, setNow] = useState(new Date());
  // Verse of the day: same daily rotation as the widget. null → the 2:286 fallback.
  const [dailyVerse, setDailyVerse] = useState(null);
  const today = dayKey(now);
  useEffect(() => {
    let alive = true;
    const { surah, ayah } = verseRefForDay();
    Promise.all([api.getAyahs(surah, lang), api.getSurahs()]).then(([ayahs, surahs]) => {
      const v = ayahs.find((a) => a.number_in_surah === ayah);
      if (!alive || !v) return;
      setDailyVerse({
        text_ar: v.text_ar,
        translation: lang === 'ar' ? '' : v.translation || v.text_en || '',
        surah_number: surah, number_in_surah: ayah,
        surah_name_en: surahs.find((x) => x.number === surah)?.name_en || '',
      });
    }).catch(() => {});
    return () => { alive = false; };
  }, [lang, today]);
  const verse = dailyVerse || {
    text_ar: 'لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    translation: t('verse_2_286').replace(/^["«\s]+|["»\s]+$/g, ''),
    surah_number: 2, number_in_surah: 286, surah_name_en: 'Al-Baqarah',
  };
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  const nextPrayer = useMemo(() => prayerStatus(prayers, now), [prayers, now]);

  // Header parallax: drifts up and fades as the page scrolls.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y; });
  const headerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 110], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollY.value, [0, 110], [0, -24], Extrapolation.CLAMP) }],
  }));

  // Bring the current prayer into view in the horizontal strip.
  const stripRef = useRef(null);
  const nextIdx = prayers.findIndex(p => p.name === nextPrayer?.name);
  useEffect(() => {
    if (nextIdx < 0) return;
    const id = setTimeout(() => {
      stripRef.current?.scrollTo({ x: Math.max(0, nextIdx * STRIP_ITEM_WIDTH - 22), animated: true });
    }, 500);
    return () => clearTimeout(id);
  }, [nextIdx]);

  const [place, setPlace] = useState(null);
  const [todayTimes, setTodayTimes] = useState(null);
  const [tomorrowFajr, setTomorrowFajr] = useState(null);
  const [hijriAdjust, setHijriAdjust] = useState(0);

  // Prayer times are computed on the phone (adhan-js): no network needed.
  // The screen shows as soon as they are ready; reminders and personal data
  // (signed-in users only) follow without holding it back.
  const fetchData = async () => {
    try {
      let where = await getPlace();
      const profileP = isGuest ? Promise.resolve(null) : api.getProfile().catch(() => null);
      profileP.then((profile) => { if (profile && !profile.error) setUser(profile); });

      // First run: turn the city saved on the profile into coordinates once
      // (only then do prayer times wait for the profile).
      if (where.isDefault) {
        const profile = await profileP;
        if (profile?.city && profile?.country) {
          where = (await placeFromCity(profile.city, profile.country).catch(() => null)) || where;
        }
      }
      const settings = await getPrayerSettings(where);
      setPlace(where);

      const rows = computePrayerTimes(where, settings);
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      setTodayTimes(rows);
      setTomorrowFajr(computePrayerTimes(where, settings, tomorrow).find(p => p.key === 'fajr').at);
      setHijriAdjust(settings.hijriAdjust || 0);
      setPrayers(rows.filter(p => !p.nonFard).map(p => ({ name: p.en, time: p.t, ar: p.ar })));
      setNow(new Date());
      setLoading(false);

      NotificationService.requestPermissions().then((granted) => {
        if (!granted) return;
        NotificationService.schedulePrayerNotifications(where, settings, lang);
        NotificationService.scheduleHabitReminders(lang);
      }).catch(() => {});
      updatePrayerWidget(lang);
      updateVerseWidget(api, lang);
    } catch (e) {
      devLog('Error computing prayer times:', e);
    } finally {
      setLoading(false);
      if (!isGuest) {
        api.syncTimezone().then(() => api.getProgress()).then((p) => {
          setProgress(p);
          NotificationService.scheduleStreakGuard(p, lang).catch(() => {});
          updateStreakWidget(p, lang);
        });
        // Circle members get a look-in reminder every few days.
        api.getCircles().then((circles) => NotificationService.scheduleCircleReminder(circles.length, lang)).catch(() => {});
      }
    }
  };

  useFocusRefresh(() => { fetchData(); });

  const greeting = lang === 'ar' ? 'السلام عليكم' : lang === 'fr' ? 'Assalamu alaykum' : 'Assalamu Alaikum';
  const subtitle = user?.full_name ? 
    (lang === 'ar' ? `يوم مبارك، ${user.full_name}` : lang === 'fr' ? `Une journée bénie, ${user.full_name}` : `A blessed day, ${user.full_name}`) : 
    (lang === 'ar' ? 'يوم مبارك' : lang === 'fr' ? 'Une journée bénie' : 'A blessed day');

  const cats = [
    { id: 'morning', en: t('morning'), ar: 'أذكار الصباح', icon: 'sunny' },
    { id: 'evening', en: t('evening'), ar: 'أذكار المساء', icon: 'moon' },
    { id: 'sleep',   en: t('sleep'), ar: 'أذكار النوم', icon: 'bed' },
    { id: 'wake',    en: t('wake'), ar: 'أذكار الاستيقاظ', icon: 'alarm' },
    { id: 'after',   en: t('cat_after'), ar: 'أدبار الصلوات', icon: 'calendar' },
    { id: 'dua',     en: t('cat_dua'), ar: 'أدعية نبوية', icon: 'heart' },
  ];

  if (loading) {
    return <HomeSkeleton T={T} />;
  }

  const quickActions = [
    { id: 'Azkar', label: t('azkar'), icon: 'heart', go: () => navigation.navigate('Azkar') },
    { id: 'Tasbih', label: t('tasbih'), icon: 'disc', go: () => navigation.navigate('Tasbih') },
    { id: 'Qibla', label: t('qibla'), icon: 'compass', go: () => navigation.navigate('Qibla') },
    { id: 'Circles', label: t('circles'), icon: 'people', go: () => navigation.navigate('Circles') },
  ];

  const innovations = [
    { label: t('learn_title'), icon: 'mic', color: '#00897B', route: 'Path' },
    { label: t('stories_short'), icon: 'library', color: '#B5651D', route: 'Stories' },
    { label: t('kids_space'), icon: 'happy', color: '#FF8A3D', route: 'KidsProfiles' },
    { label: t('ramadan'), icon: 'moon', color: '#2E9E83', route: 'Ramadan' },
    { label: t('khatm'), icon: 'calendar', color: '#8D6E63', route: 'Khatm' },
    { label: t('mushaf'), icon: 'book-outline', color: '#5C6BC0', route: 'Mushaf' },
    { label: t('names_short'), icon: 'sparkles', color: '#C9A227', route: 'Names' },
    { label: t('zakat_short'), icon: 'calculator', color: '#43A047', route: 'Zakat' },
    { label: t('calendar'), icon: 'moon-outline', color: '#26A69A', route: 'Calendar' },
    { label: t('alphabet'), icon: 'book', color: '#E91E63', route: 'Alphabet' },
    { label: t('garden'), icon: 'leaf', color: '#4CAF50', route: 'Garden' },
    { label: t('compass'), icon: 'compass', color: '#2196F3', route: 'Compass' },
    { label: t('ar_qibla'), icon: 'camera', color: '#FF9800', route: 'ARQibla' },
    { label: t('planner'), icon: 'calendar', color: '#9C27B0', route: 'Planner' },
  ];

  const curMins = now.getHours() * 60 + now.getMinutes();

  return (
    <Page T={T} pad={false} scroll={false}>
      <Animated.ScrollView showsVerticalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16}>
        {/* Header */}
        <Reveal index={0}>
          <Animated.View style={[styles.header, headerStyle]}>
            <View style={styles.headerTop}>
              <Text style={[styles.dateText, { color: T.muted }]}>
                {now.toLocaleDateString(intlLocale(lang), { weekday: 'long', month: 'long', day: 'numeric' })}
              </Text>
              <PressableScale onPress={() => navigation.navigate('Search')} scaleTo={0.85} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('search')}>
                <Ionicons name="search" size={18} color={T.ink} />
              </PressableScale>
            </View>
            <Text style={[styles.greeting, { color: T.ink }]}>{greeting}</Text>
            <Text style={[styles.subtitle, { color: T.muted }]}>{subtitle}</Text>
          </Animated.View>
        </Reveal>

        {/* Hero Card — next prayer with live countdown */}
        <Reveal index={1} style={styles.heroWrapper}>
          <PressableScale onPress={() => navigation.navigate('Prayer')} scaleTo={0.98} accessibilityLabel={t('prayer_times')}>
          <LinearGradient
            colors={[T.surface, T.surfaceDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.heroCard, { borderColor: T.hairline }]}
          >
            <Drift distance={48} style={styles.patternDrift}>
              <IslamicPattern color={T.accent} opacity={0.12} size={48} />
            </Drift>
            <View style={styles.heroContent}>
              <View style={styles.heroTopRow}>
                <View style={styles.liveRow}>
                  <Pulse to={1.6} duration={1100}>
                    <View style={[styles.liveDot, { backgroundColor: T.accent }]} />
                  </Pulse>
                  <Text style={[styles.label, { color: T.muted }]}>{t('next_prayer')}</Text>
                </View>
                <Text style={[styles.inTime, { color: T.accentDeep }]}>{nextPrayer?.in ? `${t('in')} ${nextPrayer.in}` : t('upcoming')}</Text>
              </View>
              <View style={styles.heroNameRow}>
                <Text style={[styles.heroPrayerName, { color: T.ink }]}>{nextPrayer?.name || '---'}</Text>
                <Text style={[styles.heroPrayerAr, { color: T.accent }]}>{PRAYER_NAMES[nextPrayer?.name]?.ar || ''}</Text>
              </View>
              <Text style={[styles.heroSub, { color: T.muted }]}>
                {nextPrayer?.time || '--:--'} · {place?.city || user?.city || 'Tunis'}{(place?.country || user?.country) ? `, ${place?.country || user?.country}` : ''}
              </Text>
              <ProgressBar progress={nextPrayer?.progress} color={T.accent} track={T.hairlineStrong} style={{ marginTop: 16 }} />
              <Ornament color={T.accent} width={80} style={{ marginTop: 14, opacity: 0.7 }} />
            </View>
          </LinearGradient>
          </PressableScale>
        </Reveal>

        {/* Ramadan (only during Ramadan and the month before) */}
        <AnnouncementBanner T={T} />
        <RamadanCard T={T} navigation={navigation} times={todayTimes} tomorrowFajr={tomorrowFajr} hijriAdjust={hijriAdjust} />

        {/* Journey Streak Card (guests: what an account brings) */}
        <Reveal index={2} style={[styles.heroWrapper, { marginTop: 12 }]}>
          {isGuest ? (
            <PressableScale onPress={() => leaveGuest('Register')} haptic="light">
              <LinearGradient colors={[T.accent, T.accentDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.journeyCard}>
                <View style={styles.journeyInfo}>
                  <Text style={styles.journeyLabel}>{t('guest_home_label')}</Text>
                  <Text style={[styles.journeyGoal, { fontSize: 15, fontWeight: '700', marginTop: 4 }]}>{t('guest_home_body')}</Text>
                </View>
                <Ionicons name="person-add" size={26} color="#fff" />
                <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.6)" />
              </LinearGradient>
            </PressableScale>
          ) : (
          <PressableScale onPress={() => navigation.navigate('Path')} haptic="light">
            <LinearGradient
              colors={[T.accent, T.accentDeep]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.journeyCard}
            >
              <View style={styles.journeyInfo}>
                <Text style={styles.journeyLabel}>{t('spiritual_journey_caps')}</Text>
                {/* Arabic reads the number first, on the right (unless the layout is already RTL). */}
                <View style={[styles.streakRow, (lang === 'ar') !== I18nManager.isRTL && { flexDirection: 'row-reverse' }]}>
                  <CountUp value={progress?.streak.current || 0} style={styles.journeyStreak} />
                  <Text style={styles.journeyStreak}>{t('day_streak_caps')}</Text>
                </View>
                {progress && (
                  <Text style={styles.journeyGoal}>
                    {t('streak_today', { xp: progress.today_xp, goal: progress.daily_goal })}
                  </Text>
                )}
              </View>
              <Pulse to={1.15} duration={900}>
                <Ionicons name="flame" size={32} color="#fff" />
              </Pulse>
              <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.6)" />
            </LinearGradient>
          </PressableScale>
          )}
        </Reveal>

        {/* Address not confirmed yet: the code sent at sign-up */}
        {user && user.email_verified === false && (
          <Reveal index={3} style={[styles.heroWrapper, { marginTop: 12 }]}>
            <VerifyEmailCard T={T} t={t} email={user.email} onVerified={() => setUser({ ...user, email_verified: true })} />
          </Reveal>
        )}

        {/* Learn Quran entry */}
        <Reveal index={3} style={[styles.heroWrapper, { marginTop: 12 }]}>
          <PressableScale onPress={() => navigation.navigate('Path')}>
            <View style={[styles.learnCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
              <View style={[styles.learnIcon, { backgroundColor: T.accent + '22' }]}>
                <Ionicons name="mic" size={22} color={T.accentDeep} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.learnTitle, { color: T.ink }]}>{t('learn_title')}</Text>
                <Text style={[styles.learnSub, { color: T.muted }]}>{t('learn_subtitle')}</Text>
              </View>
              <Text style={[styles.learnAr, { color: T.accent }]}>تعلّم</Text>
              <Ionicons name="chevron-forward" size={18} color={T.muted} />
            </View>
          </PressableScale>
        </Reveal>

        {/* Prayer Strip */}
        <Reveal index={3} style={styles.stripWrapper}>
          <ScrollView ref={stripRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stripContent}>
            {prayers.map((p) => {
              const isNow = p.name === nextPrayer?.name;
              const isPast = !isNow && curMins > toMins(p.time);
              return (
                <View key={p.name} style={[styles.stripItem, {
                  backgroundColor: isNow ? T.accent : (T.dark ? 'rgba(255,255,255,0.04)' : T.surface),
                  borderColor: isNow ? 'transparent' : T.hairline,
                  opacity: isPast ? 0.6 : 1,
                }]}>
                  <Text style={[styles.stripName, { color: isNow ? '#fff' : T.muted }]}>{p.name.toUpperCase()}</Text>
                  <Text style={[styles.stripTime, { color: isNow ? '#fff' : T.ink }]}>{p.time}</Text>
                  {isPast && <Ionicons name="checkmark" size={10} color={T.muted} style={styles.checkIcon} />}
                  {isNow && (
                    <Pulse to={1.5} duration={1000} style={styles.checkIcon}>
                      <View style={styles.nowDot} />
                    </Pulse>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </Reveal>

        {/* Ummah Pulse */}
        <Reveal index={4}>
          <UmmahPulse T={T} t={t} lang={lang} />
        </Reveal>

        {/* Category Grid */}
        <View style={styles.gridSection}>
          <Reveal index={5} style={styles.gridHeader}>
            <Text style={[styles.gridTitle, { color: T.ink }]}>{t('remembrance')}</Text>
            <Text style={[styles.gridTitleAr, { color: T.muted }]}>الأذكار</Text>
          </Reveal>
          <View style={styles.grid}>
            {cats.map((c, i) => (
              <Reveal key={c.id} index={6 + i} delay={50}>
                <PressableScale
                  onPress={() => navigation.navigate('DhikrReader', { id: c.id, title: c.en })}
                  style={[styles.gridCard, { backgroundColor: T.surface, borderColor: T.hairline }]}
                >
                  <View style={[styles.gridIconBox, { backgroundColor: T.accent + '20' }]}>
                    <Ionicons name={c.icon} size={18} color={T.accentDeep} />
                  </View>
                  <Text style={[styles.gridName, { color: T.ink }]}>{c.en}</Text>
                  <Text style={[styles.gridAr, { color: T.muted }]}>{c.ar}</Text>
                </PressableScale>
              </Reveal>
            ))}
          </View>
        </View>

        {/* Verse of the Day */}
        <Reveal index={8} style={styles.verseWrapper}>
          <View style={[styles.verseCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <Text style={[styles.label, { color: T.muted }]}>{t('verse_of_day')} · {verse.surah_number}:{verse.number_in_surah}</Text>
            <Text style={[styles.verseAr, { color: T.ink }]}>{verse.text_ar}</Text>
            {!!verse.translation && <Text style={[styles.verseEn, { color: T.muted }]}>{verse.translation}</Text>}
            <Ornament color={T.accent} width={60} style={{ alignSelf: 'center', marginTop: 14, opacity: 0.6 }} />
            <Touchable
              haptic
              onPress={() => navigation.navigate('ShareVerse', { ayah: verse })}
              style={styles.verseShare}
             accessibilityRole="button" accessibilityLabel={t('share')}>
              <Ionicons name="share-social-outline" size={18} color={T.accentDeep} />
            </Touchable>
          </View>
        </Reveal>

        {/* Hadith of the day: only once a collection is published */}
        <HadithOfDayCard T={T} navigation={navigation} style={styles.verseWrapper} />

        {/* Innovation Hub */}
        <View style={[styles.gridSection, { marginTop: 26 }]}>
          <Reveal index={9} style={styles.gridHeader}>
            <Text style={[styles.gridTitle, { color: T.ink }]}>{t('innovation_hub')}</Text>
            <Ionicons name="flash" size={18} color={T.accent} />
          </Reveal>
          <View style={styles.innovationGrid}>
            {innovations.map((item, i) => (
              <Reveal key={item.route} index={10 + i} delay={50}>
                <InnovationCard {...item} T={T} onPress={() => navigation.navigate(item.route)} />
              </Reveal>
            ))}
          </View>
        </View>

        {/* Quick Actions */}
        <Reveal index={12} style={styles.actionsRow}>
          {quickActions.map(act => (
            <PressableScale key={act.id} onPress={act.go} style={[styles.actionBtn, { borderColor: T.hairlineStrong }]} containerStyle={{ flex: 1 }}>
              <Ionicons name={act.icon} size={18} color={T.ink} />
              <Text style={[styles.actionText, { color: T.ink }]}>{act.label}</Text>
            </PressableScale>
          ))}
        </Reveal>
        <View style={{ height: 40 }} />
      </Animated.ScrollView>
    </Page>
  );
}

function InnovationCard({ label, icon, color, T, onPress }) {
  return (
    <PressableScale
      onPress={onPress}
      style={[styles.innovCard, { backgroundColor: T.surface, borderColor: T.hairline }]}
    >
      <View style={[styles.innovIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.innovLabel, { color: T.ink }]}>{label}</Text>
    </PressableScale>
  );
}

// Shape of the real screen, shown while data loads instead of a bare spinner.
function HomeSkeleton({ T }) {
  const c = T.dark ? 'rgba(255,255,255,0.07)' : T.surfaceDeep;
  return (
    <Page T={T} pad={false} scroll={false}>
      <View style={styles.header}>
        <Skeleton width={140} height={12} color={c} />
        <Skeleton width={220} height={30} color={c} style={{ marginTop: 12 }} />
        <Skeleton width={160} height={14} color={c} style={{ marginTop: 8 }} />
      </View>
      <View style={styles.heroWrapper}>
        <Skeleton height={170} radius={22} color={c} />
        <Skeleton height={76} radius={22} color={c} style={{ marginTop: 12 }} />
      </View>
      <View style={[styles.stripContent, { flexDirection: 'row', marginTop: 18 }]}>
        {[0, 1, 2, 3, 4].map(i => <Skeleton key={i} width={70} height={52} radius={14} color={c} />)}
      </View>
      <View style={[styles.gridSection, styles.grid]}>
        {[0, 1, 2, 3].map(i => <Skeleton key={i} width={(width - 54) / 2} height={112} radius={18} color={c} />)}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 22, marginTop: 20 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  patternDrift: { position: 'absolute', top: -48, left: -48, right: 0, bottom: 0 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  streakRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  nowDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff' },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dateText: { fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', fontWeight: '600' },
  greeting: { fontSize: 32, fontFamily: FONTS.serifItalic, marginTop: 4 },
  subtitle: { fontSize: 14, marginTop: 2 },
  heroWrapper: { paddingHorizontal: 22, marginTop: 22 },
  heroCard: { borderRadius: 22, borderWidth: 1, padding: 22, position: 'relative', overflow: 'hidden' },
  heroContent: { zIndex: 1 },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 11, letterSpacing: 1.6, fontWeight: '600' },
  inTime: { fontSize: 11, fontWeight: '600' },
  heroNameRow: { flexDirection: 'row', alignItems: 'baseline', gap: 14, marginTop: 10 },
  heroPrayerName: { fontSize: 44, fontFamily: FONTS.serifItalic, lineHeight: 48 },
  heroPrayerAr: { fontSize: 26, fontFamily: FONTS.arabic },
  heroSub: { fontSize: 13, letterSpacing: 0.4, marginTop: 6 },
  journeyCard: {
    borderRadius: 22,
    overflow: 'hidden',
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  journeyGoal: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700', marginTop: 4 },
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
  learnCard: { borderRadius: 22, borderWidth: 1, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  learnIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  learnTitle: { fontSize: 16, fontWeight: '700' },
  learnSub: { fontSize: 12, marginTop: 2 },
  learnAr: { fontSize: 20, fontFamily: FONTS.arabic },
  stripWrapper: { marginTop: 18 },

  stripContent: { paddingHorizontal: 22, gap: 8 },
  stripItem: { minWidth: 70, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  stripName: { fontSize: 10, letterSpacing: 0.8, fontWeight: '700' },
  stripTime: { fontSize: 13, fontWeight: '600', marginTop: 3 },
  checkIcon: { marginTop: 4 },
  gridSection: { paddingHorizontal: 22, marginTop: 26 },
  gridHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
  gridTitle: { fontSize: 22, fontFamily: FONTS.serifItalic },
  gridTitleAr: { fontSize: 18, fontFamily: FONTS.arabic },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gridCard: { width: (width - 54) / 2, minHeight: 112, borderRadius: 18, borderWidth: 1, padding: 16 },
  gridIconBox: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  gridName: { fontSize: 18, fontWeight: '500', fontFamily: FONTS.serif, marginTop: 16 },
  gridAr: { fontSize: 14, fontFamily: FONTS.arabic, marginTop: 2, textAlign: 'left' },
  verseShare: { position: 'absolute', top: 16, right: 16, padding: 4 },
  verseWrapper: { paddingHorizontal: 22, marginTop: 26 },
  verseCard: { borderRadius: 20, borderWidth: 1, padding: 22, overflow: 'hidden' },
  verseAr: { fontSize: 24, lineHeight: 46, textAlign: 'center', marginTop: 14, fontFamily: FONTS.quran },
  verseEn: { fontSize: 15, textAlign: 'center', marginTop: 10, lineHeight: 22, fontFamily: FONTS.serifItalic },
  innovationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  innovCard: { width: (width - 54) / 2, padding: 16, borderRadius: 18, borderWidth: 1, alignItems: 'center' },
  innovIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  innovLabel: { fontSize: 12, fontWeight: '600' },
  actionsRow: { paddingHorizontal: 22, flexDirection: 'row', gap: 10, marginTop: 18, paddingBottom: 40 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 14, borderWidth: 1 },
  actionText: { fontSize: 13, fontWeight: '500' }
});
