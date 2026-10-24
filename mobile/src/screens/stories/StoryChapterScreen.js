// One chapter of a prophet's story: its picture, its narration (read aloud
// on request) and the Quran passage it retells, recited by the user's
// reciter with the current verse highlighted. Params: { slug, index }.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Linking, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { Page } from '../../theme';
import { Touchable, PressableScale, Skeleton } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { useAudio } from '../../context/AudioContext';
import { FONTS } from '../../fonts';
import { arabicNumber } from '../../utils/intl';
import { resolveSurahAudioUrl, reciterOffset } from '../../learn/audio';
import { mediaUrl, narrate, recitePassage } from '../../stories/audio';
import { passageTimeline, ayahAt } from '../../stories/timeline';
import { loadStory, useReadProgress } from '../../stories/store';

export default function StoryChapterScreen({ T, navigation, route }) {
  const { slug, index = 0 } = route.params || {};
  const { t, lang } = useLanguage();
  const { selectedReciter, isPlaying: globalPlaying, stopPlayback } = useAudio();
  const focused = useIsFocused();
  const [story, setStory] = useState(undefined);
  const [playing, setPlaying] = useState(null); // 'narration' | 'recitation' | null
  const [current, setCurrent] = useState(-1); // verse being recited
  const [error, setError] = useState('');
  // The phone's voice couldn't read: 'no-voice' or 'error' (a message explains what to do).
  const [voiceIssue, setVoiceIssue] = useState(null);
  const [, markRead] = useReadProgress();
  const audioRef = useRef(null);
  const scrollRef = useRef(null);
  const ar = lang === 'ar';
  const reciterId = selectedReciter?.id || 1;

  useEffect(() => {
    let alive = true;
    loadStory(slug, lang, reciterId).then((s) => { if (alive) setStory(s); });
    return () => { alive = false; };
  }, [slug, lang, reciterId]);

  // Each start gets a number: callbacks of an older (stopped) sound are ignored.
  const seq = useRef(0);
  const stop = useCallback(() => {
    seq.current++;
    audioRef.current?.stop();
    audioRef.current = null;
    setPlaying(null);
    setCurrent(-1);
  }, []);
  // A new chapter, or leaving the screen, silences the old one.
  useEffect(() => {
    setError('');
    setVoiceIssue(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    return stop;
  }, [index, focused, stop]);

  const chapters = story?.chapters || [];
  const chapter = chapters[index];
  const isLast = index >= chapters.length - 1;

  /** Starts a sound made by make(isCurrent); keeps its controller unless it was stopped meanwhile. */
  const start = async (kind, make) => {
    stop();
    if (globalPlaying) stopPlayback();
    const mine = seq.current;
    const isCurrent = () => seq.current === mine;
    setPlaying(kind);
    const ctl = await make(isCurrent);
    if (isCurrent()) audioRef.current = ctl;
    else ctl.stop();
  };

  const startNarration = () => {
    if (playing === 'narration') { stop(); return; }
    setVoiceIssue(null);
    start('narration', (isCurrent) => narrate({
      text: `${chapter.title}. ${chapter.body}`,
      lang,
      audioUrl: chapter.audio_url,
      onEnd: (result) => {
        if (!isCurrent()) return;
        audioRef.current = null;
        setPlaying(null);
        if (result === true) markRead(slug, chapter.id);
        else if (result === 'no-voice' || result === 'error') setVoiceIssue(result);
      },
    }));
  };

  const startRecitation = () => {
    if (playing === 'recitation') { stop(); return; }
    setError('');
    const timeline = passageTimeline(chapter.ayahs, reciterOffset(chapter.surah_number, selectedReciter));
    if (!timeline.length) { stop(); setError(t('learn_no_audio')); return; }
    start('recitation', async (isCurrent) => recitePassage({
      url: await resolveSurahAudioUrl(chapter.surah_number, selectedReciter).catch(() => null),
      timeline,
      onPosition: (ms) => { if (isCurrent()) setCurrent(ayahAt(timeline, ms)); },
      onEnd: (ok) => {
        if (!isCurrent()) return;
        audioRef.current = null;
        setPlaying(null);
        setCurrent(-1);
        if (!ok) setError(t('learn_no_audio'));
      },
    }));
  };

  // Android opens its text-to-speech settings; iOS only the app's (the message says where to go).
  const openVoiceSettings = () => (Platform.OS === 'android'
    ? Linking.sendIntent('com.android.settings.TTS_SETTINGS').catch(() => Linking.openSettings())
    : Linking.openSettings()).catch(() => {});

  const go = (i) => {
    stop();
    if (chapter) markRead(slug, chapter.id);
    navigation.setParams({ index: i });
  };
  const finish = () => {
    stop();
    if (chapter) markRead(slug, chapter.id);
    navigation.goBack();
  };
  // Reaching the end of the text counts as reading it.
  const onScroll = ({ nativeEvent: e }) => {
    if (chapter && e.layoutMeasurement.height + e.contentOffset.y >= e.contentSize.height - 120) markRead(slug, chapter.id);
  };

  const back = (
    <Touchable onPress={() => navigation.goBack()} hitSlop={10} style={styles.back} accessibilityRole="button" accessibilityLabel={t('back')}>
      <Ionicons name="arrow-back" size={20} color="#fff" />
    </Touchable>
  );

  if (story === undefined) {
    return (
      <Page T={T} pad={false} scroll={false}>
        <Skeleton height={240} radius={0} color={T.surfaceDeep} />
        <View style={{ padding: 22, gap: 12 }}>
          <Skeleton width="55%" height={24} color={T.surfaceDeep} />
          <Skeleton height={120} color={T.surfaceDeep} />
        </View>
        {back}
      </Page>
    );
  }
  if (!chapter) {
    return (
      <Page T={T} pad={false} scroll={false}>
        <View style={styles.empty}>
          <Ionicons name="cloud-offline-outline" size={36} color={T.muted} />
          <Text style={{ color: T.muted, textAlign: 'center' }}>{t('stories_unavailable')}</Text>
        </View>
        <Touchable onPress={() => navigation.goBack()} hitSlop={10} style={[styles.back, { backgroundColor: T.surface }]} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>
      </Page>
    );
  }

  const rtl = ar ? styles.rtl : null;
  const onAccent = T.dark ? '#1a1a1a' : '#fff';
  const ref = chapter.surah_number
    ? `${ar ? chapter.surah_name_ar : chapter.surah_name_en} · ${chapter.surah_number}:${chapter.ayah_start === chapter.ayah_end ? chapter.ayah_start : `${chapter.ayah_start}–${chapter.ayah_end}`}`
    : '';

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 140 }} showsVerticalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={250}>
        <View>
          {!!chapter.image_url && <Image source={{ uri: mediaUrl(chapter.image_url) }} style={styles.image} resizeMode="cover" />}
          <View style={styles.pill}>
            <Text style={styles.pillText}>{t('stories_chapter_n', { n: index + 1, total: chapters.length })}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.title, { color: T.ink }, ar && styles.titleAr]}>{chapter.title}</Text>

          <Touchable onPress={startNarration} haptic style={[styles.listen, { borderColor: T.hairlineStrong, backgroundColor: playing === 'narration' ? T.surfaceDeep : T.surface }, ar && { flexDirection: 'row-reverse' }]} accessibilityRole="button">
            <View style={[styles.listenIcon, { backgroundColor: T.accent }]}>
              <Ionicons name={playing === 'narration' ? 'stop' : 'volume-high'} size={16} color={onAccent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.listenTitle, { color: T.ink }, ar && { textAlign: 'right' }]}>{playing === 'narration' ? t('stories_stop') : t('stories_listen')}</Text>
              <Text style={[styles.listenSub, { color: T.muted }, ar && { textAlign: 'right' }]}>{chapter.audio_url ? t('stories_voice_narrator') : t('stories_voice_phone')}</Text>
            </View>
          </Touchable>

          {!!voiceIssue && (
            <View style={[styles.voiceIssue, { backgroundColor: T.surface, borderColor: T.accent }]} accessibilityLiveRegion="polite">
              <View style={[styles.voiceIssueRow, ar && { flexDirection: 'row-reverse' }]}>
                <Ionicons name="volume-mute-outline" size={20} color={T.accentDeep} />
                <Text style={[styles.voiceIssueText, { color: T.ink }, ar && { textAlign: 'right' }]}>
                  {voiceIssue === 'no-voice'
                    ? t(Platform.OS === 'ios' ? 'stories_voice_missing_ios' : 'stories_voice_missing')
                    : t('stories_voice_error')}
                </Text>
              </View>
              <View style={[styles.voiceIssueRow, { marginTop: 10 }, ar && { flexDirection: 'row-reverse' }]}>
                <Touchable onPress={openVoiceSettings} style={[styles.voiceIssueBtn, { backgroundColor: T.accent }]} accessibilityRole="button">
                  <Text style={{ color: onAccent, fontWeight: '700' }}>{t('stories_voice_settings')}</Text>
                </Touchable>
                <Touchable onPress={() => setVoiceIssue(null)} style={[styles.voiceIssueBtn, { borderColor: T.hairlineStrong, borderWidth: 1 }]} accessibilityRole="button">
                  <Text style={{ color: T.ink, fontWeight: '600' }}>{t('adhan_dismiss')}</Text>
                </Touchable>
              </View>
            </View>
          )}

          <Text style={[styles.body, { color: T.ink }, rtl]}>{chapter.body}</Text>
        </View>

        {chapter.ayahs.length > 0 && (
          <View style={[styles.passage, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <View style={[styles.passageHead, ar && { flexDirection: 'row-reverse' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: T.accentDeep }, ar && { textAlign: 'right' }]}>{t('stories_from_quran')}</Text>
                <Text style={[styles.ref, { color: T.muted }, ar && { textAlign: 'right' }]}>{ref}</Text>
              </View>
              <PressableScale onPress={startRecitation} style={[styles.recite, { backgroundColor: T.accent }]} accessibilityRole="button" accessibilityLabel={playing === 'recitation' ? t('stories_stop') : t('stories_recite')}>
                <Ionicons name={playing === 'recitation' ? 'stop' : 'play'} size={16} color={onAccent} />
                <Text style={[styles.reciteText, { color: onAccent }]}>{playing === 'recitation' ? t('stories_stop') : t('stories_recite')}</Text>
              </PressableScale>
            </View>
            {!!selectedReciter?.name && <Text style={[styles.reciter, { color: T.subtle }, ar && { textAlign: 'right' }]}>{selectedReciter.name}</Text>}
            {!!error && <Text style={[styles.error, ar && { textAlign: 'right' }]}>{error}</Text>}
            {chapter.ayahs.map((a, i) => (
              <View key={a.number_in_surah} style={[styles.ayah, { borderTopColor: T.hairline }, current === i && { backgroundColor: T.surfaceDeep }]}>
                <Text style={[styles.ayahAr, { color: current === i ? T.accentDeep : T.ink }]}>
                  {a.text_ar} <Text style={{ color: T.accent }}>﴿{arabicNumber(a.number_in_surah)}﴾</Text>
                </Text>
                {!!a.translation && <Text style={[styles.ayahTr, { color: T.muted }]}>{a.number_in_surah}. {a.translation}</Text>}
              </View>
            ))}
          </View>
        )}

        <View style={[styles.nav, ar && { flexDirection: 'row-reverse' }]}>
          {index > 0 ? (
            <Touchable onPress={() => go(index - 1)} style={[styles.navBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button">
              <Ionicons name={ar ? 'arrow-forward' : 'arrow-back'} size={16} color={T.ink} />
              <Text style={[styles.navText, { color: T.ink }]}>{t('stories_prev')}</Text>
            </Touchable>
          ) : <View style={{ flex: 1 }} />}
          <PressableScale onPress={() => (isLast ? finish() : go(index + 1))} containerStyle={{ flex: 1 }} style={[styles.navBtn, styles.navNext, { backgroundColor: T.accent }]} accessibilityRole="button">
            <Text style={[styles.navText, { color: onAccent }]}>{isLast ? t('stories_finish') : t('stories_next')}</Text>
            <Ionicons name={isLast ? 'checkmark' : ar ? 'arrow-back' : 'arrow-forward'} size={16} color={onAccent} />
          </PressableScale>
        </View>
      </ScrollView>
      {back}
    </Page>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', top: 52, left: 18, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', aspectRatio: 1.6 },
  pill: { position: 'absolute', right: 14, bottom: 14, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  pillText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  section: { marginHorizontal: 20, marginTop: 20 },
  title: { fontSize: 28, fontFamily: FONTS.serifSemiBold, lineHeight: 34 },
  titleAr: { fontFamily: FONTS.arabicBold, fontSize: 26, lineHeight: 46, textAlign: 'right', writingDirection: 'rtl' },
  listen: { marginTop: 16, borderWidth: 1, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  listenIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  listenTitle: { fontSize: 15, fontWeight: '700' },
  listenSub: { fontSize: 12, marginTop: 1 },
  body: { marginTop: 18, fontSize: 17, lineHeight: 27 },
  voiceIssue: { marginTop: 12, borderWidth: 1, borderRadius: 14, padding: 14 },
  voiceIssueRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  voiceIssueText: { flex: 1, fontSize: 14, lineHeight: 20 },
  voiceIssueBtn: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  rtl: { fontFamily: FONTS.arabic, fontSize: 19, lineHeight: 36, textAlign: 'right', writingDirection: 'rtl' },
  passage: { marginHorizontal: 14, marginTop: 26, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  passageHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, paddingBottom: 6 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' },
  ref: { fontSize: 13, marginTop: 2 },
  recite: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  reciteText: { fontSize: 13, fontWeight: '700' },
  reciter: { fontSize: 11, paddingHorizontal: 16, marginBottom: 6 },
  error: { color: '#d9534f', fontSize: 13, paddingHorizontal: 16, marginBottom: 6 },
  ayah: { paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1 },
  ayahAr: { fontFamily: FONTS.quran, fontSize: 24, lineHeight: 50, textAlign: 'right', writingDirection: 'rtl' },
  ayahTr: { fontSize: 14, lineHeight: 21, marginTop: 6 },
  nav: { flexDirection: 'row', gap: 12, marginHorizontal: 20, marginTop: 26 },
  navBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderRadius: 16, paddingVertical: 14 },
  navNext: { borderWidth: 0 },
  navText: { fontSize: 15, fontWeight: '700' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 },
});
