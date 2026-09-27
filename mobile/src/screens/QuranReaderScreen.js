import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, FlatList } from 'react-native';
import Animated, { FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Touchable, Skeleton, Reveal } from '../components/motion';
import { Page } from '../theme';
import { IslamicPattern, Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';

import { useAudio } from '../context/AudioContext';
import { api } from '../api';
import ReciterSelectionModal from '../components/ReciterSelectionModal';
import LanguageSelectionModal from '../components/LanguageSelectionModal';
import { CacheManager } from '../utils/CacheManager';
import * as SecureStore from 'expo-secure-store';
import TafsirModal from '../components/TafsirModal';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import WordSheet from '../components/WordSheet';
import { normalizeWord } from '../learn/alignment';
import { resolveSurahAudioUrl, reciterOffset, playSegment } from '../learn/audio';


export default function QuranReaderScreen({ T, navigation, route }) {
  const { n, juz, title, startAyah, startAudioPos } = route.params || {};
  const { playTrack, stopPlayback, currentTrack, isPlaying, position, duration, selectedReciter } = useAudio();
  const [verses, setVerses] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [showTafsir, setShowTafsir] = useState(false);
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const [selectedAyahForTafsir, setSelectedAyahForTafsir] = useState(null);
  const [tafsirInsight, setTafsirInsight] = useState(null);
  const [showReciters, setShowReciters] = useState(false);
  const [showLanguages, setShowLanguages] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const isRTL = selectedLanguage === 'ar' || selectedLanguage === 'ur';
  const { lang: appLang, t } = useLanguage();

  // Word-by-word: tapping a word shows its meaning and can play it alone.
  const [wordTarget, setWordTarget] = useState(null);
  const wordAudio = React.useRef(null);
  const openWord = (v, words, wIdx) => {
    // Word positions count real words only (pause/waqf marks are separate tokens here).
    const position = words.slice(0, wIdx + 1).filter(w => normalizeWord(w)).length;
    const surah = v.surah_number || Number(n);
    const seg = (v.word_timings || []).find(s => s[0] === wIdx + 1);
    const onPlay = seg ? async () => {
      wordAudio.current?.stop();
      if (isPlaying) stopPlayback();
      const offset = reciterOffset(surah, selectedReciter);
      const url = await resolveSurahAudioUrl(surah, selectedReciter);
      wordAudio.current = await playSegment(url, seg[1] + offset, seg[2] + offset).catch(() => null);
    } : undefined;
    if (normalizeWord(words[wIdx])) setWordTarget({ surah, ayah: v.number_in_surah, position, text: words[wIdx], onPlay });
  };
  React.useEffect(() => () => wordAudio.current?.stop(), []);

  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const flatListRef = React.useRef(null);
  // Arabic name of the surah for the header card (the list is cached).
  const [surahAr, setSurahAr] = useState(null);
  useEffect(() => {
    if (juz) return;
    let alive = true;
    api.getSurahs().then((list) => { if (alive) setSurahAr(list.find((s) => s.number === Number(n))?.name_ar || null); });
    return () => { alive = false; };
  }, [n, juz]);


  const fetchContent = async () => {
    setLoading(true);
    try {
      // The translation follows the app language until the reader picks one.
      const lang = await SecureStore.getItemAsync('selectedLanguage') || (appLang === 'fr' ? 'fr' : 'en');
      setSelectedLanguage(lang);
      
      const data = juz 
        ? await api.getJuzContent(juz, lang, selectedReciter?.id || 1) 
        : await api.getAyahs(n, lang, selectedReciter?.id || 1);
      setVerses(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const scrollToAyah = (ayahNum) => {
    if (!verses.length) return;
    const idx = verses.findIndex(v => Number(v.number_in_surah) === Number(ayahNum));
    if (idx !== -1) {
      // Small delay to ensure FlatList is ready
      setTimeout(() => {
        try {
          flatListRef.current?.scrollToIndex({
            index: idx,
            animated: false,
            viewPosition: 0.1
          });
        } catch (e) {
          console.log("Initial scroll failed, will retry via onScrollToIndexFailed");
        }
      }, 800);
    }
  };

  React.useEffect(() => {
    if (!loading && startAyah && verses.length > 0) {
        scrollToAyah(startAyah);
    }
  }, [loading, verses]);

  React.useEffect(() => {
    fetchContent();
    checkOfflineStatus();
    api.logEvent('view_content', juz ? 'juz' : 'surah', String(juz || n));
  }, [n, juz, selectedReciter?.id]);

  const checkOfflineStatus = async () => {
    const metadata = await api.getAudioMetadata('surah', n, selectedReciter?.id);
    if (metadata) {
      const cached = await CacheManager.isCached(metadata.file_url);
      setIsOfflineReady(cached);
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const metadata = await api.getAudioMetadata('surah', n, selectedReciter?.id);
      if (metadata) {
        await CacheManager.download(metadata.file_url, (p) => setDownloadProgress(p));
        setIsOfflineReady(true);
        Alert.alert(t('success'), t('surah_downloaded'));
      }
    } catch (e) {
      Alert.alert(t('error'), t('download_failed'));
    } finally {
      setIsDownloading(false);
      setDownloadProgress(0);
    }
  };

  const handleLanguageSelect = async (lang) => {
    setSelectedLanguage(lang);
    await SecureStore.setItemAsync('selectedLanguage', lang);
    fetchContent(); // Reload content with new translation
  };

  const handleShowTafsir = async (ayah) => {
    setSelectedAyahForTafsir(ayah.number_in_surah);
    setShowTafsir(true);
    setTafsirLoading(true);
    try {
      const insight = await api.getTafsir(ayah.surah_number, ayah.number_in_surah, isRTL ? 'ar' : appLang);
      setTafsirInsight(insight);
    } catch (e) {
      console.log('Tafsir error:', e);
    } finally {
      setTafsirLoading(false);
    }
  };



  React.useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      // Save progress one last time before leaving
      if (isPlaying && verses[activeAyahIdx]) {
        const v = verses[activeAyahIdx];
        api.updateQuranProgress(v.surah_number, v.number_in_surah, v.juz_number, position).catch(() => {});
      }

      if (!currentTrack || !isPlaying) return;

      e.preventDefault();

      Alert.alert(
        t('continue_listening_q'),
        t('continue_listening_body'),
        [
          { text: t('stop_audio'), style: 'destructive', onPress: () => {
            stopPlayback();
            navigation.dispatch(e.data.action);
          }},
          { text: t('keep_playing'), style: 'default', onPress: () => {
            navigation.dispatch(e.data.action);
          }},
          { text: t('stay_here'), style: 'cancel', onPress: () => {} },
        ]
      );
    });

    return unsubscribe;
  }, [navigation, currentTrack, isPlaying, position, activeAyahIdx, verses]);

  const startRecitation = async () => {
    api.logEvent('play_audio', 'surah', String(n), { title, reciter: selectedReciter?.name });
    
    let audioUrl = "";
    let reciterName = selectedReciter?.name || "Mishary Alafasy";

    if (selectedReciter?.audio_url_template) {
      let url = selectedReciter.audio_url_template;
      if (url.includes('qdc')) {
        url = url.replace('{surah}', n.toString());
      } else {
        url = url.replace('{surah}', n.toString().padStart(3, '0'));
      }
      audioUrl = url;
    } else {
      const metadata = await api.getAudioMetadata('surah', n, selectedReciter?.id);
      if (metadata) {
        audioUrl = metadata.file_url;
        reciterName = metadata.reciter_name;
      } else {
        audioUrl = `https://download.quranicaudio.com/quran/mishari_al_afasy/${String(n).padStart(3, '0')}.mp3`;
      }
    }
    
    const startTime = (!isPlaying && startAudioPos) ? Number(startAudioPos) : 0;
    playTrack(audioUrl, `Surah ${title}`, reciterName, startTime, String(n));
  };

  // High-precision verse highlighting using studio timestamps with surah-aware offset calibration
  const activeAyahIdx = (isPlaying && currentTrack)
    ? verses.findIndex(v => {
        const isSudaisFatihah = n === 1 && selectedReciter?.id === 4;
        const offset = isSudaisFatihah ? 0 : (n === 1 
          ? (selectedReciter?.audio_offset_ms_s1 || 0) 
          : (selectedReciter?.audio_offset_ms_sn || 0));
        const adjustedPos = position - offset;
        const start = v.audio_timestamp_start || 0;
        const end = v.audio_timestamp_end || Infinity;
        return adjustedPos >= start && adjustedPos <= end;
      })
    : -1;

  React.useEffect(() => {
    if (activeAyahIdx !== -1 && verses[activeAyahIdx]) {
      const v = verses[activeAyahIdx];
      api.updateQuranProgress(v.surah_number, v.number_in_surah, v.juz_number, position).catch(console.log);
      
      flatListRef.current?.scrollToIndex({
        index: activeAyahIdx,
        animated: true,
        viewPosition: 0.3
      });

      // Trigger tactile feedback on verse change
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, [activeAyahIdx]);


  return (
    <Page T={T} pad={false} scroll={false}>
      {/* Reader Top Bar */}
      <View style={styles.topBar}>
        <Touchable onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        <Touchable style={styles.iconBtn} onPress={handleDownload} disabled={isDownloading}>
          {isDownloading ? (
            <Text style={{ fontSize: 10, color: T.accent, fontWeight: '700' }}>{Math.round(downloadProgress * 100)}%</Text>
          ) : (
            <Ionicons name={isOfflineReady ? "cloud-done" : "cloud-download-outline"} size={22} color={isOfflineReady ? T.accentDeep : T.muted} />
          )}
        </Touchable>
        <Touchable style={styles.iconBtn} onPress={() => setShowLanguages(true)}>
          <Ionicons name="language" size={22} color={T.accent} />
        </Touchable>
        <View style={styles.titleArea}>


          <Text style={[styles.title, { color: T.ink }]}>{title || 'Quran'}</Text>
          <Touchable onPress={() => setShowReciters(true)}>
            <Text style={[styles.subtitle, { color: T.accent, fontWeight: '600' }]}>
              {selectedReciter?.name || (juz ? t("juz_n", { n: juz }) : `${t("surah")} ${n}`)}
            </Text>
          </Touchable>
        </View>
        <Touchable style={styles.iconBtn} onPress={startRecitation}>
          <Ionicons name={isPlaying && currentTrack ? "pause-circle" : "play-circle-outline"} size={22} color={T.accent} />
        </Touchable>

      </View>

      <FlatList
        ref={flatListRef}
        data={verses}
        keyExtractor={(item, index) => item.id?.toString() || index.toString()}
        onScrollToIndexFailed={(info) => {
            // Auto-recovery for unmeasured items
            setTimeout(() => {
                flatListRef.current?.scrollToIndex({ 
                    index: info.index, 
                    animated: false,
                    viewPosition: 0.1
                });
            }, 500);
        }}
        ListHeaderComponent={() => {
          const isAtTawbah = n === 9;
          const isSudaisFatihah = n === 1 && selectedReciter?.id === 4;

          const offset = isSudaisFatihah ? 0 : (n === 1 
            ? (selectedReciter?.audio_offset_ms_s1 || 0) 
            : (selectedReciter?.audio_offset_ms_sn || 0));
          
          // Live Intro Highlighting Logic (Intelligent Split)
          const isIntroActive = isPlaying && position < offset;
          // For long intros, split Istiadha and Basmala
          const splitPoint = offset > 8000 ? (offset * 0.68) : (offset * 0.4);
          
          const isIstiadhaActive = isIntroActive && position < splitPoint;
          const isBasmalaActive = isIntroActive && position >= splitPoint;
          
          return (
            <View style={styles.ornamentBox}>
              <View style={[styles.ornamentCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                <IslamicPattern color={T.accent} opacity={0.07} size={36} />
                <View style={styles.ornamentContent}>
                  <Text style={[styles.arabicSurah, { color: T.ink }]}>
                    {surahAr || title}
                  </Text>
                  <Ornament color={T.accent} width={80} style={{ marginVertical: 10, alignSelf: 'center', opacity: 0.6 }} />
                  <Text style={[styles.metaText, { color: T.muted }]}>{t('reader_meta', { n: verses.length })}</Text>
                </View>
              </View>

              {/* Live Recitation Intro Reader */}
              {offset > 1000 && (
                <View style={styles.introContainer}>
                   <Text style={[
                     styles.introText, 
                     { color: isIstiadhaActive ? T.accentDeep : T.muted, opacity: isIstiadhaActive ? 1 : 0.6 }
                   ]}>
                     أَعُوذُ باللهِ مِنَ الشَّيْطَانِ الرَّجِيمِ
                   </Text>
                   {!isAtTawbah && n !== 1 && (
                     <Text style={[
                       styles.introText, 
                       { color: isBasmalaActive ? T.accentDeep : T.muted, opacity: isBasmalaActive ? 1 : 0.6, marginTop: 8 }
                     ]}>
                       بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ
                     </Text>
                   )}
                </View>
              )}

              {!isAtTawbah && n !== 1 && offset <= 1000 && (
                <View style={styles.basmalaBox}>
                  <Text style={[styles.basmalaText, { color: T.ink }]}>
                    بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ
                  </Text>
                </View>
              )}
            </View>
          );
        }}
        renderItem={({ item: v, index: i }) => {
          const isActive = i === activeAyahIdx;
          const words = (v.text_ar || '').split(/\s+/).filter(w => w.trim().length > 0);
          const wordTimings = v.word_timings || [];
          
          // Find active word based on calibrated audio position (surah-aware)
          const activeWordKey = (isActive && wordTimings.length > 0)
            ? wordTimings.find(seg => {
                const isSudaisFatihah = n === 1 && selectedReciter?.id === 4;
                const offset = isSudaisFatihah ? 0 : (n === 1 
                  ? (selectedReciter?.audio_offset_ms_s1 || 0) 
                  : (selectedReciter?.audio_offset_ms_sn || 0));
                const adjustedPos = position - offset;
                return adjustedPos >= seg[1] && adjustedPos <= seg[2];
              })?.[0]
            : -1;

          return (
            <VerseCard active={isActive} T={T} index={i}>
              <View style={styles.verseRow}>
                <View style={[styles.verseNumBox, isActive && { transform: [{ scale: 1.1 }] }]}>
                  <Svg width="24" height="24" viewBox="0 0 24 24" style={styles.svgAbs}>
                    <Path 
                      d="M12 2 L17 5 L22 12 L17 19 L12 22 L7 19 L2 12 L7 5 Z" 
                      fill={isActive ? T.accent + '50' : T.accent + '15'} 
                      stroke={isActive ? T.accentDeep : T.accent} 
                      strokeWidth={isActive ? "2" : "0.8"} 
                    />
                  </Svg>
                  <Text style={[styles.verseNum, { color: isActive ? T.accentDeep : T.muted }]}>{v.number_in_surah}</Text>
                </View>
                <View style={styles.arabicVerseContainer}>
                   {words.map((word, wIdx) => {
                     // word_timings use 1-based indexing for words
                     const isWordActive = activeWordKey === (wIdx + 1);
                     return (
                       <KaraokeWord key={wIdx} word={word} active={isWordActive} verseActive={isActive} T={T}
                         onPress={() => openWord(v, words, wIdx)} />
                     );
                   })}
                </View>
              </View>
              <Text 
                style={[
                  styles.englishVerse, 
                  { 
                    color: isActive ? (T.dark ? '#fff' : '#000') : T.muted, 
                    opacity: isActive ? 1 : 0.7,
                    fontWeight: isActive ? '500' : '400',
                    textAlign: isRTL ? 'right' : 'left',
                    paddingLeft: isRTL ? 0 : 40,
                    paddingRight: isRTL ? 40 : 0,
                    fontFamily: isRTL ? FONTS.arabic : FONTS.serifItalic,
                  },
                  isActive && T.dark && { textShadowColor: T.accent, textShadowRadius: 8 }
                ]}
              >
                {v.translation || v.text_en}
              </Text>

              {isActive && (
                <Animated.View entering={FadeInDown.duration(260)} style={styles.verseActions}>
                  <Touchable 
                    onPress={() => handleShowTafsir(v)}
                    style={[styles.actionChip, { backgroundColor: T.accent + '20' }]}
                  >
                    <Ionicons name="sparkles" size={14} color={T.accentDeep} />
                    <Text style={[styles.actionChipText, { color: T.accentDeep }]}>{t('tafsir_caps')}</Text>
                  </Touchable>

                  <Touchable 
                    onPress={() => navigation.navigate('Recitation', {
                      practice: { surah_number: v.surah_number || Number(n), ayah_number: v.number_in_surah, title: `${title || 'Surah'} · ${v.number_in_surah}` },
                      steps: ['read'],
                    })}
                    style={[styles.actionChip, { backgroundColor: T.accent + '20' }]}
                  >
                    <Ionicons name="mic" size={14} color={T.accentDeep} />
                    <Text style={[styles.actionChipText, { color: T.accentDeep }]}>{t('practice_caps')}</Text>
                  </Touchable>
                  
                  <Touchable
                    onPress={() => navigation.navigate('ShareVerse', { ayah: { ...v, surah_number: v.surah_number || Number(n), surah_name_en: title } })}
                    style={[styles.actionChip, { backgroundColor: 'rgba(0,0,0,0.05)' }]}
                  >
                    <Ionicons name="share-outline" size={14} color={T.muted} />
                    <Text style={[styles.actionChipText, { color: T.muted }]}>{t('share_caps')}</Text>
                  </Touchable>
                </Animated.View>
              )}
            </VerseCard>
          );
        }}
        ListEmptyComponent={() => loading ? <VerseSkeleton T={T} /> : null}
        ListFooterComponent={() => <View style={{ height: 120 }} />}
        contentContainerStyle={styles.verseList}
      />

      <ReciterSelectionModal 
        visible={showReciters} 
        onClose={() => setShowReciters(false)} 
        T={T} 
      />

      <LanguageSelectionModal
        visible={showLanguages}
        onClose={() => setShowLanguages(false)}
        selectedId={selectedLanguage}
        onSelect={handleLanguageSelect}
        T={T}
      />

      <WordSheet target={wordTarget} T={T} onClose={() => setWordTarget(null)} />

      <TafsirModal
        visible={showTafsir}
        onClose={() => setShowTafsir(false)}
        insight={tafsirInsight}
        loading={tafsirLoading}
        T={T}
        ayahNum={selectedAyahForTafsir}
      />
    </Page>


  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingTop: 54,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 5,
  },
  iconBtn: {
    padding: 6,
  },
  titleArea: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '500',
    fontFamily: FONTS.serifItalic,
  },
  subtitle: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
  ornamentBox: {
    paddingHorizontal: 12,
    marginTop: 10,
    marginBottom: 10,
  },
  ornamentCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 24,
    paddingHorizontal: 18,
    alignItems: 'center',
    overflow: 'hidden',
  },
  ornamentContent: {
    zIndex: 1,
    alignItems: 'center',
  },
  arabicSurah: {
    fontSize: 34,
    fontWeight: '700',
    fontFamily: FONTS.quran,
  },
  metaText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  verseList: {
    paddingTop: 5,
  },
  verseItem: {
    paddingVertical: 22,
    paddingHorizontal: 10,
    marginHorizontal: 12,
    marginVertical: 2,
    borderRadius: 16,
    borderWidth: 1,
  },
  wordPill: {
    borderRadius: 8,
    paddingHorizontal: 2,
  },
  verseRow: {
    flexDirection: 'row-reverse',
    direction: 'ltr', // word order is handled by row-reverse; keep it under RTL layout
    alignItems: 'flex-start',
    gap: 14,
  },
  verseNumBox: {
    width: 26,
    height: 26,
    marginTop: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgAbs: {
    position: 'absolute',
  },
  verseNum: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: FONTS.arabic,
  },
  arabicVerseContainer: {
    flex: 1,
    flexDirection: 'row-reverse',
    direction: 'ltr', // word order is handled by row-reverse; keep it under RTL layout
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  arabicVerse: {
    fontSize: 26,
    lineHeight: 52,
    textAlign: 'right',
    fontFamily: FONTS.quran,
  },
  englishVerse: {
    marginTop: 12,
    fontSize: 16,
    lineHeight: 24,
    paddingLeft: 40,
    fontFamily: FONTS.serifItalic,
  },
  basmalaBox: {
    marginTop: 30,
    marginBottom: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginHorizontal: 20,
  },
  basmalaText: {
    fontSize: 28,
    fontFamily: FONTS.quran,
    textAlign: 'center',
  },
  verseActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    paddingLeft: 40,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  actionChipText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  introContainer: {
    marginTop: 25,
    marginBottom: 10,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  introText: {
    fontSize: 22,
    fontFamily: FONTS.quran,
    textAlign: 'center',
    lineHeight: 38,
  }
});

// Verse container: layout is identical active or not, only colors fade, so the
// list never jumps while recitation advances. First verses slide in on open.
function VerseCard({ active, T, index, children }) {
  const p = useSharedValue(active ? 1 : 0);
  React.useEffect(() => {
    p.value = withTiming(active ? 1 : 0, { duration: 350 });
  }, [active]);
  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], [T.accent + '00', T.accent + '14']),
    borderColor: interpolateColor(p.value, [0, 1], [T.accent + '00', T.accent + '30']),
  }));
  const card = <Animated.View style={[styles.verseItem, style]}>{children}</Animated.View>;
  return index < 8 ? <Reveal index={index} delay={60}>{card}</Reveal> : card;
}

