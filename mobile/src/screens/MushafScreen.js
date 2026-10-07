import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Dimensions, ActivityIndicator, Modal, Share } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import * as SecureStore from 'expo-secure-store';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../theme';
import { Touchable, Burst } from '../components/motion';
import { useLanguage } from '../context/LanguageContext';
import { useAudio } from '../context/AudioContext';
import { api } from '../api';
import { useMount } from '../utils/hooks';
import { maybeAskForReview } from '../review';
import { FONTS } from '../fonts';

const TOTAL_PAGES = 604;
const LAST_PAGE_KEY = 'mushafLastPage';
const { width: SCREEN_W } = Dimensions.get('window');

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arabicNumber = (n) => String(n).replace(/\d/g, d => AR_DIGITS[d]);
const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

// Pages already fetched this session; the mushaf is browsed back and forth a lot.
const pageCache = new Map();
let cacheTag = '';

/**
 * Madani mushaf, one page per screen, turning right-to-left like a printed
 * mushaf. Params: { page?, khatm?: { dayIndex, fromPage, toPage } }.
 */
export default function MushafScreen({ T, navigation, route }) {
  const { t, lang } = useLanguage();
  const { selectedReciter } = useAudio();
  const khatm = route.params?.khatm;
  const [page, setPage] = useState(route.params?.page || khatm?.fromPage || null);
  const [selected, setSelected] = useState(null);
  const [marking, setMarking] = useState(false);
  const [celebrate, setCelebrate] = useState(0);
  const listRef = useRef(null);

  // Resume where the reader stopped, unless a page was requested.
  useMount(() => {
    if (page) return;
    SecureStore.getItemAsync(LAST_PAGE_KEY)
      .then(v => setPage(Math.min(TOTAL_PAGES, Math.max(1, Number(v) || 1))))
      .catch(() => setPage(1));
  });

  const onViewable = useRef(({ viewableItems }) => {
    const p = viewableItems[0]?.item;
    if (p) {
      setPage(p);
      SecureStore.setItemAsync(LAST_PAGE_KEY, String(p)).catch(() => {});
    }
  }).current;

  const load = useCallback(async (p) => {
    // Pages hold translations and audio: another language or reciter starts afresh.
    const tag = `${lang}:${selectedReciter?.id || 1}`;
    if (tag !== cacheTag) { pageCache.clear(); cacheTag = tag; }
    if (pageCache.has(p)) return pageCache.get(p);
    const ayahs = await api.getPage(p, lang, selectedReciter?.id || 1);
    if (ayahs.length) pageCache.set(p, ayahs);
    return ayahs;
  }, [lang, selectedReciter?.id]);

  const markPortionRead = async () => {
    setMarking(true);
    try {
      const res = await api.markKhatmDay(khatm.dayIndex, true);
      if (res && !res.error) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setCelebrate(c => c + 1);
        setTimeout(() => navigation.goBack(), 1100);
        maybeAskForReview();
      }
    } finally {
      setMarking(false);
    }
  };

  if (!page) {
    return <Page T={T} scroll={false}><View style={styles.center}><ActivityIndicator color={T.accent} /></View></Page>;
  }

  const pages = Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1);
  const inPortion = khatm && page >= khatm.fromPage && page <= khatm.toPage;

  return (
    <Page T={T} pad={false} scroll={false}>
      <View style={styles.topBar}>
        <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={[styles.topTitle, { color: T.ink }]}>{t('mushaf')}</Text>
          <Text style={[styles.topSub, { color: T.muted }]}>{t('page_n', { n: page })} · {pageCache.get(page)?.[0] ? t('juz_n', { n: pageCache.get(page)[0].juz_number }) : ''}</Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      <FlatList
        ref={listRef}
        data={pages}
        horizontal
        inverted
        pagingEnabled
        initialScrollIndex={page - 1}
        getItemLayout={(_, i) => ({ length: SCREEN_W, offset: SCREEN_W * i, index: i })}
        windowSize={3}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        keyExtractor={p => String(p)}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => (
          <MushafPage n={item} load={load} T={T} onSelect={setSelected} selected={selected} />
        )}
      />

      {khatm && (
        <View style={[styles.khatmBar, { backgroundColor: T.surface, borderColor: T.hairline }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.khatmLabel, { color: T.muted }]}>{t('todays_portion')}</Text>
            <Text style={[styles.khatmPages, { color: T.ink }]}>{t('pages_range', { a: khatm.fromPage, b: khatm.toPage })}</Text>
          </View>
          <Touchable
            haptic
            disabled={marking}
            onPress={markPortionRead}
            style={[styles.khatmBtn, { backgroundColor: inPortion || page > khatm.toPage ? T.accent : T.hairlineStrong }]}
          >
            {marking ? <ActivityIndicator color="#fff" /> : <Text style={styles.khatmBtnText}>{t('mark_read')}</Text>}
          </Touchable>
          <Burst trigger={celebrate} color={T.accent} radius={110} />
        </View>
      )}

      <AyahSheet ayah={selected} T={T} t={t} onClose={() => setSelected(null)} navigation={navigation} />
    </Page>
  );
}

