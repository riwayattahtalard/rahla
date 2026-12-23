// Stories of the prophets: the 25 prophets named in the Quran, in order,
// each with its picture, its title and how much of it this phone has read.
import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Page } from '../../theme';
import { Touchable, Reveal, ProgressBar, Skeleton } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../api';
import { FONTS } from '../../fonts';
import { useMount } from '../../utils/hooks';
import { mediaUrl } from '../../stories/audio';
import { readCount } from '../../stories/progress';
import { useReadProgress } from '../../stories/store';

// "1 chapter", "2 chapters" (Arabic has a dual), "{n} chapters".
const chapterCount = (t, n) => (n === 1 ? t('stories_chapter_one') : n === 2 ? t('stories_chapter_two') : t('stories_chapters', { n }));

export default function StoriesScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const [stories, setStories] = useState(null); // null = loading, [] = unavailable
  const [read] = useReadProgress();

  const load = () => {
    setStories(null);
    api.getStories(lang).then(setStories);
  };
  useMount(load);

  const header = (
    <View>
      <View style={styles.topBar}>
        <Touchable onPress={() => navigation.goBack()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.topTitle, { color: T.ink }]}>{t('stories_title')}</Text>
          {lang !== 'ar' && <Text style={[styles.topArabic, { color: T.muted }]}>قصص الأنبياء</Text>}
        </View>
      </View>
      <Text style={[styles.intro, { color: T.muted }, lang === 'ar' && styles.rtl]}>{t('stories_intro')}</Text>
    </View>
  );

  if (stories === null) {
    return (
      <Page T={T} pad={false} scroll={false}>
        {header}
        {[0, 1, 2].map((i) => <Skeleton key={i} height={210} radius={22} color={T.surfaceDeep} style={styles.skeleton} />)}
      </Page>
    );
  }

  return (
    <Page T={T} pad={false} scroll={false}>
      <FlatList
        data={stories}
        keyExtractor={(s) => s.slug}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        ListEmptyComponent={(
          <View style={styles.empty}>
            <Ionicons name="cloud-offline-outline" size={36} color={T.muted} />
            <Text style={[styles.emptyText, { color: T.muted }]}>{t('stories_unavailable')}</Text>
            <Touchable onPress={load} style={[styles.retry, { borderColor: T.hairlineStrong }]} accessibilityRole="button">
              <Text style={{ color: T.ink, fontWeight: '600' }}>{t('try_again')}</Text>
            </Touchable>
          </View>
        )}
        ListFooterComponent={stories.length ? (
          <View>
            <Text style={[styles.note, { color: T.subtle }]}>{t('stories_images_note')}</Text>
            <Text style={[styles.note, { color: T.subtle, marginTop: 8 }]}>{t('stories_narration_credit')}</Text>
          </View>
        ) : null}
        renderItem={({ item: s, index }) => {
          const done = readCount(read, s.slug, s.chapter_count);
          return (
            <Reveal index={index}>
              <Touchable
                onPress={() => navigation.navigate('Story', { slug: s.slug, name: s.name })}
                style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}
                accessibilityRole="button"
                accessibilityLabel={`${s.name}, ${s.epithet}`}
              >
                <View>
                  {!!s.image_url && <Image source={{ uri: mediaUrl(s.image_url) }} style={styles.image} resizeMode="cover" />}
                  <LinearGradient colors={['transparent', 'rgba(0,0,0,0.65)']} style={styles.shade} />
                  <View style={styles.badge}><Text style={styles.badgeText}>{s.order_index}</Text></View>
                  <View style={styles.onImage}>
                    <Text style={styles.nameAr}>{s.name_ar}</Text>
                    {lang !== 'ar' && <Text style={styles.name}>{s.name}</Text>}
                  </View>
                </View>
                <View style={styles.cardBody}>
                  <Text style={[styles.epithet, { color: T.ink }, lang === 'ar' && styles.rtl]} numberOfLines={1}>{s.epithet}</Text>
                  <View style={[styles.meta, lang === 'ar' && { flexDirection: 'row-reverse' }]}>
                    <Text style={[styles.metaText, { color: T.muted }]}>
                      {done === s.chapter_count && done > 0 ? t('stories_read_all') : chapterCount(t, s.chapter_count)}
                    </Text>
                    {done > 0 && done < s.chapter_count && <Text style={[styles.metaText, { color: T.accentDeep }]}>{done}/{s.chapter_count}</Text>}
                    {done === s.chapter_count && done > 0 && <Ionicons name="checkmark-circle" size={16} color={T.accentDeep} />}
                  </View>
                  {done > 0 && done < s.chapter_count && (
                    <ProgressBar progress={done / s.chapter_count} color={T.accent} track={T.hairline} style={{ marginTop: 8 }} />
                  )}
                </View>
              </Touchable>
            </Reveal>
          );
        }}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 22, paddingTop: 56, flexDirection: 'row', alignItems: 'center', gap: 14 },
  topTitle: { fontSize: 28, fontFamily: FONTS.serifItalic },
  topArabic: { fontSize: 16, fontFamily: FONTS.arabic, marginTop: -4 },
  intro: { marginHorizontal: 22, marginTop: 10, marginBottom: 6, fontSize: 14, lineHeight: 20 },
  skeleton: { marginHorizontal: 18, marginTop: 16 },
  list: { paddingBottom: 120 },
  card: { marginHorizontal: 18, marginTop: 16, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  image: { width: '100%', aspectRatio: 1.6 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  badge: { position: 'absolute', top: 12, left: 12, minWidth: 30, height: 30, borderRadius: 15, paddingHorizontal: 8, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  onImage: { position: 'absolute', left: 18, right: 18, bottom: 12 },
  nameAr: { color: '#fff', fontSize: 30, lineHeight: 52, fontFamily: FONTS.arabicBold, textAlign: 'right' },
  name: { color: 'rgba(255,255,255,0.9)', fontSize: 15, fontWeight: '600', textAlign: 'right', marginTop: -6 },
  cardBody: { padding: 16 },
  epithet: { fontSize: 18, fontFamily: FONTS.serifSemiBold },
  rtl: { fontFamily: FONTS.arabic, fontSize: 17, textAlign: 'right', writingDirection: 'rtl' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  metaText: { fontSize: 12, fontWeight: '600' },
  note: { marginHorizontal: 26, marginTop: 22, fontSize: 12, lineHeight: 17, textAlign: 'center', fontStyle: 'italic', paddingHorizontal: 3 },
  empty: { alignItems: 'center', marginTop: 60, gap: 12, paddingHorizontal: 30 },
  emptyText: { textAlign: 'center', fontSize: 14 },
  retry: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9 },
});
