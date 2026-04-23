import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, Animated, Alert } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Page, Typography } from '../theme';
import { BismillahArch, IslamicPattern, Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useAudio } from '../context/AudioContext';
import { useLanguage } from '../context/LanguageContext';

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
  const { id = 'morning', title = 'Morning Remembrance', items = [], lastIndex = 0 } = route.params || {};
  const { playTrack, currentTrack, isPlaying, stopPlayback } = useAudio();
  
  const list = (Array.isArray(items) && items.length > 0) ? items.map(i => ({
    id: i.id,
    ar: i.text_ar,
    en: i.text_en,
    ref: i.reference || 'Authentic Remembrance',
    count: i.target_count || 1,
    steps: i.steps || []
  })) : (DHIKR_DATA[id] || DHIKR_DATA.morning);

  const [idx, setIdx] = useState(lastIndex);
  const [remaining, setRemaining] = useState(list[lastIndex]?.count || list[0]?.count || 1);
  const [isFavorite, setIsFavorite] = useState(false);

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
  const [autoPlay, setAutoPlay] = useState(true);

  // Auto-advance logic
  useEffect(() => {
    // Detect track finish
    const isFinished = !isPlaying && position === 0 && currentTrack && duration > 0;
    
    if (isFinished && autoPlay) {
      if (remaining > 1) {
        // Decrement and replay same track
        setRemaining(prev => prev - 1);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        startAudio(); // Restart same track
      } else if (remaining === 1) {
        // Complete current item and move to next
        setRemaining(0);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        api.logEvent('complete_adhkar', 'item', id, { database_id: d.id });
        
        if (idx < list.length - 1) {
          setTimeout(() => {
            setIdx(prev => prev + 1);
            // Next item will start audio via a separate useEffect or we call it here
          }, 800);
        } else {
          api.updateProgress(id, 0).catch(console.error);
          api.completeAzkar().catch(console.error);
        }
      }
    }
  }, [isPlaying, position, duration, autoPlay]);

  // Start audio for next item automatically if autoPlay is on
  useEffect(() => {
    if (list[idx]) {
       setRemaining(list[idx].count);
       if (id) {
          api.updateProgress(id, idx).catch(console.log);
       }
    }
    
    if (autoPlay && idx > lastIndex) {
      setTimeout(startAudio, 1000); // Small delay for smooth transition
    }
  }, [idx]);

  const d = list[idx];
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
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      api.logEvent('complete_adhkar', 'item', id, { database_id: d.id });
      
      if (idx < list.length - 1) {
        setTimeout(() => setIdx(idx + 1), 600);
      } else {
        api.updateProgress(id, 0).catch(console.error);
        api.completeAzkar().catch(console.error);
      }
    }
  };

  const startAudio = async () => {
    api.logEvent('play_audio', 'azkar_item', id, { database_id: d.id });
    const metadata = await api.getAudioMetadata('azkar_item', d.id);
    
    if (metadata) {
      playTrack(metadata.file_url, title, metadata.reciter_name);
    } else {
      // alert(t('recording_coming')); // Don't alert in auto-play to avoid UX friction
    }
  };

  const toggleFav = async () => {
    try {
      const res = await api.toggleFavorite(id);
      setIsFavorite(res.is_favorite);
    } catch (e) {
      console.log(e);
    }
  };

  return (
    <Page T={T} pad={false}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </TouchableOpacity>
        <View style={styles.headerTitleArea}>
          <Text style={[styles.headerAr, { color: T.ink }]}>{title}</Text>
          <Text style={[styles.headerEn, { color: T.muted }]}>REMEMBERING ALLAH</Text>
        </View>
        <View style={styles.headerActions}>
           <TouchableOpacity onPress={startAudio} style={styles.iconBtn}>
             <Ionicons name={isPlaying && currentTrack ? "pause-circle" : "play-circle-outline"} size={22} color={T.accent} />
           </TouchableOpacity>
           <TouchableOpacity onPress={toggleFav} style={styles.iconBtn}>
             <Ionicons 
               name={isFavorite ? "bookmark" : "bookmark-outline"} 
               size={20} 
               color={isFavorite ? T.accentDeep : T.muted} 
             />
           </TouchableOpacity>
        </View>
      </View>

      {/* Progress */}
      <View style={styles.progressArea}>
        <View style={[styles.progressTrack, { backgroundColor: T.hairline }]}>
          <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: T.accent }]} />
        </View>
        <View style={styles.progressLabels}>
          <Text style={[styles.progressCount, { color: T.muted }]}>{idx + 1} OF {list.length}</Text>
          <Text style={[styles.ref, { color: T.muted }]}>{d.ref}</Text>
        </View>
      </View>

      {/* Content */}
      <View style={styles.cardWrapper}>
        <View style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
          <IslamicPattern color={T.accent} opacity={0.05} size={40} />
          <View style={styles.cardContent}>
            <BismillahArch color={T.accent} width={120} />
            
            <View style={styles.arabicContainer}>
               {words.map((word, wIdx) => {
                 const isActive = wIdx === activeWordIdx;
                 return (
                   <Text 
                    key={wIdx} 
                    style={[
                      styles.arabicText, 
                      { 
                        color: isActive ? T.accent : T.ink,
                        fontWeight: isActive ? '700' : '400',
                        textShadowColor: isActive ? T.accent + '40' : 'transparent',
                        textShadowOffset: { width: 0, height: 0 },
                        textShadowRadius: isActive ? 10 : 0
                      }
                    ]}
                   >
                     {word}{' '}
                   </Text>
                 );
               })}
            </View>

            <Text style={[styles.englishText, { color: T.ink, opacity: 0.8 }]}>{d.en}</Text>
            <Ornament color={T.accent} width={60} style={{ marginTop: 18, opacity: 0.5 }} />
          </View>
        </View>
      </View>

      {/* Counter */}
      <View style={styles.counterWrapper}>
        <TouchableOpacity 
          onPress={tap}
          activeOpacity={0.8}
          style={[
            styles.counterBtn, 
            { 
              backgroundColor: remaining === 0 ? T.accent : T.surface,
              borderColor: remaining === 0 ? 'transparent' : T.hairlineStrong 
            }
          ]}
        >
          <Text style={[styles.counterLabel, { color: remaining === 0 ? '#fff' : T.muted }]}>
            {remaining === 0 ? 'COMPLETED' : 'TAP TO COUNT'}
          </Text>
          <Text style={[styles.counterDisplay, { color: remaining === 0 ? '#fff' : T.ink }]}>
            {remaining} / {d.count}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Navigation */}
      <View style={styles.navIcons}>
        <TouchableOpacity 
          disabled={idx === 0}
          onPress={() => setIdx(idx - 1)}
          style={[styles.navBtn, { borderColor: T.hairlineStrong, opacity: idx === 0 ? 0.3 : 1 }]}
        >
          <Ionicons name="arrow-back" size={14} color={T.ink} />
          <Text style={[styles.navBtnText, { color: T.ink }]}>Previous</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          disabled={remaining > 0}
          onPress={() => {
            if (idx < list.length - 1) setIdx(idx + 1);
            else {
              api.updateProgress(id, 0).catch(console.log);
              api.completeAzkar()
                .then(() => navigation.goBack())
                .catch(() => navigation.goBack());
            }
          }}
          style={[styles.navBtn, { backgroundColor: T.ink, opacity: remaining > 0 ? 0.4 : 1 }]}
        >
          <Text style={[styles.navBtnText, { color: T.page }]}>
            {idx === list.length - 1 ? 'FINISH' : 'NEXT'}
          </Text>
          <Ionicons 
            name={idx === list.length - 1 ? "checkmark-circle" : "arrow-forward"} 
            size={14} 
            color={T.page} 
          />
        </TouchableOpacity>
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
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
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
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    marginTop: 16,
  },
  arabicText: {
    fontSize: 26,
    lineHeight: 52,
    textAlign: 'right',
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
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
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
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