function MushafPage({ n, load, T, onSelect, selected }) {
  const [ayahs, setAyahs] = useState(pageCache.get(n) || null);
  useEffect(() => {
    let alive = true;
    // Cached pages resolve at once with the same array: no re-render.
    load(n).then(a => alive && setAyahs(a)).catch(() => alive && setAyahs((cur) => cur || []));
    return () => { alive = false; };
  }, [n, load]);

  if (!ayahs) {
    return <View style={[styles.page, styles.center]}><ActivityIndicator color={T.accent} /></View>;
  }

  // Group consecutive ayahs by surah so each surah start gets its header.
  const blocks = [];
  for (const a of ayahs) {
    const last = blocks[blocks.length - 1];
    if (!last || last.surah !== a.surah_number) blocks.push({ surah: a.surah_number, name: a.surah_name_ar, ayahs: [a] });
    else last.ayahs.push(a);
  }

  return (
    <Animated.ScrollView entering={FadeIn.duration(250)} style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
      {blocks.map(b => (
        <View key={b.surah}>
          {b.ayahs[0].number_in_surah === 1 && (
            <View style={styles.surahStart}>
              <View style={[styles.surahBanner, { borderColor: T.accent, backgroundColor: T.accent + '14' }]}>
                <Text style={[styles.surahName, { color: T.accentDeep }]}>سُورَةُ {b.name}</Text>
              </View>
              {b.surah !== 1 && b.surah !== 9 && <Text style={[styles.basmala, { color: T.ink }]}>{BASMALA}</Text>}
            </View>
          )}
          <Text style={[styles.text, { color: T.ink }]}>
            {b.ayahs.map(a => {
              const isSel = selected?.id === a.id;
              return (
                <Text
                  key={a.id}
                  onPress={() => onSelect(isSel ? null : a)}
                  style={isSel ? { backgroundColor: T.accent + '30' } : null}
                >
                  {a.text_ar}
                  <Text style={[styles.ayahMark, { color: T.accent }]}> ﴿{arabicNumber(a.number_in_surah)}﴾ </Text>
                </Text>
              );
            })}
          </Text>
        </View>
      ))}
      <Text style={[styles.pageNumber, { color: T.muted }]}>{arabicNumber(n)}</Text>
    </Animated.ScrollView>
  );
}

// Translation + quick actions for the tapped ayah.
function AyahSheet({ ayah, T, t, onClose, navigation }) {
  if (!ayah) return null;
  const ref = `${ayah.surah_name_en} ${ayah.surah_number}:${ayah.number_in_surah}`;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Touchable activeOpacity={1} style={styles.overlay} onPress={onClose}>
        <Animated.View entering={SlideInDown.springify().damping(20)} style={[styles.sheet, { backgroundColor: T.page }]}>
          <Text style={[styles.sheetRef, { color: T.accentDeep }]}>{ref}</Text>
          <Text style={[styles.sheetTranslation, { color: T.ink }]}>{ayah.translation || ayah.text_en}</Text>
          <View style={styles.sheetActions}>
            <Touchable
              onPress={() => { onClose(); navigation.navigate('ShareVerse', { ayah }); }}
              style={[styles.sheetBtn, { borderColor: T.hairlineStrong }]}
            >
              <Ionicons name="image-outline" size={16} color={T.ink} />
              <Text style={{ color: T.ink, fontWeight: '600' }}>{t('share_image')}</Text>
            </Touchable>
            <Touchable
              onPress={() => { onClose(); navigation.navigate('Recitation', { practice: { surah_number: ayah.surah_number, ayah_number: ayah.number_in_surah, title: ref }, steps: ['read'] }); }}
              style={[styles.sheetBtn, { borderColor: T.hairlineStrong }]}
            >
              <Ionicons name="mic-outline" size={16} color={T.ink} />
              <Text style={{ color: T.ink, fontWeight: '600' }}>{t('practice')}</Text>
            </Touchable>
            <Touchable
              onPress={() => Share.share({ message: `${ayah.text_ar}\n\n${ayah.translation || ayah.text_en || ''}\n\n— ${ref}` }).catch(() => {})}
              style={[styles.sheetBtn, { borderColor: T.hairlineStrong }]}
             accessibilityRole="button" accessibilityLabel={t('share')}>
              <Ionicons name="share-outline" size={16} color={T.ink} />
            </Touchable>
          </View>
        </Animated.View>
      </Touchable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 10, paddingBottom: 6 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 18, fontFamily: FONTS.serifItalic },
  topSub: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, marginTop: 2 },
  page: { width: SCREEN_W },
  pageContent: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 110 },
  surahStart: { alignItems: 'center', marginTop: 10, marginBottom: 6 },
  surahBanner: { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 26, paddingVertical: 6 },
  surahName: { fontSize: 22, fontFamily: FONTS.arabic },
  basmala: { fontSize: 24, fontFamily: FONTS.quran, marginTop: 10, lineHeight: 48 },
  text: { fontSize: 23, lineHeight: 50, fontFamily: FONTS.quran, textAlign: 'justify', writingDirection: 'rtl' },
  ayahMark: { fontSize: 18 },
  pageNumber: { textAlign: 'center', marginTop: 18, fontSize: 14, fontFamily: FONTS.arabic },
  khatmBar: { position: 'absolute', left: 14, right: 14, bottom: 24, borderRadius: 20, borderWidth: 1, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  khatmLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  khatmPages: { fontSize: 15, fontWeight: '700', marginTop: 2 },
  khatmBtn: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, minWidth: 110, alignItems: 'center' },
  khatmBtnText: { color: '#fff', fontWeight: '800' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 36 },
  sheetRef: { fontSize: 12, fontWeight: '800', letterSpacing: 0.8, marginBottom: 8 },
  sheetTranslation: { fontSize: 16, lineHeight: 24 },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  sheetBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
});
