import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, ScrollView, Platform, TextInput, ActivityIndicator, Animated, LayoutAnimation } from 'react-native';
import { Touchable, Reveal } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { devLog } from '../utils/devLog';


const AZKAR_CATS = {
  morning: { en: 'Morning Remembrance', ar: 'أذكار الصباح', icon: 'sunny' },
  evening: { en: 'Evening Remembrance', ar: 'أذكار المساء', icon: 'moon' },
  sleep:   { en: 'Before Sleep', ar: 'أذكار النوم', icon: 'bed' },
  wake:    { en: 'Upon Waking', ar: 'أذكار الاستيقاظ', icon: 'alarm' },
  after:   { en: 'After Prayer', ar: 'أدبار الصلوات', icon: 'calendar' },
  dua:     { en: "Prophet's Duas", ar: 'أدعية نبوية', icon: 'heart' },
};

const StreakSegment = ({ T, active, day }) => {
  const scale = useRef(new Animated.Value(active ? 1.2 : 1)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: active ? 1.2 : 1,
      useNativeDriver: true,
      friction: 8,
    }).start();
  }, [active, scale]);

  return (
    <View style={styles.segmentWrapper}>
      <Animated.View style={[styles.segment, { 
        transform: [{ scale }],
        backgroundColor: active ? T.accent : T.hairlineStrong 
      }]} />
      <Text style={[styles.segmentDay, { color: active ? T.accentDeep : T.muted }]}>D{day}</Text>
    </View>
  );
};

