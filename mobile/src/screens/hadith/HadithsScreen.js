// Hadiths: the hadith of the day, a search, and the published collections.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../../theme';
import { Touchable, Reveal } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../api';
import { FONTS } from '../../fonts';
import HadithCard from '../../components/HadithCard';

const nameOf = (c, lang) => (lang === 'ar' ? c.name_ar : lang === 'fr' ? (c.name_fr || c.name_en) : c.name_en);

export default function HadithsScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const [collections, setCollections] = useState(null);
  const [today, setToday] = useState(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    api.getHadithCollections().then(setCollections);
    api.getHadithToday(lang).then(setToday);
  }, [lang]);

  const search = async () => {
    const query = q.trim();
    if (query.length < 2) { setResults(null); return; }
    setSearching(true);
    setResults(await api.searchHadiths(query, lang));
    setSearching(false);
  };

  return (
    <Page T={T}>
      <View style={styles.body}>
        <View style={styles.header}>
          <Touchable onPress={() => navigation.goBack()} accessibilityLabel={t('back')} hitSlop={10}>
            <Ionicons name="arrow-back" size={22} color={T.ink} />
          </Touchable>
          <Text style={[styles.title, lang === 'ar' && { fontFamily: FONTS.arabic }, { color: T.ink }]}>{t('hadiths_title')}</Text>
        </View>

        <View style={[styles.searchBox, { borderColor: T.hairlineStrong, backgroundColor: T.surface }]}>
          <Ionicons name="search" size={18} color={T.muted} />
          <TextInput
            value={q} onChangeText={(v) => { setQ(v); if (!v) setResults(null); }} onSubmitEditing={search}
            placeholder={t('hadiths_search')} placeholderTextColor={T.muted} returnKeyType="search"
            style={[styles.searchInput, { color: T.ink }]} accessibilityLabel={t('hadiths_search')}
          />
          {searching && <ActivityIndicator size="small" color={T.accent} />}
        </View>

        <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          {results !== null ? (
            results.length === 0
              ? <Text style={[styles.empty, { color: T.muted }]}>{t('hadiths_no_result')}</Text>
              : results.map((h) => <HadithCard key={h.id} h={h} T={T} lang={lang} showCollection />)
          ) : (
            <>
              {today && (
                <View>
                  <Text style={[styles.label, { color: T.muted }]}>{t('hadith_of_day')}</Text>
                  <HadithCard h={today} T={T} lang={lang} showCollection />
                </View>
              )}
              {collections === null ? (
                <ActivityIndicator color={T.accent} style={{ marginTop: 30 }} />
              ) : collections.length === 0 ? (
                <Text style={[styles.empty, { color: T.muted }]}>{t('hadiths_none')}</Text>
              ) : (
                <View>
                  <Text style={[styles.label, { color: T.muted }]}>{t('hadiths_collections')}</Text>
                  {collections.map((c, i) => (
                    <Reveal key={c.slug} index={i} delay={40}>
                      <Touchable onPress={() => navigation.navigate('HadithCollection', { slug: c.slug, title: nameOf(c, lang) })}
                        style={[styles.row, { borderBottomColor: T.hairline }]} accessibilityRole="button">
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.name, { color: T.ink }]}>{nameOf(c, lang)}</Text>
                          {lang !== 'ar' && <Text style={[styles.nameAr, { color: T.muted }]}>{c.name_ar}</Text>}
                        </View>
                        <Text style={{ color: T.muted, fontSize: 12 }}>{c.count}</Text>
                        <Ionicons name="chevron-forward" size={16} color={T.muted} />
                      </Touchable>
                    </Reveal>
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: 22, paddingTop: 30, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  title: { fontSize: 24, fontFamily: FONTS.serifItalic },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 8 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 8 },
  empty: { textAlign: 'center', marginTop: 30, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, borderBottomWidth: 1 },
  name: { fontSize: 15, fontWeight: '600' },
  nameAr: { fontSize: 14, fontFamily: FONTS.arabic, marginTop: 2 },
});
