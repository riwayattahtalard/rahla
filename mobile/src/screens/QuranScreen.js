import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Touchable, Reveal, ProgressBar, Skeleton } from '../components/motion';
import { Page } from '../theme';
import { IslamicPattern } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import { fmt } from '../learn/format';
import { FONTS } from '../fonts';
import { useAuth } from '../context/AuthContext';
import { GuestInvite } from '../components/AccountGate';
import { devLog } from '../utils/devLog';

export default function QuranScreen({ T, navigation }) {
  const { t } = useLanguage();
  const { isGuest } = useAuth();
  const [tab, setTab] = useState('surah');
  const [surahs, setSurahs] = useState([]);
  const [juzList, setJuzList] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [notes, setNotes] = useState([]);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProgress = React.useCallback(async () => {
    try {
      const data = await api.getQuranProgress();
      if (data) setProgress(data);
    } catch (e) {}
  }, []);

  const fetchSurahs = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getSurahs();
      if (Array.isArray(data)) setSurahs(data);
    } catch (e) {
      devLog(e);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchJuz = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getJuzList();
      if (Array.isArray(data)) setJuzList(data);
    } catch (e) {
      devLog(e);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBookmarks = React.useCallback(async () => {
    setLoading(true);
    try {
      const [data, noteList] = await Promise.all([api.getBookmarks(), api.getNotes()]);
      if (Array.isArray(data)) setBookmarks(data);
      if (Array.isArray(noteList)) setNotes(noteList);
    } catch (e) {
      devLog(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      fetchProgress();
      if (tab === 'surah') fetchSurahs();
      if (tab === 'juz') fetchJuz();
      if (tab === 'bookmark') fetchBookmarks();
    }, [tab, fetchSurahs, fetchJuz, fetchBookmarks, fetchProgress])
  );

  const lastReadSurah = surahs.find(s => s.number === progress?.surah_number);
  const percent = lastReadSurah ? Math.round((progress.ayah_number / lastReadSurah.ayahs_count) * 100) : 0;

  return (
    <Page T={T} pad={false}>
      {/* Custom Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.topTitle, { color: T.ink }]}>Al-Qur’an</Text>
          <Text style={[styles.topArabic, { color: T.muted }]}>القرآن الكريم</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Touchable style={styles.searchBtn} onPress={() => navigation.navigate('Khatm')} accessibilityRole="button" accessibilityLabel={t('khatm')}>
            <Ionicons name="calendar-outline" size={20} color={T.ink} />
          </Touchable>
          <Touchable style={styles.searchBtn} onPress={() => navigation.navigate('Mushaf')} accessibilityRole="button" accessibilityLabel={t('mushaf')}>
            <Ionicons name="book-outline" size={20} color={T.ink} />
          </Touchable>
          <Touchable style={styles.searchBtn} onPress={() => navigation.navigate('Search')} accessibilityRole="button" accessibilityLabel={t('search')}>
            <Ionicons name="search" size={20} color={T.ink} />
          </Touchable>
        </View>
      </View>

      {/* Last Read Card */}
      <Touchable 
        onPress={() => (progress
          ? navigation.navigate('QuranReader', {
            n: progress.surah_number,
            title: lastReadSurah?.name_en || 'Surah',
            startAyah: progress.ayah_number,
            startAudioPos: progress.audio_position,
          })
          // Nothing read yet: the card starts at the beginning.
          : navigation.navigate('QuranReader', { n: 1, title: 'Al-Fatiha' }))}
        style={styles.lastReadWrapper}
      >
        <View style={[styles.lastReadCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
          <IslamicPattern color={T.accent} opacity={0.1} size={44} />
          <View style={styles.lastReadContent}>
            <Text style={[styles.label, { color: T.muted }]}>{t('continue_reading_caps')}</Text>
            <View style={styles.surahRow}>
              <Text style={[styles.surahEn, { color: T.ink }]}>{lastReadSurah?.name_en || 'Al-Fatiha'}</Text>
              <Text style={[styles.surahAr, { color: T.accentDeep }]}>{lastReadSurah?.name_ar || (progress ? '' : 'الفاتحة')}</Text>
            </View>
            <Text style={[styles.verseInfo, { color: T.muted }]}>
              {progress ? fmt(t('verse_juz'), { a: progress.ayah_number, j: progress.juz_number }) : t('start_journey')}
            </Text>
            <ProgressBar progress={percent / 100} color={T.accent} track={T.hairline} style={styles.progressBar} />
          </View>
        </View>
      </Touchable>

      {/* Tabs */}
      <View style={[styles.tabs, { borderBottomColor: T.hairline }]}>
        {[['surah', t('tab_surah')], ['juz', t('tab_juz')], ['bookmark', t('saved')]].map(([id, label]) => (
          <Touchable 
            key={id} 
            onPress={() => setTab(id)}
            style={[styles.tabBtn, tab === id && { borderBottomColor: T.accent }]}
          >
            <Text style={[styles.tabText, { color: tab === id ? T.ink : T.muted }]}>{label}</Text>
          </Touchable>
        ))}
      </View>

      {/* List Content */}
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={{ paddingHorizontal: 22, gap: 18, marginTop: 20 }}>
            {[0, 1, 2, 3, 4, 5].map(i => (
              <Skeleton key={i} height={44} radius={12} color={T.dark ? 'rgba(255,255,255,0.07)' : T.surfaceDeep} />
            ))}
          </View>
        ) : (
          <>
            {tab === 'surah' && surahs.map((s, i) => (
              <Reveal key={s.number} index={i} delay={35}>
              <Touchable 
                onPress={() => navigation.navigate('QuranReader', { n: s.number, title: s.name_en })}
                style={[styles.listItem, { borderBottomColor: T.hairline }]}
              >
                <View style={styles.numberBox}>
                  <Svg width="36" height="36" viewBox="0 0 36 36" style={styles.svgAbs}>
                    <Path d="M18 2 L26 7 L34 18 L26 29 L18 34 L10 29 L2 18 L10 7 Z" fill="none" stroke={T.accent} strokeWidth="1" opacity="0.6" />
                  </Svg>
                  <Text style={[styles.number, { color: T.accentDeep }]}>{s.number}</Text>
                </View>
                <View style={styles.surahDetails}>
                  <Text style={[styles.enName, { color: T.ink }]}>{s.name_en}</Text>
                  <Text style={[styles.subName, { color: T.muted }]}>{t(`revelation_${(s.revelation_type || '').toLowerCase()}`).toUpperCase()} · {s.ayahs_count} {t('verses_short')}</Text>
                </View>
                <Text style={[styles.arName, { color: T.ink }]}>{s.name_ar}</Text>
              </Touchable>
              </Reveal>
            ))}

            {tab === 'juz' && juzList.map((j, i) => (
              <Reveal key={j.number} index={i} delay={35}>
              <Touchable 
                onPress={() => navigation.navigate('QuranReader', { n: j.surah_number, juz: j.number, title: `Juz ${j.number}` })}
                style={[styles.listItem, { borderBottomColor: T.hairline }]}
              >
                <View style={styles.numberBox}>
                   <Text style={[styles.number, { color: T.accentDeep }]}>{j.number}</Text>
                </View>
                <View style={styles.surahDetails}>
                  <Text style={[styles.enName, { color: T.ink }]}>Juz {j.number}</Text>
                  <Text style={[styles.subName, { color: T.muted }]}>Starts with {j.start_surah}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={T.muted} />
              </Touchable>
              </Reveal>
            ))}

            {tab === 'bookmark' && isGuest && <GuestInvite T={T} compact />}

            {tab === 'bookmark' && !isGuest && !loading && bookmarks.length === 0 && notes.length === 0 && (
              <View style={styles.emptyBox}>
                <Ionicons name="bookmark-outline" size={40} color={T.hairlineStrong} />
                <Text style={[styles.emptyText, { color: T.muted }]}>{t('bookmarks_empty')}</Text>
              </View>
            )}

            {tab === 'bookmark' && bookmarks.map((b, idx) => (
              <Reveal key={`${b.entity_type}-${b.entity_id}`} index={idx} delay={35}>
              <Touchable
                onPress={() => navigation.navigate('QuranReader', {
                  n: b.surah_number,
                  title: b.surah_name_en,
                  startAyah: b.ayah_number || undefined,
                })}
                style={[styles.listItem, { borderBottomColor: T.hairline }]}
              >
                <Ionicons name="bookmark" size={20} color={T.accent} />
                <View style={styles.surahDetails}>
                  <Text style={[styles.enName, { color: T.ink }]}>
                    {b.ayah_number ? `${b.surah_name_en} · ${b.ayah_number}` : b.surah_name_en}
                  </Text>
                  {!!b.text_ar && (
                    <Text numberOfLines={1} style={[styles.bookmarkAr, { color: T.muted }]}>{b.text_ar}</Text>
                  )}
                </View>
                <Text style={[styles.bookmarkSurahAr, { color: T.accentDeep }]}>{b.surah_name_ar}</Text>
                <Ionicons name="chevron-forward" size={16} color={T.muted} />
              </Touchable>
              </Reveal>
            ))}

            {tab === 'bookmark' && notes.length > 0 && (
              <Text style={[styles.sectionLabel, { color: T.muted }]}>{t('my_notes')}</Text>
            )}
            {tab === 'bookmark' && notes.map((x, idx) => (
              <Reveal key={`note-${x.surah_number}:${x.ayah_number}`} index={bookmarks.length + idx} delay={35}>
              <Touchable
                onPress={() => navigation.navigate('QuranReader', { n: x.surah_number, title: x.surah_name_en, startAyah: x.ayah_number })}
                style={[styles.listItem, { borderBottomColor: T.hairline }]}
              >
                <Ionicons name="create-outline" size={20} color={T.accent} />
                <View style={styles.surahDetails}>
                  <Text style={[styles.enName, { color: T.ink }]}>{`${x.surah_name_en} · ${x.ayah_number}`}</Text>
                  <Text numberOfLines={2} style={[styles.noteText, { color: T.muted }]}>{x.note}</Text>
                </View>
                <Text style={[styles.bookmarkSurahAr, { color: T.accentDeep }]}>{x.surah_name_ar}</Text>
                <Ionicons name="chevron-forward" size={16} color={T.muted} />
              </Touchable>
              </Reveal>
            ))}
          </>
        )}
        <View style={{ height: 100 }} />
      </ScrollView>
    </Page>
  );
}


const styles = StyleSheet.create({
  emptyBox: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 40, gap: 12 },
  emptyText: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
  bookmarkAr: { fontSize: 15, fontFamily: FONTS.quran, textAlign: 'right', marginTop: 4 },
  bookmarkSurahAr: { fontSize: 16, fontFamily: FONTS.arabic, marginRight: 8 },
  sectionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 22, marginBottom: 4, marginHorizontal: 22, textTransform: 'uppercase' },
  noteText: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  topBar: {
    paddingHorizontal: 22,
    paddingTop: 56,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  topTitle: {
    fontSize: 28,
    fontFamily: FONTS.serifItalic,
  },
  topArabic: {
    fontSize: 14,
    fontFamily: FONTS.arabic,
    marginTop: -4,
  },
  searchBtn: {
    padding: 8,
  },
  lastReadWrapper: {
    paddingHorizontal: 22,
    marginTop: 4,
  },
  lastReadCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    position: 'relative',
    overflow: 'hidden',
  },
  lastReadContent: {
    zIndex: 1,
  },
  label: {
    fontSize: 11,
    letterSpacing: 1.5,
    fontWeight: '600',
  },
  surahRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 12,
    marginTop: 10,
  },
  surahEn: {
    fontSize: 26,
    fontWeight: '500',
    fontFamily: FONTS.serifItalic,
  },
  surahAr: {
    fontSize: 20,
    fontFamily: FONTS.arabic,
  },
  verseInfo: {
    fontSize: 12,
    marginTop: 4,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 22,
    marginTop: 20,
    gap: 22,
    borderBottomWidth: 1,
  },
  tabBtn: {
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: {
    fontSize: 16,
    fontFamily: FONTS.serifItalic,
  },
  list: {
    paddingTop: 4,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 14,
  },
  numberBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgAbs: {
    position: 'absolute',
  },
  number: {
    fontSize: 14,
    fontWeight: '500',
    fontFamily: FONTS.serifItalic,
  },
  surahDetails: {
    flex: 1,
  },
  enName: {
    fontSize: 17,
    fontWeight: '500',
    fontFamily: FONTS.serif,
  },
  subName: {
    fontSize: 11,
    marginTop: 2,
  },
  arName: {
    fontSize: 22,
    fontFamily: FONTS.arabic,
  }
});
