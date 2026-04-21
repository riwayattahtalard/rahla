import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Dimensions, Alert, ActivityIndicator, FlatList } from 'react-native';
import { Page, Typography } from '../theme';
import { IslamicPattern, Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { useAudio } from '../context/AudioContext';
import { api } from '../api';

export default function QuranReaderScreen({ T, navigation, route }) {
  const { n, juz, title } = route.params || {};
  const { playTrack, stopPlayback, currentTrack, isPlaying, position, duration } = useAudio();
  const [verses, setVerses] = useState([]);
  const [loading, setLoading] = useState(true);
  const flatListRef = React.useRef(null);

  const fetchContent = async () => {
    try {
      const data = juz ? await api.getJuzContent(juz) : await api.getAyahs(n);
      if (Array.isArray(data)) setVerses(data);
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchContent();
    api.logEvent('view_content', juz ? 'juz' : 'surah', String(juz || n));
  }, [n, juz]);

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!currentTrack || !isPlaying) return;

      e.preventDefault();

      Alert.alert(
        'Continue Listening?',
        'Would you like to keep the recitation playing in the background while you explore other features?',
        [
          { text: 'Stop Audio', style: 'destructive', onPress: () => {
            stopPlayback();
            navigation.dispatch(e.data.action);
          }},
          { text: 'Keep Playing', style: 'default', onPress: () => {
            navigation.dispatch(e.data.action);
          }},
          { text: 'Stay Here', style: 'cancel', onPress: () => {} },
        ]
      );
    });

    return unsubscribe;
  }, [navigation, currentTrack, isPlaying]);

  const startRecitation = async () => {
    api.logEvent('play_audio', 'surah', String(n), { title });
    const metadata = await api.getAudioMetadata('surah', n);
    
    if (metadata) {
      playTrack(metadata.file_url, `Surah ${title}`, metadata.reciter_name);
    } else {
      const fallbackUrl = `https://download.quranicaudio.com/quran/mishari_al_afasy/${String(n).padStart(3, '0')}.mp3`;
      playTrack(fallbackUrl, `Surah ${title}`, "Mishary Alafasy");
    }
  };

  // High-precision verse highlighting using studio timestamps
  const activeAyahIdx = (isPlaying && currentTrack)
    ? verses.findIndex(v => {
        const start = v.audio_timestamp_start || 0;
        const end = v.audio_timestamp_end || Infinity;
        return position >= start && position <= end;
      })
    : -1;

  React.useEffect(() => {
    if (activeAyahIdx !== -1 && verses.length > 0) {
      flatListRef.current?.scrollToIndex({
        index: activeAyahIdx,
        animated: true,
        viewPosition: 0.3
      });
    }
  }, [activeAyahIdx]);

  return (
    <Page T={T} pad={false} scroll={false}>
      {/* Reader Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </TouchableOpacity>
        <View style={styles.titleArea}>
          <Text style={[styles.title, { color: T.ink }]}>{title || 'Quran'}</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>
            {juz ? `Juz ${juz}` : `Surah ${n}`} · {verses.length} Verses
          </Text>
        </View>
        <TouchableOpacity style={styles.iconBtn} onPress={startRecitation}>
          <Ionicons name={isPlaying && currentTrack ? "pause-circle" : "play-circle-outline"} size={22} color={T.accent} />
        </TouchableOpacity>
      </View>

      <FlatList
        ref={flatListRef}
        data={verses}
        keyExtractor={(item, index) => item.id?.toString() || index.toString()}
        onScrollToIndexFailed={() => {}}
        ListHeaderComponent={() => {
          const isAtTawbah = n === 9;
          const isPreVerse = activeAyahIdx === 0 && position < 3000; // Rough estimate for opening
          
          return (
            <View style={styles.ornamentBox}>
              <View style={[styles.ornamentCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                <IslamicPattern color={T.accent} opacity={0.07} size={36} />
                <View style={styles.ornamentContent}>
                  <Text style={[styles.arabicSurah, { color: T.ink }]}>
                    {n === 1 ? 'ٱلۡفَاتِحَةِ' : (verses[0]?.text_ar?.split(' ')[0] || title)}
                  </Text>
                  <Ornament color={T.accent} width={80} style={{ marginVertical: 10, alignSelf: 'center', opacity: 0.6 }} />
                  <Text style={[styles.metaText, { color: T.muted }]}>{verses.length} VERSES · AUTHENTIC TEXT</Text>
                </View>
              </View>

              {!isAtTawbah && (
                <View style={[
                  styles.basmalaBox, 
                  isPreVerse && { backgroundColor: T.accent + '08', borderRadius: 12 }
                ]}>
                  <Text style={[
                    styles.basmalaText, 
                    { color: isPreVerse ? T.accentDeep : T.ink }
                  ]}>
                    بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ
                  </Text>
                </View>
              )}
            </View>
          );
        }}
        renderItem={({ item: v, index: i }) => {
          const isActive = i === activeAyahIdx;
          return (
            <View style={[
              styles.verseItem, 
              i < verses.length - 1 && { borderBottomColor: T.hairline },
              isActive && { 
                backgroundColor: T.accent + '12', 
                borderRadius: 16, 
                borderBottomWidth: 0,
                shadowColor: T.accent,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 10,
                marginHorizontal: 12,
                paddingHorizontal: 10,
                elevation: 2
              }
            ]}>
              <View style={styles.verseRow}>
                <View style={[styles.verseNumBox, isActive && { scale: 1.1 }]}>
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
                <Text 
                  style={[
                    styles.arabicVerse, 
                    { 
                      color: isActive ? T.accentDeep : T.ink,
                      fontWeight: isActive ? '700' : '400',
                    }
                  ]}
                >
                  {v.text_ar}
                </Text>
              </View>
              <Text 
                style={[
                  styles.englishVerse, 
                  { 
                    color: isActive ? T.dark ? '#fff' : '#000' : T.muted, 
                    opacity: isActive ? 1 : 0.7,
                    fontWeight: isActive ? '500' : '400'
                  }
                ]}
              >
                {v.text_en}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={() => loading ? (
          <ActivityIndicator color={T.accent} style={{ marginTop: 40 }} />
        ) : null}
        ListFooterComponent={() => <View style={{ height: 120 }} />}
        contentContainerStyle={styles.verseList}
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
    fontStyle: 'italic',
    fontWeight: '500',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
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
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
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
    borderBottomWidth: 1,
    marginVertical: 2,
  },
  verseRow: {
    flexDirection: 'row-reverse',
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
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
  },
  arabicVerse: {
    flex: 1,
    fontSize: 26,
    lineHeight: 52,
    textAlign: 'right',
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
  },
  englishVerse: {
    marginTop: 12,
    fontSize: 16,
    fontStyle: 'italic',
    lineHeight: 24,
    paddingLeft: 40,
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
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
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
    textAlign: 'center',
  }
});