export default function AzkarScreen({ T, navigation }) {
  const { t } = useLanguage();
  const [data, setData] = useState({ categories: [], streak: { current_streak: 0 } });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Achievement Animation State
  const achievementScale = useRef(new Animated.Value(0)).current;
  const achievementRotate = useRef(new Animated.Value(0)).current;

  // Search Bar Animation
  const searchFocus = useRef(new Animated.Value(0)).current;

  const fetchAzkar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAzkar();
      setData({
          categories: Array.isArray(res?.categories) ? res.categories : [],
          streak: res?.streak || { current_streak: 0 }
      });
      
      if (res.streak?.current_streak > 0 && (res.streak.current_streak % 7 === 0)) {
        Animated.sequence([
          Animated.spring(achievementScale, { toValue: 1.5, useNativeDriver: true }),
          Animated.delay(1000),
          Animated.spring(achievementScale, { toValue: 1, useNativeDriver: true })
        ]).start();
        
        Animated.loop(
          Animated.timing(achievementRotate, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
          }),
          { iterations: 1 }
        ).start();
      }
    } catch (e) {
      devLog("Fetch Error:", e);
    } finally {
      setLoading(false);
    }
  }, [achievementRotate, achievementScale]);

  useFocusEffect(
    useCallback(() => {
      fetchAzkar();
    }, [fetchAzkar])
  );

  const rotate = achievementRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '3600deg'],
  });

  const searchScale = searchFocus.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.02],
  });

  const groups = [
    { title: t('group_daily'), items: ['morning', 'evening'] },
    { title: t('group_rest'), items: ['sleep', 'wake'] },
    { title: t('group_salah'), items: ['after', 'dua'] },
  ];

  // Dynamically identify all categories NOT in the featured groups
  const featuredIds = groups.flatMap(g => g.items);
  const otherCats = data.categories
    .filter(c => !featuredIds.includes(c.id))
    .map(c => c.id);

  if (otherCats.length > 0) {
    groups.push({ title: 'Full Library (Hisn al-Muslim)', items: otherCats });
  }

  const filteredGroups = groups.map(g => ({
    ...g,
    visibleItems: g.items.filter(key => {
      const cat = data.categories.find(c => c.id === key) || AZKAR_CATS[key];
      if (!cat) return false;
      const matchEn = (cat?.name_en || cat?.en || '').toLowerCase().includes(search.toLowerCase());
      const matchAr = (cat?.name_ar || cat?.ar || '').includes(search);
      return matchEn || matchAr;
    })
  })).filter(g => g.visibleItems.length > 0);

  const handleSearchFocus = (focused) => {
    Animated.spring(searchFocus, {
      toValue: focused ? 1 : 0,
      useNativeDriver: true,
      friction: 10,
    }).start();
  };

  const handleSearchChange = (text) => {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setSearch(text);
  };

  if (loading && !data.categories.length) {
    return (
      <Page T={T}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator color={T.accent} />
        </View>
      </Page>
    );
  }

  return (
    <Page T={T} pad={false}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          {navigation?.canGoBack() && (
            <Touchable onPress={() => navigation.goBack()} hitSlop={10} style={{ marginRight: 14 }} accessibilityRole="button" accessibilityLabel={t('back')}>
              <Ionicons name="arrow-back" size={22} color={T.ink} />
            </Touchable>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.topTitle, { color: T.ink }]}>{t('azkar')}</Text>
            <Text style={[styles.topArabic, { color: T.muted }]}>الأذكار</Text>
          </View>
          
          <Animated.View style={[
            styles.achievementBadge, 
            { 
              backgroundColor: T.accent,
              transform: [{ scale: achievementScale }, { rotate }],
              opacity: achievementScale.interpolate({ inputRange: [0, 1], outputRange: [0, 1] })
            }
          ]}>
             <Ionicons name="trophy" size={24} color="#fff" />
          </Animated.View>
        </View>

        <View style={styles.streakCardWrapper}>
          <View style={[styles.streakCard, { backgroundColor: T.surface, borderColor: T.hairlineStrong }]}>
            <View style={styles.streakHeader}>
              <View style={[styles.streakIconCircle, { backgroundColor: T.accent + '20' }]}>
                <Ionicons name="flame" size={20} color={T.accentDeep} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.streakTitle, { color: T.ink }]}>
                  {t('day_streak', { count: data.streak?.current_streak || 0 })}
                </Text>
                <Text style={[styles.streakSub, { color: T.muted }]}>
                  {data.streak?.current_streak >= 7 ? t('streak_milestone') : t('streak_progress')}
                </Text>
              </View>
            </View>

            <View style={styles.streakProgress}>
               {[1, 2, 3, 4, 5, 6, 7].map(day => (
                 <StreakSegment 
                    key={day} 
                    T={T} 
                    day={day} 
                    active={day <= (data.streak?.current_streak % 7 === 0 && data.streak?.current_streak > 0 ? 7 : data.streak?.current_streak % 7)} 
                 />
               ))}
            </View>
          </View>
        </View>

        <Animated.View style={[styles.searchWrapper, { transform: [{ scale: searchScale }] }]}>
          <View style={[styles.searchBar, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <Ionicons name="search" size={16} color={T.muted} />
            <TextInput 
              placeholder={t('search_placeholder')}
              placeholderTextColor={T.muted}
              value={search}
              onChangeText={handleSearchChange}
              onFocus={() => handleSearchFocus(true)}
              onBlur={() => handleSearchFocus(false)}
              style={[styles.searchInput, { color: T.ink }]}
            />
            {search.length > 0 && (
              <Touchable onPress={() => handleSearchChange('')} accessibilityRole="button" accessibilityLabel={t('close')}>
                <Ionicons name="close-circle" size={16} color={T.muted} />
              </Touchable>
            )}
          </View>
        </Animated.View>

        <View style={styles.groupsContainer}>
          {filteredGroups.length > 0 ? filteredGroups.map((g, gi) => (
            <Reveal key={g.title} index={gi} delay={80} style={styles.group}>
              <Text style={[styles.groupTitle, { color: T.muted }]}>{g.title}</Text>
              <View style={[styles.groupCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                {g.visibleItems.map((key, i) => {
                  const cat = data.categories.find(c => c.id === key);
                  const fallback = AZKAR_CATS[key];
                  if (!cat && !fallback) return null;
                  
                  return (
                    <Touchable 
                      key={key} 
                      onPress={() => navigation.navigate('DhikrReader', { 
                        id: key, 
                        title: cat?.name_en || fallback.en, 
                        items: cat?.items || [], 
                        lastIndex: cat?.last_index || 0 
                      })}
                      style={[styles.item, i > 0 && { borderTopWidth: 1, borderTopColor: T.hairline }]}
                    >
                      <View style={[styles.iconBox, { backgroundColor: T.accent + '20' }]}>
                         <Ionicons name={fallback?.icon || cat?.icon || 'book-outline'} size={18} color={T.accentDeep} />
                      </View>
                      <View style={{ flex: 1 }}>
                         <Text style={[styles.itemEn, { color: T.ink }]}>{cat?.name_en || fallback.en}</Text>
                         <Text style={[styles.itemAr, { color: T.muted }]}>{cat?.name_ar || fallback.ar}</Text>
                      </View>
                      {cat?.is_favorite && <Ionicons name="heart" size={14} color={T.accent} />}
                      <Ionicons name="chevron-forward" size={14} color={T.muted} />
                    </Touchable>
                  );
                })}
              </View>
            </Reveal>
          )) : (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={48} color={T.hairlineStrong} />
              <Text style={[styles.emptyText, { color: T.muted }]}>{t('search_empty', { search })}</Text>
            </View>
          )}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 22,
    paddingTop: 56,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topTitle: {
    fontSize: 28,
    fontFamily: FONTS.serifItalic,
  },
  topArabic: {
    fontSize: 16,
    fontFamily: FONTS.arabic,
    marginTop: -4,
  },
  achievementBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakCardWrapper: {
    paddingHorizontal: 22,
    marginTop: 20,
  },
  streakCard: {
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
  },
  streakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  streakIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  streakSub: {
    fontSize: 12,
    marginTop: 2,
  },
  streakProgress: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    paddingHorizontal: 5,
  },
  segmentWrapper: {
    alignItems: 'center',
    gap: 6,
  },
  segment: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  segmentDay: {
    fontSize: 10,
    fontWeight: '600',
  },
  searchWrapper: {
    paddingHorizontal: 22,
    marginTop: 24,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  groupsContainer: {
    paddingVertical: 10,
  },
  group: {
    marginTop: 22,
  },
  groupTitle: {
    paddingHorizontal: 26,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  groupCard: {
    marginHorizontal: 22,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 14,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemEn: {
    fontSize: 18,
    fontWeight: '500',
    fontFamily: FONTS.serif,
  },
  itemAr: {
    fontSize: 14,
    marginTop: 2,
    textAlign: 'left',
    fontFamily: FONTS.arabic,
  },
  emptyState: {
    alignItems: 'center',
    marginTop: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    fontStyle: 'italic', paddingHorizontal: 3,
  }
});
