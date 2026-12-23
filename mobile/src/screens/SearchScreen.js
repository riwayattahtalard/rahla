import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, FlatList, ActivityIndicator } from 'react-native';
import { Touchable, Reveal } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { openReader, openDhikr } from '../navigation/links';

const ICONS = { surah: 'book-outline', ayah: 'document-text-outline', azkar: 'heart-outline' };

export default function SearchScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }

    const delayDebounce = setTimeout(async () => {
      setLoading(true);
      const data = await api.globalSearch(query.trim(), lang);
      setResults(data || []);
      setLoading(false);
    }, 400);

    return () => clearTimeout(delayDebounce);
  }, [query, lang]);

  const open = async (item) => {
    const meta = item.metadata || {};
    if (item.type === 'surah') {
      openReader(navigation, { n: meta.surah || Number(item.id), title: item.title_en });
    } else if (item.type === 'ayah') {
      const [surah, ayah] = item.id.split(':').map(Number);
      openReader(navigation, { n: surah, startAyah: ayah });
    } else if (item.type === 'azkar') {
      // Open the whole list the dhikr belongs to, at that dhikr.
      const data = await api.getAzkar();
      const cat = (data.categories || []).find((c) => String(c.id) === String(meta.category_id));
      if (!cat) return;
      const index = Math.max(0, (cat.items || []).findIndex((i) => i.id === meta.item_id));
      openDhikr(navigation, { id: cat.id, title: cat.name_en, items: cat.items || [], lastIndex: index });
    }
  };

  const renderItem = ({ item, index }) => (
    <Reveal index={index} delay={40}>
    <Touchable 
      style={[styles.item, { borderBottomColor: T.hairline }]}
      onPress={() => open(item)}
    >
      <View style={[styles.iconBox, { backgroundColor: T.surface }]}>
         <Ionicons 
            name={ICONS[item.type] || 'search'} 
            size={18} 
            color={T.accent} 
         />
      </View>
      <View style={styles.content}>
        <View style={styles.row}>
          <Text style={[styles.titleEn, { color: T.ink }]}>{item.title_en}</Text>
          <Text style={[styles.titleAr, { color: T.accentDeep }]}>{item.title_ar}</Text>
        </View>
        <Text style={[styles.snippet, { color: T.muted }]} numberOfLines={2}>{item.snippet}</Text>
      </View>
      <Ionicons name="chevron-forward" size={14} color={T.muted} />
    </Touchable>
    </Reveal>
  );

  return (
    <Page T={T} pad={false} scroll={false}>
      {/* Search Bar */}
      <View style={styles.header}>
        <Touchable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        <View style={[styles.searchBox, { backgroundColor: T.surface, borderColor: T.hairlineStrong }]}>
          <Ionicons name="search" size={18} color={T.muted} style={{ marginLeft: 12 }} />
          <TextInput 
            autoFocus
            style={[styles.input, { color: T.ink }]} 
            placeholder={t('search_ph')}
            placeholderTextColor={T.muted}
            value={query}
            onChangeText={setQuery}
          />
          {loading && <ActivityIndicator size="small" color={T.accent} style={{ marginRight: 12 }} />}
        </View>
      </View>

      {/* Results */}
      <FlatList 
        data={results}
        keyExtractor={(item, index) => `${item.type}-${item.id}-${index}`}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Text style={[styles.emptyText, { color: T.muted }]}>
              {query.trim().length < 2 ? t('start_typing') : (loading ? '' : t('no_results'))}
            </Text>
          </View>
        )}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: 54,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  backBtn: {
    padding: 6,
  },
  searchBox: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 10,
    fontSize: 15,
  },
  list: {
    paddingTop: 10,
    paddingBottom: 100,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    gap: 14,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  titleEn: {
    fontSize: 14,
    fontWeight: '600',
  },
  titleAr: {
    fontSize: 13,
    fontFamily: FONTS.arabic,
  },
  snippet: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
  },
  empty: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    fontStyle: 'italic', paddingHorizontal: 3,
  }
});
