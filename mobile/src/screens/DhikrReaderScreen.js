import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import Animated, { FadeInLeft, FadeInRight, ZoomIn, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Touchable, ProgressBar, Burst } from '../components/motion';
import * as Haptics from 'expo-haptics';
import { Page } from '../theme';
import { BismillahArch, IslamicPattern, Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { askForAccount } from '../components/AccountGate';
import { useAudio } from '../context/AudioContext';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { useLatest, useMount } from '../utils/hooks';
import { maybeAskForReview } from '../review';
import { devLog } from '../utils/devLog';

const DHIKR_DATA = {
  morning: [
    {
      ar: 'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ ۞ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ',
      tr: 'A‘ūdhu billāhi min ash-shayṭāni-r-rajīm...',
      en: 'Allah — there is no deity except Him, the Ever-Living, the Sustainer of existence.',
      ref: 'Ayat al-Kursi · 2:255',
      count: 1,
    },
    {
      ar: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
      en: 'In the name of Allah with whose name nothing in the earth or the heavens can cause harm.',
      ref: 'Abu Dawud · Tirmidhi',
      count: 3,
    },
  ],
};

export default function DhikrReaderScreen({ T, navigation, route }) {
  const { t } = useLanguage();
  const { isGuest, leaveGuest } = useAuth();
  const { id = 'morning', title = 'Morning Remembrance', items: passedItems, lastIndex = 0 } = route.params || {};
  const { playTrack, currentTrack, isPlaying, stopPlayback } = useAudio();

  // Opened with only the category (Home's tiles): the reader loads its list,
  // instead of showing the two built-in adhkar for every category.
  const [items, setItems] = useState(Array.isArray(passedItems) ? passedItems : []);
  const [loadingItems, setLoadingItems] = useState(!items.length);
  useMount(() => {
    if (items.length) return;
    api.getAzkar()
      .then((res) => {
        const cat = (res?.categories || []).find(c => c.id === id);
        if (cat?.items?.length) {
          setItems(cat.items);
          if (cat.last_index > 0 && cat.last_index < cat.items.length) setIdx(cat.last_index);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingItems(false));
  });

  const list = items.length > 0 ? items.map(i => ({
    id: i.id,
    ar: i.text_ar,
    en: i.text_en,
    ref: i.reference || t('authentic_remembrance'),
    count: i.target_count || 1,
    steps: i.steps || []
  })) : (DHIKR_DATA[id] || DHIKR_DATA.morning);

  const [idx, setIdx] = useState(lastIndex);
  const [remaining, setRemaining] = useState(list[lastIndex]?.count || list[0]?.count || 1);
  const [isFavorite, setIsFavorite] = useState(false);
  const [completions, setCompletions] = useState(0);

  // A session is completed once, whichever path gets there first (last tap,
  // auto-play or the Finish button). The server records it for goals and badges.
  const sessionDone = useRef(false);
  const finishSession = () => {
    if (sessionDone.current) return Promise.resolve();
    sessionDone.current = true;
    maybeAskForReview(); // a good moment: the adhkar are done
    api.updateProgress(id, 0).catch(() => {});
    return api.completeAzkar(id).catch((e) => devLog('complete azkar:', e.message));
  };

  // Slide the card in from the side we're moving towards.
  const prevIdx = useRef(idx);
  const forward = idx >= prevIdx.current;
  useEffect(() => { prevIdx.current = idx; }, [idx]);
  const cardEntering = (forward ? FadeInRight : FadeInLeft).springify().damping(18);

  // Counter fills with the accent color when this dhikr is complete.
  const done = useSharedValue(remaining === 0 ? 1 : 0);
  useEffect(() => { done.value = withTiming(remaining === 0 ? 1 : 0, { duration: 320 }); }, [remaining, done]);
  const counterStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(done.value, [0, 1], [T.surface, T.accent]),
    borderColor: interpolateColor(done.value, [0, 1], [T.hairlineStrong, T.accent]),
  }));

  useEffect(() => {
    setIdx(lastIndex);
    api.logEvent('view_adhkar', 'category', id);
  }, [id, lastIndex]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!currentTrack || !isPlaying) return;

      e.preventDefault();

      Alert.alert(
        t('still_listening'),
        t('continue_listening'),
        [
          { text: t('stop'), style: 'destructive', onPress: () => {
              stopPlayback();
              navigation.dispatch(e.data.action);
          }},
          { text: t('keep'), style: 'default', onPress: () => {
              navigation.dispatch(e.data.action);
          }},
          { text: t('cancel'), style: 'cancel', onPress: () => {} },
        ]
      );
    });

    return unsubscribe;
  }, [navigation, currentTrack, isPlaying, stopPlayback, t]);

  const { position, duration } = useAudio();

  // A new dhikr starts with its full count; the server keeps the place.
  const itemCount = list[idx]?.count;
  useEffect(() => {
    if (!itemCount) return;
    setRemaining(itemCount);
    if (id) api.updateProgress(id, idx).catch(() => {});
  }, [id, idx, itemCount]);

  // Plays the recording of dhikr `itemIdx`. Once the user starts the audio,
  // each dhikr is recited its number of times, then the next one starts.
  async function startAudio(itemIdx = idx) {
    const item = list[itemIdx];
    if (!item) return;
    api.logEvent('play_audio', 'azkar_item', id, { database_id: item.id });
    const metadata = await api.getAudioMetadata('azkar_item', item.id);
    // No recording for this one: nothing to play (no alert, it may be an auto-advance).
    if (metadata) playTrack(metadata.file_url, title, metadata.reciter_name, 0, '', { onFinish: () => onAudioEnd.current(itemIdx) });
  }

  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const onAudioEnd = useLatest((itemIdx) => {
    if (itemIdx !== idx || remaining === 0) return; // the user moved on meanwhile
    if (remaining > 1) {
      setRemaining(remaining - 1);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      startAudio(itemIdx);
      return;
    }
    setRemaining(0);
    setCompletions(c => c + 1);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    api.logEvent('complete_adhkar', 'item', id, { database_id: list[itemIdx].id });
    if (itemIdx < list.length - 1) {
      setTimeout(() => setIdx(itemIdx + 1), 800);
      setTimeout(() => { if (mounted.current) startAudio(itemIdx + 1); }, 1800); // after the card has slid in
    } else {
      finishSession();
    }
  });

  const d = loadingItems ? null : list[idx];
  if (!d) return <Page T={T}><View style={{flex:1, justifyContent:'center'}}><ActivityIndicator color={T.accent} /></View></Page>;

  const progress = ((idx + (remaining === 0 ? 1 : 0)) / list.length) * 100;

  // Advanced Weighted Word Highlighting logic
  const words = (d.ar || '').split(/\s+/).filter(w => w.trim().length > 0);
  
  const getActiveWordIdx = () => {
    if (!isPlaying || !currentTrack || duration <= 0) return -1;
    
    const totalChars = words.reduce((acc, w) => acc + w.length, 0);
    const targetCharPos = (position / duration) * totalChars;
    
    let currentChars = 0;
    for (let i = 0; i < words.length; i++) {
        currentChars += words[i].length;
        if (currentChars >= targetCharPos) return i;
    }
    return words.length - 1;
  };

  const activeWordIdx = getActiveWordIdx();

  const tap = () => {
    if (remaining === 0) return;
    
    if (remaining > 1) {
      setRemaining(remaining - 1);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    else if (remaining === 1) {
      setRemaining(0);
      setCompletions(c => c + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      api.logEvent('complete_adhkar', 'item', id, { database_id: d.id });
      
      if (idx < list.length - 1) {
        setTimeout(() => setIdx(idx + 1), 600);
      } else {
        finishSession();
      }
    }
  };

  const toggleFav = async () => {
    if (isGuest) { askForAccount(t, leaveGuest); return; }
    try {
      const res = await api.toggleFavorite(id);
      setIsFavorite((on) => (res.queued ? !on : res.is_favorite)); // queued offline: flipped here
    } catch (e) {
      devLog(e);
    }
  };

  return (
    <Page T={T} pad={false}>
      {/* Header */}
      <View style={styles.header}>
        <Touchable onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        <View style={styles.headerTitleArea}>
          <Text style={[styles.headerAr, { color: T.ink }]}>{title}</Text>
          <Text style={[styles.headerEn, { color: T.muted }]}>{t('remembering_allah')}</Text>
        </View>
        <View style={styles.headerActions}>
           <Touchable onPress={() => startAudio()} style={styles.iconBtn}>
             <Ionicons name={isPlaying && currentTrack ? "pause-circle" : "play-circle-outline"} size={22} color={T.accent} />
           </Touchable>
           <Touchable onPress={toggleFav} style={styles.iconBtn}>
             <Ionicons 
               name={isFavorite ? "bookmark" : "bookmark-outline"} 
               size={20} 
               color={isFavorite ? T.accentDeep : T.muted} 
             />
           </Touchable>
        </View>
      </View>

      {/* Progress */}
      <View style={styles.progressArea}>
        <ProgressBar progress={progress / 100} color={T.accent} track={T.hairline} height={3} />
        <View style={styles.progressLabels}>
          <Text style={[styles.progressCount, { color: T.muted }]}>{idx + 1} OF {list.length}</Text>
          <Text style={[styles.ref, { color: T.muted }]}>{d.ref}</Text>
        </View>
      </View>

      {/* Content */}
      <View style={styles.cardWrapper}>
        <Animated.View key={idx} entering={cardEntering} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
          <IslamicPattern color={T.accent} opacity={0.05} size={40} />
          <View style={styles.cardContent}>
            <BismillahArch color={T.accent} width={120} />
            
            <View style={styles.arabicContainer}>
               {words.map((word, wIdx) => {
                 return <DhikrWord key={wIdx} word={word} active={wIdx === activeWordIdx} T={T} />;
               })}
            </View>

            <Text style={[styles.englishText, { color: T.ink, opacity: 0.8 }]}>{d.en}</Text>
            <Ornament color={T.accent} width={60} style={{ marginTop: 18, opacity: 0.5 }} />
          </View>
        </Animated.View>
      </View>

      {/* Counter */}
      <View style={styles.counterWrapper}>
        <Touchable 
          onPress={tap}
          activeOpacity={0.8}
          scaleTo={0.95}
          style={[styles.counterBtn, counterStyle]}
        >
          <Text style={[styles.counterLabel, { color: remaining === 0 ? '#fff' : T.muted }]}>
            {remaining === 0 ? t('completed_caps') : t('tap_to_count')}
          </Text>
          <Animated.Text key={remaining} entering={ZoomIn.duration(170)} style={[styles.counterDisplay, { color: remaining === 0 ? '#fff' : T.ink }]}>
            {remaining === 0 ? '✓' : remaining} / {d.count}
          </Animated.Text>
        </Touchable>
        <Burst trigger={completions} color={T.accent} radius={120} />
      </View>

      {/* Navigation */}
      <View style={styles.navIcons}>
        <Touchable 
          disabled={idx === 0}
          onPress={() => setIdx(idx - 1)}
          style={[styles.navBtn, { borderColor: T.hairlineStrong, opacity: idx === 0 ? 0.3 : 1 }]}
        >
          <Ionicons name="arrow-back" size={14} color={T.ink} />
          <Text style={[styles.navBtnText, { color: T.ink }]}>{t('previous')}</Text>
        </Touchable>
        <Touchable 
          disabled={remaining > 0}
          onPress={() => {
            if (idx < list.length - 1) setIdx(idx + 1);
            else finishSession().finally(() => navigation.goBack());
          }}
          style={[styles.navBtn, { backgroundColor: T.ink, opacity: remaining > 0 ? 0.4 : 1 }]}
        >
          <Text style={[styles.navBtnText, { color: T.page }]}>
            {idx === list.length - 1 ? t('finish_caps') : t('next_caps')}
          </Text>
          <Ionicons 
            name={idx === list.length - 1 ? "checkmark-circle" : "arrow-forward"} 
            size={14} 
            color={T.page} 
          />
        </Touchable>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: 54,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    padding: 4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerTitleArea: {
    flex: 1,
    alignItems: 'center',
  },
  headerAr: {
    fontSize: 18,
    fontFamily: FONTS.arabic,
  },
  headerEn: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
  progressArea: {
    paddingHorizontal: 22,
    marginTop: 12,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  progressCount: {
    fontSize: 11,
    letterSpacing: 1,
    fontWeight: '600',
  },
  ref: {
    fontSize: 11,
  },
  cardWrapper: {
    paddingHorizontal: 22,
    marginTop: 20,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 22,
    position: 'relative',
    overflow: 'hidden',
  },
  cardContent: {
    zIndex: 1,
  },
  arabicContainer: {
    flexDirection: 'row-reverse',
    direction: 'ltr', // word order is handled by row-reverse; keep it under RTL layout
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    marginTop: 16,
  },
  arabicText: {
    fontSize: 26,
    lineHeight: 52,
    textAlign: 'right',
    fontFamily: FONTS.arabic,
  },
  englishText: {
    fontSize: 14,
    lineHeight: 22,
    marginTop: 12,
  },
  counterWrapper: {
    paddingHorizontal: 22,
    marginTop: 18,
  },
  counterBtn: {
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counterLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1,
  },
  counterDisplay: {
    fontSize: 28,
    fontWeight: '500',
    fontFamily: FONTS.serifItalic,
  },
  navIcons: {
    flexDirection: 'row',
    paddingHorizontal: 22,
    marginTop: 14,
    gap: 10,
    marginBottom: 40,
  },
  navBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  navBtnText: {
    fontSize: 13,
    fontWeight: '600',
  }
});

// Word follow-along: color cross-fade instead of bold/shadow jumps.
function DhikrWord({ word, active, T }) {
  const p = useSharedValue(active ? 1 : 0);
  useEffect(() => { p.value = withTiming(active ? 1 : 0, { duration: active ? 140 : 300 }); }, [active, p]);
  const style = useAnimatedStyle(() => ({
    color: interpolateColor(p.value, [0, 1], [T.ink, T.accent]),
  }), [T.ink, T.accent]);
  return <Animated.Text style={[styles.arabicText, style]}>{word}{' '}</Animated.Text>;
}
