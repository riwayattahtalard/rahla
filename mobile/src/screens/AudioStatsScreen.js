import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Dimensions } from 'react-native';
import { Touchable, Reveal } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { PieChart } from 'react-native-chart-kit';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { devLog } from '../utils/devLog';

const { width } = Dimensions.get('window');

export default function AudioStatsScreen({ T, navigation }) {
  const { t } = useLanguage();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const fetchStats = async () => {
      try {
        const data = await api.getAudioStats();
        if (isMounted) setStats(data);
      } catch (e) {
        devLog(e);
        if (isMounted) setError(t('stats_failed'));
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchStats();
    
    return () => {
      isMounted = false;
    };
  }, [t]);

  if (loading) {
    return (
      <Page T={T}>
        <ActivityIndicator color={T.accent} style={{ flex: 1 }} />
      </Page>
    );
  }

  if (error || !stats) {
    return (
      <Page T={T}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Ionicons name="alert-circle-outline" size={48} color={T.muted} />
          <Text style={{ color: T.muted, marginTop: 16, fontSize: 16 }}>{error || t('no_data')}</Text>
          <Touchable onPress={() => navigation.goBack()} style={{ marginTop: 20, padding: 12, backgroundColor: T.surface, borderRadius: 10, borderWidth: 1, borderColor: T.hairline }}>
            <Text style={{ color: T.ink, fontWeight: '600' }}>{t('go_back')}</Text>
          </Touchable>
        </View>
      </Page>
    );
  }

  const chartData = (stats.top_reciters || []).map((r, i) => ({
    name: r.name,
    population: r.count,
    color: [T.accent, T.accentDeep, '#A0A0A0', '#D0D0D0', '#E0E0E0'][i % 5],
    legendFontColor: T.muted,
    legendFontSize: 12
  }));

  return (
    <Page T={T} pad={false}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
           <Touchable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={t('back')}>
             <Ionicons name="arrow-back" size={24} color={T.ink} />
           </Touchable>
           <Text style={[styles.headerTitle, { color: T.ink }]}>{t('auditory_journey')}</Text>
           <Text style={[styles.headerSub, { color: T.muted }]}>{t('auditory_journey_sub')}</Text>
        </View>

        {/* Hero Card */}
        <Reveal index={0} delay={70} style={styles.hero}>
           <View style={[styles.heroCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
              <Ionicons name="time" size={32} color={T.accent} />
              <Text style={[styles.heroVal, { color: T.ink }]}>{stats.total_listening_time || 0}m</Text>
              <Text style={[styles.heroLabel, { color: T.muted }]}>{t('total_listening_caps')}</Text>
           </View>
        </Reveal>

        {/* Reciters Chart */}
        {stats.top_reciters?.length > 0 && (
          <Reveal index={1} delay={70} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('favorite_reciters_caps')}</Text>
            <PieChart
              data={chartData}
              width={width - 44}
              height={200}
              chartConfig={{ color: (_opacity = 1) => T.accent }}
              accessor={"population"}
              backgroundColor={"transparent"}
              paddingLeft={"15"}
              absolute
            />
          </Reveal>
        )}

        {/* Top Surahs */}
        <Reveal index={2} delay={70} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('most_listened_caps')}</Text>
          <View style={styles.list}>
             {(stats.top_surahs || []).map((s, i) => (
               <View key={i} style={[styles.listItem, { borderBottomColor: T.hairline }]}>
                  <View style={[styles.listIdx, { backgroundColor: T.accent + '20' }]}>
                     <Text style={[styles.listIdxText, { color: T.accentDeep }]}>{i+1}</Text>
                  </View>
                  <Text style={[styles.listName, { color: T.ink }]}>{s.name}</Text>
                  <Text style={[styles.listCount, { color: T.muted }]}>{s.count} plays</Text>
               </View>
             ))}
          </View>
        </Reveal>

        <View style={styles.footer}>
           <Ionicons name="musical-notes" size={40} color={T.accent} style={{ opacity: 0.2 }} />
           <Text style={[styles.footerText, { color: T.muted }]}>
             {t('hadith_learn_teach')}
           </Text>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 22, paddingTop: 60, marginBottom: 30 },
  backBtn: { marginBottom: 12 },
  headerTitle: { fontSize: 32, fontWeight: '700', fontFamily: FONTS.serifItalic },
  headerSub: { fontSize: 14, marginTop: 4 },
  hero: { paddingHorizontal: 22 },
  heroCard: { padding: 30, borderRadius: 30, borderWidth: 1, alignItems: 'center', backgroundColor: '#fff' },
  heroVal: { fontSize: 48, fontWeight: '800', marginTop: 10 },
  heroLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 2, marginTop: 4 },
  section: { paddingHorizontal: 22, marginTop: 40 },
  sectionTitle: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 16, opacity: 0.6 },
  list: { marginTop: 8 },
  listItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, gap: 15 },
  listIdx: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  listIdxText: { fontSize: 13, fontWeight: '700' },
  listName: { flex: 1, fontSize: 16, fontWeight: '600' },
  listCount: { fontSize: 12, fontWeight: '500' },
  footer: { marginTop: 60, alignItems: 'center', paddingHorizontal: 40 },
  footerText: { fontSize: 14, textAlign: 'center', fontStyle: 'italic', paddingHorizontal: 3, marginTop: 15, lineHeight: 22 }
});
