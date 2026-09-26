import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Platform, ScrollView, RefreshControl } from 'react-native';
import { Touchable, Reveal } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import { useLanguage } from '../context/LanguageContext';

export default function FavoritesScreen({ T, navigation }) {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchFavs = async () => {
    try {
      const data = await api.getFavorites();
      setItems(data || []);
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      fetchFavs();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchFavs();
  };

  return (
    <Page T={T} pad={false}>
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.topTitle, { color: T.ink }]}>{t('saved')}</Text>
          <Text style={[styles.topArabic, { color: T.muted }]}>المحفوظات</Text>
        </View>
      </View>

      <Text style={[styles.introText, { color: T.muted }]}>
        {t('saved_intro')}
      </Text>

      <ScrollView 
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.accent} />}
      >
        {items.length === 0 && !loading && (
          <View style={styles.emptyState}>
            <Ionicons name="bookmark-outline" size={48} color={T.hairlineStrong} />
            <Text style={[styles.emptyText, { color: T.muted }]}>{t('no_saved')}</Text>
          </View>
        )}

        {items.map((it, i) => (
          <Reveal key={it.id || i} index={i} delay={60}>
          <Touchable 
            onPress={() => navigation.navigate('Azkar', { screen: 'DhikrReader', params: { id: it.id, title: it.name_en, items: it.items, lastIndex: it.last_index || 0 }})}
            style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}
          >
            <View style={[styles.iconBox, { backgroundColor: T.accent + '20' }]}>
              <Ionicons name={it.icon === 'sunrise' ? 'sunny' : it.icon === 'sunset' ? 'moon' : 'heart'} size={16} color={T.accentDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.typeLabel, { color: T.muted }]}>{t('dhikr_caps')}</Text>
              <Text style={[styles.title, { color: T.ink }]}>{it.name_en}</Text>
              <Text style={[styles.detail, { color: T.muted }]}>{it.name_ar}</Text>
            </View>
            <Ionicons name="heart" size={18} color={T.accent} />
          </Touchable>
          </Reveal>
        ))}
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 22,
    paddingTop: 56,
    marginBottom: 10,
  },
  topTitle: {
    fontSize: 28,
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
  },
  topArabic: {
    fontSize: 16,
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
    marginTop: -4,
  },
  introText: {
    paddingHorizontal: 22,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  list: {
    paddingHorizontal: 22,
    marginTop: 16,
    paddingBottom: 40,
    flexGrow: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
    gap: 14,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeLabel: {
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: '600',
  },
  title: {
    fontSize: 17,
    fontStyle: 'italic',
    fontWeight: '500',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
    marginTop: 2,
  },
  detail: {
    fontSize: 14,
    marginTop: 2,
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 100,
    gap: 10,
  },
  emptyText: {
    fontSize: 16,
    fontStyle: 'italic',
  }
});
