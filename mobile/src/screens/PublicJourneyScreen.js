import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Touchable, Reveal } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import SpiritualHeatmap from '../components/SpiritualHeatmap';
import SpiritualAnalytics from '../components/SpiritualAnalytics';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { useLatest } from '../utils/hooks';


export default function PublicJourneyScreen({ T, route, navigation }) {
  const { t } = useLanguage();
  const { userID } = route.params;
  const [journey, setJourney] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchLatest = useLatest(() => fetchJourney());
  useEffect(() => { fetchLatest.current(); }, [userID, fetchLatest]);

  const fetchJourney = async () => {
    try {
      const data = await api.getPublicJourney(userID);
      if (!data) {
        setError("This user's journey is private or unavailable.");
      } else {
        setJourney(data);
      }
    } catch (e) {
      setError(t('journey_failed'));
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Page T={T}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator color={T.accent} />
        </View>
      </Page>
    );
  }

  if (error) {
    return (
      <Page T={T}>
        <View style={styles.errorContainer}>
           <Ionicons name="lock-closed" size={64} color={T.muted} />
           <Text style={[styles.errorText, { color: T.ink }]}>{error}</Text>
           <Touchable onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: T.accent }]}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>{t('go_back_caps')}</Text>
           </Touchable>
        </View>
      </Page>
    );
  }

  return (
    <Page T={T} pad={false}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Touchable onPress={() => navigation.goBack()} style={styles.headerBack} accessibilityRole="button" accessibilityLabel={t('back')}>
            <Ionicons name="arrow-back" size={24} color={T.ink} />
          </Touchable>
          <Text style={[styles.title, { color: T.ink }]}>{t('spiritual_journey')}</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>{t('viewing_member')}</Text>
        </View>

        {/* Streak Hero */}
        <View style={styles.streakHero}>
          <View style={[styles.streakCard, { backgroundColor: T.accent, shadowColor: T.accent }]}>
             <Ionicons name="flame" size={48} color="#fff" />
             <Text style={styles.streakVal}>{journey?.current_streak || 0}</Text>
             <Text style={styles.streakLabel}>{t('day_streak_caps')}</Text>
          </View>
        </View>

        {/* Progress Grid */}
        <Reveal index={0} delay={70} style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <Ionicons name="book" size={20} color={T.accent} />
            <Text style={[styles.statBoxVal, { color: T.ink }]}>{Math.round(journey?.completion_pct || 0)}%</Text>
            <Text style={[styles.statBoxLabel, { color: T.muted }]}>{t('quran_completion')}</Text>
          </View>
        </Reveal>

        {/* Heatmap */}
        <Reveal index={1} delay={70} style={styles.section}>
          <SpiritualHeatmap data={journey?.activity_heatmap || []} T={T} />
        </Reveal>

        {/* Advanced Analytics */}
        <Reveal index={2} delay={70} style={styles.section}>
          <SpiritualAnalytics journey={journey} T={T} />
        </Reveal>

        {/* Badges */}
        <Reveal index={3} delay={70} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('earned_milestones_caps')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.badgesRow}>
            {journey?.badges?.map((badge, i) => (
              <View key={i} style={[styles.badgeCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                <View style={[styles.badgeIconBox, { backgroundColor: T.accent + '15' }]}>
                  <Ionicons name={badge.icon} size={28} color={T.accent} />
                </View>
                <Text style={[styles.badgeName, { color: T.ink }]}>{badge.name}</Text>
              </View>
            ))}
          </ScrollView>
        </Reveal>

        <View style={{ height: 100 }} />
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 22, paddingTop: 56, marginBottom: 20 },
  headerBack: { marginBottom: 10 },
  title: { fontSize: 28, fontFamily: FONTS.serifItalic },
  subtitle: { fontSize: 13, marginTop: 4 },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  errorText: { fontSize: 16, textAlign: 'center', marginVertical: 20, fontWeight: '500' },
  backBtn: { paddingHorizontal: 30, paddingVertical: 12, borderRadius: 25 },
  streakHero: { paddingHorizontal: 22, alignItems: 'center', marginTop: 10 },
  streakCard: { width: '100%', padding: 30, borderRadius: 30, alignItems: 'center' },
  streakVal: { fontSize: 64, fontWeight: '800', color: '#fff' },
  streakLabel: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.8)', letterSpacing: 2 },
  statsRow: { paddingHorizontal: 22, marginTop: 24 },
  statBox: { borderRadius: 20, borderWidth: 1, padding: 20, alignItems: 'center' },
  statBoxVal: { fontSize: 24, fontWeight: '700', marginTop: 8 },
  statBoxLabel: { fontSize: 10, fontWeight: '600', marginTop: 4 },
  section: { paddingHorizontal: 22, marginTop: 30 },
  sectionTitle: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 16, opacity: 0.6 },
  badgesRow: { gap: 12 },
  badgeCard: { width: 120, padding: 16, borderRadius: 22, borderWidth: 1, alignItems: 'center' },
  badgeIconBox: { width: 50, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  badgeName: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
});