// One recited word: color + soft highlight pill cross-fade instead of resizing,
// so lines don't reflow on every word.
function KaraokeWord({ word, active, verseActive, T, onPress }) {
  const p = useSharedValue(active ? 1 : 0);
  React.useEffect(() => {
    p.value = withTiming(active ? 1 : 0, { duration: active ? 120 : 260 });
  }, [active]);
  const base = verseActive ? T.accentDeep : T.ink;
  const style = useAnimatedStyle(() => ({
    color: interpolateColor(p.value, [0, 1], [base, T.accent]),
    backgroundColor: interpolateColor(p.value, [0, 1], [T.accent + '00', T.accent + '26']),
  }), [base]);
  return (
    <Animated.Text onPress={onPress} suppressHighlighting style={[styles.arabicVerse, styles.wordPill, { fontWeight: verseActive ? '600' : '400' }, style]}>
      {word}{' '}
    </Animated.Text>
  );
}

function VerseSkeleton({ T }) {
  const c = T.dark ? 'rgba(255,255,255,0.07)' : T.surfaceDeep;
  return (
    <View style={{ paddingHorizontal: 22, gap: 26, marginTop: 20 }}>
      {[0, 1, 2, 3].map(i => (
        <View key={i} style={{ alignItems: 'flex-end', gap: 10 }}>
          <Skeleton width="92%" height={22} color={c} />
          <Skeleton width="70%" height={22} color={c} />
          <Skeleton width="80%" height={12} color={c} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
        </View>
      ))}
    </View>
  );
}
