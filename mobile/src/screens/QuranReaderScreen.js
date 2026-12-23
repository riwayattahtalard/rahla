import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Alert, FlatList, Modal, Platform, ToastAndroid } from 'react-native';
import Animated, { FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Touchable, Skeleton, Reveal } from '../components/motion';
import { Page } from '../theme';
import { IslamicPattern, Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import Svg, { Path } from 'react-native-svg';

import { useAudio } from '../context/AudioContext';
import { api } from '../api';
import ReciterSelectionModal from '../components/ReciterSelectionModal';
import LanguageSelectionModal from '../components/LanguageSelectionModal';
import { CacheManager } from '../utils/CacheManager';
import * as SecureStore from 'expo-secure-store';
import TafsirModal from '../components/TafsirModal';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { askForAccount } from '../components/AccountGate';
import { FONTS } from '../fonts';
import WordSheet from '../components/WordSheet';
import HifzSheet from '../components/HifzSheet';
import NoteSheet from '../components/NoteSheet';
import { buildRepeatPlan } from '../quran/repeat';
import { useLatest } from '../utils/hooks';
import { normalizeWord } from '../learn/alignment';
import { resolveSurahAudioUrl, reciterOffset, playSegment } from '../learn/audio';
import {
  needsBasmala, ayahKey, activeVerseIndex, activeWordKey, startPositionFor, nextSurahStart, readingPosition,
} from '../quran/reader';
import { devLog } from '../utils/devLog';

const BASMALA = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';

// Text sizes the reader can choose (kept on the phone).
const SIZES_KEY = 'readerTextSizes';
const DEFAULT_SIZES = { arabic: 26, translation: 16 };
const SIZE_LIMITS = { arabic: [20, 44], translation: [13, 24] };
// Play on with the next surah when one ends (kept on the phone).
const AUTO_NEXT_KEY = 'quranAutoNext';

export default function QuranReaderScreen({ T, navigation, route }) {
  const params = route.params || {};
  // Route params may arrive as text (bookmarks, search): numbers from here on.
  const juz = params.juz ? Number(params.juz) : null;
  const n = Number(params.n) || 1; // the surah (in juz mode: the juz's first surah)
  const startAyah = params.startAyah ? Number(params.startAyah) : null;
  const startAudioPos = Number(params.startAudioPos) || 0;

  const { playTrack, stopPlayback, togglePlayback, currentTrack, isPlaying, position, selectedReciter, repeat, startRepeat, stopRepeat } = useAudio();
  const { lang: appLang, t } = useLanguage();
  const { isGuest, leaveGuest } = useAuth();
  const [verses, setVerses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showTafsir, setShowTafsir] = useState(false);
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const [selectedAyahForTafsir, setSelectedAyahForTafsir] = useState(null);
  const [tafsirInsight, setTafsirInsight] = useState(null);
  const [showReciters, setShowReciters] = useState(false);
  const [showLanguages, setShowLanguages] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const [sizes, setSizes] = useState(DEFAULT_SIZES);
  const [showSizes, setShowSizes] = useState(false);
  useEffect(() => {
    SecureStore.getItemAsync(SIZES_KEY).then((v) => { if (v) setSizes({ ...DEFAULT_SIZES, ...JSON.parse(v) }); }).catch(() => {});
  }, []);
  const changeSize = (kind, delta) => {
    setSizes((cur) => {
      const [min, max] = SIZE_LIMITS[kind];
      const next = { ...cur, [kind]: Math.max(min, Math.min(max, cur[kind] + delta)) };
      SecureStore.setItemAsync(SIZES_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };
  const isRTL = selectedLanguage === 'ar' || selectedLanguage === 'ur';

  // Listen & memorise: the sheet opens at a verse (index), or is closed (null).
  const [hifzAt, setHifzAt] = useState(null);
  const openHifz = useCallback((i) => setHifzAt(i), []);
  const [autoNext, setAutoNext] = useState(false);
  useEffect(() => {
    SecureStore.getItemAsync(AUTO_NEXT_KEY).then((v) => setAutoNext(v === '1')).catch(() => {});
  }, []);
  const changeAutoNext = (on) => {
    setAutoNext(on);
    SecureStore.setItemAsync(AUTO_NEXT_KEY, on ? '1' : '0').catch(() => {});
  };

  // Surah names (the list is cached): titles, juz dividers, audio labels.
  const [surahNames, setSurahNames] = useState({});
  useEffect(() => {
    let alive = true;
    api.getSurahs().then((list) => {
      if (!alive) return;
      const names = {};
      list.forEach((s) => { names[s.number] = { ar: s.name_ar, en: s.name_en }; });
      setSurahNames(names);
    });
    return () => { alive = false; };
  }, []);
  const title = params.title || (juz ? t('juz_n', { n: juz }) : surahNames[n]?.en) || `${t('surah')} ${n}`;
  const surahLabel = useCallback((s) => `${t('surah')} ${surahNames[s]?.en || s}`, [surahNames, t]);

  // The verse whose actions are open (tapped by the reader). Without one, the
  // verse being recited shows its actions.
  const [selectedIdx, setSelectedIdx] = useState(null);

  // Ayah bookmarks ("2:255").
  const [bookmarks, setBookmarks] = useState(() => new Set());
  useEffect(() => {
    let alive = true;
    api.getBookmarks().then((list) => {
      if (alive) setBookmarks(new Set(list.filter((b) => b.entity_type === 'ayah').map((b) => b.entity_id)));
    });
    return () => { alive = false; };
  }, []);

  // Personal notes on verses ("2:255" → text), shown under the verse.
  const [notes, setNotes] = useState(() => new Map());
  const [noteTarget, setNoteTarget] = useState(null); // { key, surah, ayah, title, textAr, note }
  useEffect(() => {
    let alive = true;
    api.getNotes().then((list) => {
      if (alive) setNotes(new Map(list.map((x) => [ayahKey(x.surah_number, x.ayah_number), x.note])));
    });
    return () => { alive = false; };
  }, []);

  // ── Recitation state ────────────────────────────────────────────────────
  // A Quran track's id is its surah number: only that surah's verses follow it
  // (a juz holds several surahs; another surah may be playing in the background).
  const playingSurah = currentTrack?.id ? Number(currentTrack.id) : null;
  const playingHere = !!playingSurah && verses.some((v) => Number(v.surah_number) === playingSurah);
  const offsetMs = playingSurah ? reciterOffset(playingSurah, selectedReciter) : 0;
  const activeAyahIdx = isPlaying && playingHere ? activeVerseIndex(verses, playingSurah, position, offsetMs) : -1;
  const activeWord = activeAyahIdx >= 0 ? activeWordKey(verses[activeAyahIdx], position, offsetMs) : -1;
  const shownIdx = selectedIdx ?? activeAyahIdx;
  // A memorisation repeat running on this surah's recitation.
  const repeatHere = !!repeat && playingHere;

  // Latest values for listeners registered once.
  const live = useRef({});
  live.current = { isPlaying, playingHere, position, verses, activeAyahIdx, currentTrack };

  // Word-by-word: tapping a word shows its meaning and can play it alone.
  const [wordTarget, setWordTarget] = useState(null);
  const wordAudio = useRef(null);
  const openWord = useCallback((v, words, wIdx) => {
    // Word positions count real words only (pause/waqf marks are separate tokens here).
    const wordPosition = words.slice(0, wIdx + 1).filter(w => normalizeWord(w)).length;
    const surah = Number(v.surah_number) || n;
    const seg = (v.word_timings || []).find(s => s[0] === wIdx + 1);
    const onPlay = seg ? async () => {
      wordAudio.current?.stop();
      if (live.current.isPlaying) stopPlayback();
      const offset = reciterOffset(surah, selectedReciter);
      const url = await resolveSurahAudioUrl(surah, selectedReciter);
      wordAudio.current = await playSegment(url, seg[1] + offset, seg[2] + offset).catch(() => null);
    } : undefined;
    if (normalizeWord(words[wIdx])) setWordTarget({ surah, ayah: v.number_in_surah, position: wordPosition, text: words[wIdx], onPlay });
  }, [n, selectedReciter, stopPlayback]);
  useEffect(() => () => wordAudio.current?.stop(), []);

  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const flatListRef = useRef(null);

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

  // The downloaded file is the very URL the player uses (reciter templates included).
  const checkOfflineStatus = async () => {
    if (juz) return; // offline audio is downloaded surah by surah
    const url = await resolveSurahAudioUrl(n, selectedReciter).catch(() => null);
    setIsOfflineReady(!!url && await CacheManager.isCached(url));
  };

  useEffect(() => {
    fetchContent();
    checkOfflineStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, juz, selectedReciter?.id]);

  // Opening a surah counts once (not again when the reciter changes).
  useEffect(() => {
    api.logEvent('view_content', juz ? 'juz' : 'surah', String(juz || n));
  }, [n, juz]);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const url = await resolveSurahAudioUrl(n, selectedReciter);
      await CacheManager.download(url, (p) => setDownloadProgress(p));
      setIsOfflineReady(true);
      Alert.alert(t('success'), t('surah_downloaded'));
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

  const handleShowTafsir = useCallback(async (ayah) => {
    setSelectedAyahForTafsir(ayah.number_in_surah);
    setShowTafsir(true);
    setTafsirLoading(true);
    try {
      const insight = await api.getTafsir(ayah.surah_number || n, ayah.number_in_surah, isRTL ? 'ar' : appLang);
      setTafsirInsight(insight);
    } catch (e) {
      devLog('Tafsir error:', e);
    } finally {
      setTafsirLoading(false);
    }
  }, [n, isRTL, appLang]);

  // ── Opening at a verse ──────────────────────────────────────────────────
  // The list is mounted once the verses are there, with every row up to the
  // target already rendered, so the jump lands at once (rows have no fixed
  // height to compute it from).
  const startIdx = useMemo(() => {
    if (!startAyah || !verses.length) return -1;
    const surah = params.startSurah ? Number(params.startSurah) : n;
    return verses.findIndex(v => Number(v.number_in_surah) === startAyah && Number(v.surah_number || n) === surah);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verses.length > 0]);
  useEffect(() => {
    if (startIdx < 1) return;
    const timer = setTimeout(() => {
      flatListRef.current?.scrollToIndex({ index: startIdx, animated: false, viewPosition: 0.05 });
    }, 50);
    return () => clearTimeout(timer);
  }, [startIdx]);

  // ── Reading position ("Continue reading") ───────────────────────────────
  // Saved from what is on screen when reading silently, from the recited verse
  // (with the audio position) while listening.
  const readRef = useRef(null);
  const savedRef = useRef(null);
  // Verses read in this visit (on screen ≥ 1.5 s): they count towards
  // "read N verses" goals when the reader closes.
  const seenRef = useRef(new Set());
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    const v = readingPosition(viewableItems);
    if (v) readRef.current = v;
    viewableItems.forEach((it) => {
      if (it.isViewable && it.item) seenRef.current.add(ayahKey(it.item.surah_number, it.item.number_in_surah));
    });
  }).current;
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60, minimumViewTime: 1500 }).current;
  useEffect(() => {
    const saveReading = () => {
      const v = readRef.current;
      if (!v || live.current.isPlaying) return;
      const key = ayahKey(v.surah_number || n, v.number_in_surah);
      if (savedRef.current === key) return;
      savedRef.current = key;
      api.updateQuranProgress(Number(v.surah_number) || n, v.number_in_surah, v.juz_number, 0);
    };
    const timer = setInterval(saveReading, 5000);
    return () => {
      clearInterval(timer);
      saveReading();
      const count = Math.min(seenRef.current.size, 300);
      if (count > 0) api.logEvent('read_ayahs', juz ? 'juz' : 'surah', String(juz || n), { count });
      seenRef.current = new Set();
    };
  }, [n, juz]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      const { isPlaying: playing, playingHere: here, verses: list, activeAyahIdx: idx, position: pos, currentTrack: track } = live.current;
      // Save progress one last time before leaving
      if (playing && list[idx]) {
        const v = list[idx];
        api.updateQuranProgress(v.surah_number, v.number_in_surah, v.juz_number, pos);
      }

      if (!track || !playing || !here) return;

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
  }, [navigation, stopPlayback, t]);

  // ── Playback ────────────────────────────────────────────────────────────
  const versesRef = useRef(verses);
  versesRef.current = verses;

  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  // When a surah's recitation ends: the next surah of the juz, or, when the
  // listener chose it, the next surah of the Quran (the reader follows it if open).
  const afterSurah = useLatest((surah) => {
    if (juz) {
      const next = nextSurahStart(versesRef.current, surah);
      if (next) playFrom(next);
      return;
    }
    if (!autoNext || surah >= 114) return;
    playFrom({ surah_number: surah + 1, number_in_surah: 1 });
    if (mounted.current && surah === n) {
      navigation.setParams({ n: surah + 1, title: undefined, startAyah: undefined, startSurah: undefined, startAudioPos: undefined });
    }
  });

  /** Plays the surah file of `verse` from that verse (or from resumeMs). */
  const playFrom = useCallback(async (verse, { resumeMs } = {}) => {
    const surah = Number(verse?.surah_number) || n;
    setSelectedIdx(null);
    api.logEvent('play_audio', 'surah', String(surah), { reciter: selectedReciter?.name });
    const url = await resolveSurahAudioUrl(surah, selectedReciter);
    const start = resumeMs ?? startPositionFor(verse, reciterOffset(surah, selectedReciter));
    playTrack(url, surahLabel(surah), selectedReciter?.name || 'Mishary Alafasy', start, String(surah), { onFinish: () => afterSurah.current(surah) });
  }, [n, selectedReciter, playTrack, surahLabel, afterSurah]);

  /** Repeats verses fromIdx..toIdx (one surah) for memorising, see quran/repeat.js. */
  const startHifz = useCallback(async ({ fromIdx, toIdx, each, times }) => {
    setHifzAt(null);
    const surah = Number(verses[fromIdx]?.surah_number) || n;
    const passage = verses.slice(fromIdx, toIdx + 1)
      .filter((v) => (Number(v.surah_number) || n) === surah)
      .map((v) => ({ ...v, surah_number: surah }));
    const plan = buildRepeatPlan(passage, { each, times }, reciterOffset(surah, selectedReciter));
    if (!plan) { Alert.alert(t('error'), t('learn_no_audio')); return; }
    setSelectedIdx(null);
    api.logEvent('play_audio', 'surah', String(surah), { reciter: selectedReciter?.name });
    try {
      const url = await resolveSurahAudioUrl(surah, selectedReciter);
      await playTrack(url, surahLabel(surah), selectedReciter?.name || 'Mishary Alafasy', Math.max(1, plan.segments[0].startMs), String(surah));
      startRepeat(plan);
    } catch (_e) {
      Alert.alert(t('error'), t('learn_no_audio'));
    }
  }, [verses, n, selectedReciter, playTrack, startRepeat, surahLabel, t]);

  const resumed = useRef(false);
  const onPlayPress = () => {
    if (currentTrack && playingHere) { togglePlayback(); return; }
    if (!verses.length) return;
    // "Continue listening" opens with the saved audio position: use it once.
    if (!juz && startAudioPos > 0 && !resumed.current) {
      resumed.current = true;
      playFrom(verses[0], { resumeMs: startAudioPos });
      return;
    }
    playFrom(verses[0]); // a juz may start in the middle of a surah
  };

  useEffect(() => {
    if (activeAyahIdx === -1 || !verses[activeAyahIdx]) return;
    const v = verses[activeAyahIdx];
    savedRef.current = ayahKey(v.surah_number, v.number_in_surah);
    api.updateQuranProgress(v.surah_number, v.number_in_surah, v.juz_number, live.current.position);
    // Follow the recitation, unless the reader has opened another verse.
    if (selectedIdx === null) {
      flatListRef.current?.scrollToIndex({ index: activeAyahIdx, animated: true, viewPosition: 0.3 });
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAyahIdx]);

  // ── Verse actions ───────────────────────────────────────────────────────
  const toggleSelect = useCallback((i) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedIdx((cur) => (cur === i ? null : i));
  }, []);

  const toggleBookmark = useCallback(async (v) => {
    if (isGuest) { askForAccount(t, leaveGuest); return; }
    const key = ayahKey(v.surah_number || n, v.number_in_surah);
    const flip = (set, on) => { const next = new Set(set); if (on) next.add(key); else next.delete(key); return next; };
    let wasOn = false;
    setBookmarks((set) => { wasOn = set.has(key); return flip(set, !wasOn); });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const res = await api.toggleBookmark('ayah', key);
      setBookmarks((set) => flip(set, !!res?.is_bookmarked));
    } catch (e) {
      setBookmarks((set) => flip(set, wasOn));
      Alert.alert(t('error'), t('bookmark_failed'));
    }
  }, [n, t, isGuest, leaveGuest]);

  const practice = useCallback((v) => navigation.navigate('Recitation', {
    practice: { surah_number: Number(v.surah_number) || n, ayah_number: v.number_in_surah, title: `${surahNames[v.surah_number || n]?.en || title} · ${v.number_in_surah}` },
    steps: ['read'],
  }), [navigation, n, surahNames, title]);

  const openNote = useCallback((v) => {
    if (isGuest) { askForAccount(t, leaveGuest); return; }
    const surah = Number(v.surah_number) || n;
    const key = ayahKey(surah, v.number_in_surah);
    setNoteTarget({ key, surah, ayah: v.number_in_surah, title: `${surahNames[surah]?.en || title} · ${v.number_in_surah}`, textAr: v.text_ar, note: notes.get(key) || '' });
  }, [isGuest, leaveGuest, t, n, surahNames, title, notes]);

  const saveNote = async (text) => {
    const { key, surah, ayah } = noteTarget;
    try {
      await api.setNote(surah, ayah, text);
    } catch (e) {
      Alert.alert(t('error'), e.message || t('note_failed'));
      throw e;
    }
    setNotes((cur) => {
      const next = new Map(cur);
      if (text) next.set(key, text); else next.delete(key);
      return next;
    });
  };

  const copyVerse = useCallback(async (v) => {
    const surah = Number(v.surah_number) || n;
    const name = surahNames[surah]?.en || title;
    const text = [v.text_ar, v.translation || v.text_en, `— ${name} ${surah}:${v.number_in_surah}`].filter(Boolean).join('\n\n');
    await Clipboard.setStringAsync(text);
    Haptics.selectionAsync().catch(() => {});
    // Android 13+ confirms a copy itself.
    if (Platform.OS === 'android') { if (Platform.Version < 33) ToastAndroid.show(t('verse_copied'), ToastAndroid.SHORT); }
    else Alert.alert(t('verse_copied'));
  }, [n, surahNames, title, t]);

  const share = useCallback((v) => navigation.navigate('ShareVerse', {
    ayah: { ...v, surah_number: Number(v.surah_number) || n, surah_name_en: surahNames[v.surah_number || n]?.en || title },
  }), [navigation, n, surahNames, title]);

  const renderItem = useCallback(({ item: v, index: i }) => (
    <VerseRow
      v={v}
      index={i}
      T={T}
      t={t}
      isRTL={isRTL}
      sizes={sizes}
      isActive={i === activeAyahIdx}
      activeWord={i === activeAyahIdx ? activeWord : -1}
      isShown={i === shownIdx}
      isBookmarked={bookmarks.has(ayahKey(v.surah_number || n, v.number_in_surah))}
      note={notes.get(ayahKey(v.surah_number || n, v.number_in_surah))}
      divider={juz && v.number_in_surah === 1 ? (surahNames[v.surah_number] || { en: `${t('surah')} ${v.surah_number}` }) : null}
      onSelect={toggleSelect}
      onWord={openWord}
      onTafsir={handleShowTafsir}
      onPractice={practice}
      onBookmark={toggleBookmark}
      onPlayFrom={playFrom}
      onRepeat={openHifz}
      onNote={openNote}
      onCopy={copyVerse}
      onShare={share}
    />
  ), [T, t, isRTL, sizes, activeAyahIdx, activeWord, shownIdx, bookmarks, n, juz, surahNames,
    toggleSelect, openWord, handleShowTafsir, practice, toggleBookmark, playFrom, openHifz, openNote, copyVerse, share, notes]);

  // Header: surah title + Basmala (and the live isti'adha/Basmala while the
  // recitation intro plays). A juz shows its title; each surah inside gets a divider.
  const introOffset = reciterOffset(n, selectedReciter);
  // Position inside the recitation intro of this surah, or -1 (the header only
  // re-renders while the intro plays, not on every audio tick).
  const introPos = !juz && isPlaying && playingSurah === n && position < introOffset ? position : -1;
  const header = useMemo(() => {
    const offset = introOffset;
    // For long intros, split Istiadha and Basmala
    const splitPoint = offset > 8000 ? (offset * 0.68) : (offset * 0.4);
    const isIstiadhaActive = introPos >= 0 && introPos < splitPoint;
    const isBasmalaActive = introPos >= splitPoint;
    return (
      <View style={styles.ornamentBox}>
        <View style={[styles.ornamentCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
          <IslamicPattern color={T.accent} opacity={0.07} size={36} />
          <View style={styles.ornamentContent}>
            <Text style={[styles.arabicSurah, { color: T.ink }]}>
              {juz ? title : (surahNames[n]?.ar || title)}
            </Text>
            <Ornament color={T.accent} width={80} style={{ marginVertical: 10, alignSelf: 'center', opacity: 0.6 }} />
            <Text style={[styles.metaText, { color: T.muted }]}>{t('reader_meta', { n: verses.length })}</Text>
          </View>
        </View>

        {!juz && offset > 1000 && (
          <View style={styles.introContainer}>
            <Text style={[styles.introText, { color: isIstiadhaActive ? T.accentDeep : T.muted, opacity: isIstiadhaActive ? 1 : 0.6 }]}>
              أَعُوذُ باللهِ مِنَ الشَّيْطَانِ الرَّجِيمِ
            </Text>
            {needsBasmala(n) && (
              <Text style={[styles.introText, { color: isBasmalaActive ? T.accentDeep : T.muted, opacity: isBasmalaActive ? 1 : 0.6, marginTop: 8 }]}>
                {BASMALA}
              </Text>
            )}
          </View>
        )}

        {!juz && needsBasmala(n) && offset <= 1000 && (
          <View style={styles.basmalaBox}>
            <Text style={[styles.basmalaText, { color: T.ink }]}>{BASMALA}</Text>
          </View>
        )}
      </View>
    );
  }, [T, t, n, juz, title, surahNames, verses.length, introOffset, introPos]);

  return (
    <Page T={T} pad={false} scroll={false}>
      {/* Reader Top Bar */}
      <View style={styles.topBar}>
        <Touchable onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        {!juz && Platform.OS !== 'web' && (
          <Touchable style={styles.iconBtn} onPress={handleDownload} disabled={isDownloading} accessibilityLabel={t('download_offline_a11y')}>
            {isDownloading ? (
              <Text style={{ fontSize: 10, color: T.accent, fontWeight: '700' }}>{Math.round(downloadProgress * 100)}%</Text>
            ) : (
              <Ionicons name={isOfflineReady ? "cloud-done" : "cloud-download-outline"} size={22} color={isOfflineReady ? T.accentDeep : T.muted} />
            )}
          </Touchable>
        )}
        <Touchable style={styles.iconBtn} onPress={() => setShowLanguages(true)} accessibilityLabel={t('translation_language_a11y')}>
          <Ionicons name="language" size={22} color={T.accent} />
        </Touchable>
        <Touchable style={styles.iconBtn} onPress={() => setShowSizes(true)} accessibilityLabel={t('text_size')}>
          <Ionicons name="text" size={20} color={T.accent} />
        </Touchable>
        <Touchable style={styles.iconBtn} onPress={() => openHifz(activeAyahIdx >= 0 ? activeAyahIdx : (selectedIdx ?? 0))} accessibilityLabel={t('hifz_title')}>
          <Ionicons name="repeat" size={22} color={repeatHere ? T.accentDeep : T.accent} />
        </Touchable>
        <View style={styles.titleArea}>
          <Text style={[styles.title, { color: T.ink }]}>{title}</Text>
          <Touchable onPress={() => setShowReciters(true)} accessibilityLabel={t('choose_reciter_a11y')}>
            <Text style={[styles.subtitle, { color: T.accent, fontWeight: '600' }]}>
              {selectedReciter?.name || (juz ? t("juz_n", { n: juz }) : `${t("surah")} ${n}`)}
            </Text>
          </Touchable>
        </View>
        <Touchable style={styles.iconBtn} onPress={onPlayPress} accessibilityLabel={isPlaying && playingHere ? t('pause_a11y') : t('play_a11y')}>
          <Ionicons name={isPlaying && playingHere ? "pause-circle" : "play-circle-outline"} size={22} color={T.accent} />
        </Touchable>
      </View>

      {repeatHere && (
        <View style={[styles.repeatBar, { backgroundColor: T.accent + '1F', borderColor: T.accent + '55' }]}>
          <Ionicons name="repeat" size={16} color={T.accentDeep} />
          <Text style={[styles.repeatText, { color: T.ink }]} numberOfLines={1}>
            {t('repeat_status', {
              verse: repeat.plan.segments[repeat.cursor.seg].key,
              n: repeat.cursor.count + 1,
              each: repeat.plan.each,
              round: repeat.cursor.round + 1,
              times: repeat.plan.times || '∞',
            })}
          </Text>
          <Touchable onPress={stopRepeat} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('repeat_stop')}>
            <Ionicons name="close" size={18} color={T.ink} />
          </Touchable>
        </View>
      )}

      <FlatList
        key={verses.length ? 'verses' : 'loading'}
        ref={flatListRef}
        data={verses}
        keyExtractor={(item, index) => item.id?.toString() || index.toString()}
        renderItem={renderItem}
        initialNumToRender={Math.max(8, startIdx + 3)}
        maxToRenderPerBatch={6}
        windowSize={9}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        onScrollToIndexFailed={(info) => {
          // The verse isn't laid out yet: jump near it by the average row
          // height (rendering the rows on the way), then aim precisely.
          flatListRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
          setTimeout(() => {
            flatListRef.current?.scrollToIndex({ index: info.index, animated: false, viewPosition: 0.1 });
          }, 300);
        }}
        ListHeaderComponent={header}
        ListEmptyComponent={loading ? <VerseSkeleton T={T} /> : null}
        ListFooterComponent={<View style={{ height: 120 }} />}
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

      <NoteSheet target={noteTarget} T={T} t={t} onClose={() => setNoteTarget(null)} onSave={saveNote} />

      <HifzSheet
        visible={hifzAt !== null}
        onClose={() => setHifzAt(null)}
        T={T}
        t={t}
        verses={verses}
        startIdx={hifzAt}
        juz={!!juz}
        autoNext={autoNext}
        onAutoNext={changeAutoNext}
        onStart={startHifz}
      />

      {/* Text size */}
      <Modal visible={showSizes} transparent animationType="fade" onRequestClose={() => setShowSizes(false)}>
        <Touchable activeOpacity={1} style={styles.sizeOverlay} onPress={() => setShowSizes(false)}>
          <Touchable activeOpacity={1} onPress={() => {}} style={[styles.sizeSheet, { backgroundColor: T.page }]}>
            <Text style={[styles.sizeTitle, { color: T.ink }]}>{t('text_size')}</Text>
            {[['arabic', t('text_size_arabic'), 'بِسۡمِ ٱللَّهِ'], ['translation', t('text_size_translation'), 'Aa']].map(([kind, label, sample]) => (
              <View key={kind} style={styles.sizeRow}>
                <Text style={{ color: T.muted, flex: 1 }}>{label}</Text>
                <Touchable onPress={() => changeSize(kind, -2)} style={[styles.sizeBtn, { borderColor: T.hairlineStrong }]} accessibilityLabel={`${label} −`}>
                  <Ionicons name="remove" size={18} color={T.ink} />
                </Touchable>
                <Text style={{ color: T.ink, width: 90, textAlign: 'center', fontSize: Math.min(sizes[kind], 30), fontFamily: kind === 'arabic' ? FONTS.quran : undefined }} numberOfLines={1}>{sample}</Text>
                <Touchable onPress={() => changeSize(kind, 2)} style={[styles.sizeBtn, { borderColor: T.hairlineStrong }]} accessibilityLabel={`${label} +`}>
                  <Ionicons name="add" size={18} color={T.ink} />
                </Touchable>
              </View>
            ))}
          </Touchable>
        </Touchable>
      </Modal>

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

// One verse. Memoised: while a recitation plays, only the recited verse (and
// the one whose actions open) re-render, not the whole list.
const VerseRow = React.memo(function VerseRow({
  v, index, T, t, isRTL, sizes, isActive, activeWord, isShown, isBookmarked, note, divider,
  onSelect, onWord, onTafsir, onPractice, onBookmark, onPlayFrom, onRepeat, onNote, onCopy, onShare,
}) {
  const words = useMemo(() => (v.text_ar || '').split(/\s+/).filter(w => w.trim().length > 0), [v.text_ar]);
  return (
    <>
      {divider && (
        <View style={styles.surahDivider}>
          <Ornament color={T.accent} width={60} style={{ alignSelf: 'center', opacity: 0.5 }} />
          {!!divider.ar && <Text style={[styles.dividerAr, { color: T.ink }]}>{divider.ar}</Text>}
          <Text style={[styles.dividerEn, { color: T.muted }]}>{divider.en}</Text>
          {needsBasmala(v.surah_number) && (
            <Text style={[styles.basmalaText, { color: T.ink, marginTop: 14 }]}>{BASMALA}</Text>
          )}
        </View>
      )}
      <VerseCard active={isActive} T={T} index={index}>
        <View style={styles.verseRow}>
          <Touchable
            onPress={() => onSelect(index)}
            style={[styles.verseNumBox, isActive && { transform: [{ scale: 1.1 }] }]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('verse_actions_a11y', { n: v.number_in_surah })}
          >
            <Svg width="24" height="24" viewBox="0 0 24 24" style={styles.svgAbs}>
              <Path
                d="M12 2 L17 5 L22 12 L17 19 L12 22 L7 19 L2 12 L7 5 Z"
                fill={isActive || isShown ? T.accent + '50' : T.accent + '15'}
                stroke={isActive || isShown ? T.accentDeep : T.accent}
                strokeWidth={isActive || isShown ? "2" : "0.8"}
              />
            </Svg>
            <Text style={[styles.verseNum, { color: isActive ? T.accentDeep : T.muted }]}>{v.number_in_surah}</Text>
            {isBookmarked && (
              <Ionicons name="bookmark" size={11} color={T.accentDeep} style={styles.bookmarkMark} />
            )}
          </Touchable>
          {/* One text per verse, a span per word: Arabic shapes and wraps
              naturally, and the recited word only changes colour, so lines
              never reflow (and thousands of words stay cheap to render). */}
          <Text style={[styles.arabicVerse, { color: isActive ? T.accentDeep : T.ink, fontSize: sizes.arabic, lineHeight: sizes.arabic * 2 }]}>
            {words.map((word, wIdx) => (
              // word_timings use 1-based indexing for words
              <Text
                key={wIdx}
                suppressHighlighting
                onPress={() => onWord(v, words, wIdx)}
                style={activeWord === wIdx + 1 ? { color: T.accent, backgroundColor: T.accent + '26' } : null}
              >
                {word}{wIdx < words.length - 1 ? ' ' : ''}
              </Text>
            ))}
          </Text>
        </View>
        <Text
          onPress={() => onSelect(index)}
          suppressHighlighting
          style={[
            styles.englishVerse,
            {
              fontSize: sizes.translation,
              lineHeight: Math.round(sizes.translation * 1.5),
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

        {!!note && (
          <Touchable onPress={() => onNote(v)} style={[styles.noteBox, { backgroundColor: T.accent + '14', borderColor: T.accent + '40' }]} accessibilityRole="button" accessibilityLabel={t('edit_note')}>
            <Ionicons name="create-outline" size={14} color={T.accentDeep} style={{ marginTop: 2 }} />
            <Text style={[styles.noteText, { color: T.ink }]}>{note}</Text>
          </Touchable>
        )}

        {isShown && (
          <Animated.View entering={FadeInDown.duration(260)} style={styles.verseActions}>
            <ActionChip T={T} icon="sparkles" label={t('tafsir_caps')} onPress={() => onTafsir(v)} />
            <ActionChip T={T} icon={isBookmarked ? 'bookmark' : 'bookmark-outline'} label={isBookmarked ? t('bookmarked_caps') : t('bookmark_caps')} onPress={() => onBookmark(v)} />
            <ActionChip T={T} icon="play" label={t('play_from_here_caps')} onPress={() => onPlayFrom(v)} />
            <ActionChip T={T} icon="repeat" label={t('repeat_caps')} onPress={() => onRepeat(index)} />
            <ActionChip T={T} icon="mic" label={t('practice_caps')} onPress={() => onPractice(v)} />
            <ActionChip T={T} icon="create-outline" label={note ? t('edit_note_caps') : t('note_caps')} onPress={() => onNote(v)} />
            <ActionChip T={T} icon="copy-outline" label={t('copy_caps')} onPress={() => onCopy(v)} muted />
            <ActionChip T={T} icon="share-outline" label={t('share_caps')} onPress={() => onShare(v)} muted />
          </Animated.View>
        )}
      </VerseCard>
    </>
  );
});

function ActionChip({ T, icon, label, onPress, muted }) {
  return (
    <Touchable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.actionChip, { backgroundColor: muted ? 'rgba(0,0,0,0.05)' : T.accent + '20' }]}
    >
      <Ionicons name={icon} size={14} color={muted ? T.muted : T.accentDeep} />
      <Text style={[styles.actionChipText, { color: muted ? T.muted : T.accentDeep }]}>{label}</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  noteBox: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    marginLeft: 40,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  noteText: { flex: 1, fontSize: 14, lineHeight: 20 },
  repeatBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 20,
    marginBottom: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  repeatText: { flex: 1, fontSize: 13, fontWeight: '600' },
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
  sizeOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sizeSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 40, gap: 14 },
  sizeTitle: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  sizeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sizeBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  bookmarkMark: {
    position: 'absolute',
    top: -9,
    right: -6,
  },
  surahDivider: {
    alignItems: 'center',
    marginTop: 26,
    marginBottom: 6,
    paddingHorizontal: 20,
  },
  dividerAr: {
    fontSize: 28,
    fontFamily: FONTS.quran,
    marginTop: 8,
  },
  dividerEn: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  verseNum: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: FONTS.arabic,
  },
  arabicVerse: {
    flex: 1,
    fontSize: 26,
    lineHeight: 52,
    textAlign: 'right',
    writingDirection: 'rtl',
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
    flexWrap: 'wrap',
    gap: 8,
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
  }, [active, p]);
  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], [T.accent + '00', T.accent + '14']),
    borderColor: interpolateColor(p.value, [0, 1], [T.accent + '00', T.accent + '30']),
  }));
  const card = <Animated.View style={[styles.verseItem, style]}>{children}</Animated.View>;
  return index < 8 ? <Reveal index={index} delay={60}>{card}</Reveal> : card;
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
