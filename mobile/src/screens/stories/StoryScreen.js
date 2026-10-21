// One prophet's story: its picture, summary, chapters (ticked when read) and
// lessons. "Begin" / "Continue" opens the first unread chapter.
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Page } from '../../theme';
import { Touchable, Reveal, PressableScale, Skeleton } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { useAudio } from '../../context/AudioContext';
import { FONTS } from '../../fonts';
import { useMount } from '../../utils/hooks';
import { mediaUrl } from '../../stories/audio';
import { storyProgress } from '../../stories/progress';
import { loadStory, useReadProgress } from '../../stories/store';

export default function StoryScreen({ T, navigation, route }) {
  const { slug, name } = route.params || {};
  const { t, lang } = useLanguage();
  const { selectedReciter } = useAudio();
  const [story, setStory] = useState(undefined); // undefined = loading, null = unavailable
  const [read] = useReadProgress();
  const ar = lang === 'ar';

  const load = () => {
    setStory(undefined);
    loadStory(slug, lang, selectedReciter?.id || 1).then(setStory);
  };
  useMount(load);

  const back = (
    <Touchable onPress={() => navigation.goBack()} hitSlop={10} style={styles.back} accessibilityRole="button" accessibilityLabel={t('back')}>
      <Ionicons name="arrow-back" size={20} color="#fff" />
    </Touchable>
  );

  if (story === undefined) {
    return (
      <Page T={T} pad={false} scroll={false}>
        <Skeleton height={300} radius={0} color={T.surfaceDeep} />
        <View style={{ padding: 22, gap: 12 }}>
          <Skeleton width="60%" height={22} color={T.surfaceDeep} />
          <Skeleton height={70} color={T.surfaceDeep} />
          <Skeleton height={56} radius={16} color={T.surfaceDeep} />
        </View>
        {back}
      </Page>
    );
  }
  if (story === null) {
    return (
      <Page T={T} pad={false} scroll={false}>
        <View style={styles.empty}>
          <Ionicons name="cloud-offline-outline" size={36} color={T.muted} />
          <Text style={[styles.emptyTitle, { color: T.ink }]}>{name}</Text>
          <Text style={{ color: T.muted, textAlign: 'center' }}>{t('stories_unavailable')}</Text>
          <Touchable onPress={load} style={[styles.retry, { borderColor: T.hairlineStrong }]} accessibilityRole="button">
            <Text style={{ color: T.ink, fontWeight: '600' }}>{t('try_again')}</Text>
          </Touchable>
        </View>
        <Touchable onPress={() => navigation.goBack()} hitSlop={10} style={[styles.back, { backgroundColor: T.surface }]} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>
      </Page>
    );
  }

  const ids = story.chapters.map((c) => c.id);
  const prog = storyProgress(read, slug, ids);
  const firstUnread = Math.max(0, story.chapters.findIndex((c) => !(read[slug] || []).includes(c.id)));
  const open = (index) => navigation.navigate('StoryChapter', { slug, index });
  const rtl = ar ? styles.rtl : null;

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <View>
          {!!story.image_url && <Image source={{ uri: mediaUrl(story.image_url) }} style={styles.hero} resizeMode="cover" />}
          <LinearGradient colors={['rgba(0,0,0,0.35)', 'transparent', 'rgba(0,0,0,0.7)']} style={StyleSheet.absoluteFill} />
          <View style={styles.heroText}>
            <Text style={styles.heroAr}>{story.name_ar}</Text>
            {!ar && <Text style={styles.heroName}>{story.name}</Text>}
            <Text style={[styles.heroEpithet, ar && styles.heroEpithetAr]}>{story.epithet}</Text>
          </View>
        </View>

        <Reveal index={0} style={styles.section}>
          <Text style={[styles.summary, { color: T.ink }, rtl]}>{story.summary}</Text>
          <PressableScale onPress={() => open(prog.done ? 0 : firstUnread)} style={[styles.cta, { backgroundColor: T.accent }]} accessibilityRole="button">
            <Ionicons name={prog.read ? 'play-forward' : 'book'} size={18} color={T.dark ? '#1a1a1a' : '#fff'} />
            <Text style={[styles.ctaText, { color: T.dark ? '#1a1a1a' : '#fff' }]}>
              {prog.done ? t('stories_read_again') : prog.read ? t('stories_continue') : t('stories_begin')}
            </Text>
          </PressableScale>
        </Reveal>

        <Reveal index={1} style={styles.section}>
          <Text style={[styles.label, { color: T.muted }]}>{t('stories_chapters_caps')} · {prog.read}/{prog.total}</Text>
          <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            {story.chapters.map((c, i) => {
              const done = (read[slug] || []).includes(c.id);
              return (
                <Touchable key={c.id} onPress={() => open(i)} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: T.hairline }]} accessibilityRole="button">
                  <View style={[styles.num, { borderColor: done ? T.accent : T.hairlineStrong, backgroundColor: done ? T.accent : 'transparent' }]}>
                    {done
                      ? <Ionicons name="checkmark" size={14} color={T.dark ? '#1a1a1a' : '#fff'} />
                      : <Text style={[styles.numText, { color: T.muted }]}>{i + 1}</Text>}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: T.ink }, rtl]}>{c.title}</Text>
                    {!!c.surah_number && (
                      <Text style={[styles.rowRef, { color: T.muted }, ar && { textAlign: 'right' }]}>
                        {ar ? c.surah_name_ar : c.surah_name_en} · {c.surah_number}:{c.ayah_start === c.ayah_end ? c.ayah_start : `${c.ayah_start}–${c.ayah_end}`}
                      </Text>
                    )}
                  </View>
                  <Ionicons name={ar ? 'chevron-back' : 'chevron-forward'} size={16} color={T.muted} />
                </Touchable>
              );
            })}
          </View>
        </Reveal>

        {story.lessons.length > 0 && (
          <Reveal index={2} style={styles.section}>
            <Text style={[styles.label, { color: T.muted }]}>{t('stories_lessons_caps')}</Text>
            <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline, padding: 16, gap: 12 }]}>
              {story.lessons.map((l, i) => (
                <View key={i} style={[styles.lesson, ar && { flexDirection: 'row-reverse' }]}>
                  <Ionicons name="sparkles" size={14} color={T.accentDeep} style={{ marginTop: 3 }} />
                  <Text style={[styles.lessonText, { color: T.ink }, rtl]}>{l}</Text>
                </View>
              ))}
            </View>
          </Reveal>
        )}
      </ScrollView>
      {back}
    </Page>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', top: 52, left: 18, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  hero: { width: '100%', aspectRatio: 1.25 },
  heroText: { position: 'absolute', left: 22, right: 22, bottom: 18 },
  heroAr: { color: '#fff', fontSize: 44, lineHeight: 74, fontFamily: FONTS.arabicBold, textAlign: 'right' },
  heroName: { color: '#fff', fontSize: 18, fontWeight: '600', textAlign: 'right', marginTop: -8 },
  heroEpithet: { color: 'rgba(255,255,255,0.85)', fontSize: 15, fontFamily: FONTS.serifItalic, textAlign: 'right', marginTop: 2 },
  heroEpithetAr: { fontFamily: FONTS.arabic, fontSize: 17 },
  section: { marginHorizontal: 18, marginTop: 22 },
  summary: { fontSize: 16, lineHeight: 25 },
  rtl: { fontFamily: FONTS.arabic, fontSize: 18, lineHeight: 32, textAlign: 'right', writingDirection: 'rtl' },
  cta: { marginTop: 18, borderRadius: 16, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  ctaText: { fontSize: 16, fontWeight: '700' },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 10, marginLeft: 4 },
  box: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  num: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  numText: { fontSize: 12, fontWeight: '700' },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  rowRef: { fontSize: 12, marginTop: 2 },
  lesson: { flexDirection: 'row', gap: 10 },
  lessonText: { flex: 1, fontSize: 15, lineHeight: 22 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 },
  emptyTitle: { fontSize: 22, fontFamily: FONTS.serifSemiBold },
  retry: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9 },
});
