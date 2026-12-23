// The 99 Names of Allah: the name of the day, a search, and each name with
// its transliteration and meaning.
import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, Modal, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../theme';
import { Touchable } from '../components/motion';
import { IslamicPattern } from '../components/IslamicDesign';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { searchNames, nameOfTheDay } from '../content/asmaUlHusna';

// The hadith the list comes with (al-Bukhārī 2736, Muslim 2677).
const HADITH_AR = 'إِنَّ لِلَّهِ تِسْعَةً وَتِسْعِينَ اسْمًا، مِائَةً إِلَّا وَاحِدًا، مَنْ أَحْصَاهَا دَخَلَ الْجَنَّةَ';

export default function NamesScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const names = useMemo(() => searchNames(query), [query]);
  const today = useMemo(() => nameOfTheDay(), []);
  // Arabic readers read the name itself; others get its meaning.
  const meaning = (x) => (lang === 'fr' ? x.fr : lang === 'ar' ? null : x.en);

  const share = (x) => Share.share({
    message: [x.ar, x.translit, meaning(x) || x.en, `— ${t('names_title')} · ${x.n}/99`].join('\n'),
  }).catch(() => {});

  const header = (
    <View>
      <View style={styles.topBar}>
        <Touchable onPress={() => navigation.goBack()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        <View>
          <Text style={[styles.topTitle, { color: T.ink }]}>{t('names_title')}</Text>
          <Text style={[styles.topArabic, { color: T.muted }]}>الأسماء الحسنى</Text>
        </View>
      </View>

      {!query && (
        <Touchable onPress={() => setOpen(today)} style={[styles.hero, { backgroundColor: T.surface, borderColor: T.hairline }]} accessibilityRole="button">
          <IslamicPattern color={T.accent} opacity={0.08} size={36} />
          <Text style={[styles.heroLabel, { color: T.accentDeep }]}>{t('name_of_the_day')}</Text>
          <Text style={[styles.heroAr, { color: T.ink }]}>{today.ar}</Text>
          <Text style={[styles.heroTr, { color: T.accentDeep }]}>{today.translit}</Text>
          {!!meaning(today) && <Text style={[styles.heroMeaning, { color: T.muted }]}>{meaning(today)}</Text>}
        </Touchable>
      )}

      {!query && (
        <View style={styles.hadith}>
          <Text style={[styles.hadithAr, { color: T.ink }]}>{HADITH_AR}</Text>
          {lang !== 'ar' && <Text style={[styles.hadithTr, { color: T.muted }]}>{t('names_hadith')}</Text>}
          <Text style={[styles.hadithSrc, { color: T.subtle }]}>{t('names_hadith_source')}</Text>
        </View>
      )}

      <View style={[styles.search, { backgroundColor: T.surface, borderColor: T.hairline }]}>
        <Ionicons name="search" size={16} color={T.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('names_search')}
          placeholderTextColor={T.muted}
          style={[styles.searchInput, { color: T.ink }]}
          autoCorrect={false}
        />
        {!!query && (
          <Touchable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel={t('close')}>
            <Ionicons name="close-circle" size={16} color={T.muted} />
          </Touchable>
        )}
      </View>
    </View>
  );

  return (
    <Page T={T} pad={false} scroll={false}>
      <FlatList
        data={names}
        keyExtractor={(x) => String(x.n)}
        numColumns={2}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={[styles.empty, { color: T.muted }]}>{t('names_none')}</Text>}
        renderItem={({ item: x }) => (
          <Touchable onPress={() => setOpen(x)} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]} accessibilityRole="button"
            accessibilityLabel={`${x.n}. ${x.translit}${meaning(x) ? `, ${meaning(x)}` : ''}`}>
            <Text style={[styles.num, { color: T.accentDeep }]}>{x.n}</Text>
            <Text style={[styles.ar, { color: T.ink }]} numberOfLines={2} adjustsFontSizeToFit>{x.ar}</Text>
            <Text style={[styles.tr, { color: T.accentDeep }]} numberOfLines={1}>{x.translit}</Text>
            {!!meaning(x) && <Text style={[styles.meaning, { color: T.muted }]} numberOfLines={2}>{meaning(x)}</Text>}
          </Touchable>
        )}
      />

      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <Touchable activeOpacity={1} style={styles.overlay} onPress={() => setOpen(null)}>
          {open && (
            <View style={[styles.detail, { backgroundColor: T.page, borderColor: T.hairline }]}>
              <Text style={[styles.num, { color: T.accentDeep, textAlign: 'center' }]}>{open.n} / 99</Text>
              <Text style={[styles.detailAr, { color: T.ink }]}>{open.ar}</Text>
              <Text style={[styles.heroTr, { color: T.accentDeep }]}>{open.translit}</Text>
              <Text style={[styles.detailMeaning, { color: T.ink }]}>{meaning(open) || open.en}</Text>
              <Touchable onPress={() => share(open)} style={[styles.shareBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button">
                <Ionicons name="share-outline" size={16} color={T.ink} />
                <Text style={{ color: T.ink, fontWeight: '600' }}>{t('share')}</Text>
              </Touchable>
            </View>
          )}
        </Touchable>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 22, paddingTop: 56, flexDirection: 'row', alignItems: 'center', gap: 14 },
  topTitle: { fontSize: 28, fontFamily: FONTS.serifItalic },
  topArabic: { fontSize: 16, fontFamily: FONTS.arabic, marginTop: -4 },
  hero: { marginHorizontal: 22, marginTop: 18, borderRadius: 24, borderWidth: 1, padding: 22, alignItems: 'center', overflow: 'hidden' },
  heroLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' },
  heroAr: { fontSize: 44, lineHeight: 80, fontFamily: FONTS.quran, marginTop: 6 },
  heroTr: { fontSize: 16, fontStyle: 'italic', paddingHorizontal: 3, textAlign: 'center' },
  heroMeaning: { fontSize: 15, marginTop: 4, textAlign: 'center' },
  hadith: { marginHorizontal: 22, marginTop: 16, gap: 6 },
  hadithAr: { fontSize: 17, lineHeight: 32, fontFamily: FONTS.arabic, textAlign: 'center' },
  hadithTr: { fontSize: 13, lineHeight: 19, textAlign: 'center', fontStyle: 'italic', paddingHorizontal: 3 },
  hadithSrc: { fontSize: 11, textAlign: 'center' },
  search: { marginHorizontal: 22, marginTop: 18, marginBottom: 6, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 15 },
  list: { paddingBottom: 120 },
  row: { paddingHorizontal: 16, gap: 10, marginTop: 10 },
  card: { flex: 1, borderWidth: 1, borderRadius: 18, padding: 14, minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 2 },
  num: { fontSize: 11, fontWeight: '700' },
  ar: { fontSize: 28, lineHeight: 52, fontFamily: FONTS.quran, textAlign: 'center' },
  tr: { fontSize: 13, fontStyle: 'italic', paddingHorizontal: 3 },
  meaning: { fontSize: 12, lineHeight: 16, textAlign: 'center' },
  empty: { textAlign: 'center', marginTop: 40 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  detail: { borderRadius: 24, borderWidth: 1, padding: 24, alignItems: 'center', gap: 6 },
  detailAr: { fontSize: 52, lineHeight: 96, fontFamily: FONTS.quran, textAlign: 'center' },
  detailMeaning: { fontSize: 18, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, marginTop: 12 },
});
