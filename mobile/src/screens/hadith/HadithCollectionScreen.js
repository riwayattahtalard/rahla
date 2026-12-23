// One hadith collection, page by page; its source and licence at the end.
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../../theme';
import { Touchable } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../api';
import { FONTS } from '../../fonts';
import HadithCard from '../../components/HadithCard';
import { useMount } from '../../utils/hooks';

const PAGE_SIZE = 20; // HadithPageSize on the server

export default function HadithCollectionScreen({ T, navigation, route }) {
  const { t, lang } = useLanguage();
  const { slug, title } = route.params || {};
  const [collection, setCollection] = useState(null);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const loadMore = useCallback(async () => {
    if (loading || done) return;
    setLoading(true);
    const next = page + 1;
    const res = await api.getHadithCollection(slug, lang, next);
    if (res?.collection) setCollection(res.collection);
    const list = res?.hadiths || [];
    setItems((cur) => [...cur, ...list]);
    setPage(next);
    if (list.length < PAGE_SIZE) setDone(true);
    setLoading(false);
  }, [loading, done, page, slug, lang]);

  useMount(() => { loadMore(); });

  return (
    <Page T={T} pad={false} scroll={false}>
      <View style={styles.header}>
        <Touchable onPress={() => navigation.goBack()} accessibilityLabel={t('back')} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        <Text style={[styles.title, lang === 'ar' && { fontFamily: FONTS.arabic }, { color: T.ink }]} numberOfLines={1}>{title}</Text>
      </View>
      <FlatList
        data={items}
        keyExtractor={(h) => String(h.id)}
        renderItem={({ item }) => <HadithCard h={item} T={T} lang={lang} />}
        contentContainerStyle={{ paddingHorizontal: 22, gap: 14, paddingBottom: 120 }}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={loading
          ? <ActivityIndicator color={T.accent} style={{ marginVertical: 20 }} />
          : done && collection
            ? <Text style={[styles.source, { color: T.muted }]}>{t('hadiths_source', { source: collection.source, licence: collection.licence })}</Text>
            : null}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 22, paddingTop: 54, paddingBottom: 14 },
  title: { flex: 1, fontSize: 22, fontFamily: FONTS.serifItalic },
  source: { fontSize: 12, lineHeight: 17, marginTop: 10 },
});
