import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Dimensions, Platform, Alert } from 'react-native';
import { Touchable, Reveal, CountUp } from '../components/motion';
import { Page, Typography } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { LineChart } from 'react-native-chart-kit';
import { useLanguage } from '../context/LanguageContext';

const { width } = Dimensions.get('window');

export default function MonthlyRecapScreen({ T, route, navigation }) {
  const { t } = useLanguage();
  const { month } = route.params || { month: new Date().toISOString().slice(0, 7) };
  const { logoutWithAlert } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRecap();
  }, [month]);

  const fetchRecap = async () => {
    setLoading(true);
    try {
      const res = await api.getMonthlyRecap(month);
      if (res && res.authError) {
        logoutWithAlert(Alert);
        return;
      }
      setData(res && !res.error ? res : null);
    } catch (e) {
      console.log(e);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const monthName = new Date(month + '-01').toLocaleString('default', { month: 'long', year: 'numeric' });

  if (loading) {
    return (
      <Page T={T}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator color={T.accent} />
        </View>
      </Page>
    );
  }

  if (!data) {
    return (
      <Page T={T}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 }}>
          <Ionicons name="alert-circle-outline" size={48} color={T.muted} />
          <Text style={{ color: T.ink, marginTop: 16, textAlign: 'center', fontWeight: '600' }}>{t('recap_failed')}</Text>
          <Touchable onPress={fetchRecap} style={{ marginTop: 20, padding: 12, backgroundColor: T.accent, borderRadius: 12 }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>{t('try_again')}</Text>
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
           <Touchable onPress={() => navigation.goBack()} style={styles.backBtn}>
             <Ionicons name="arrow-back" size={24} color={T.ink} />
           </Touchable>
           <Text style={[styles.headerTitle, { color: T.ink }]}>{monthName}</Text>
           <Text style={[styles.headerSub, { color: T.muted }]}>{t('recap_sub')}</Text>
        </View>

        {/* Hero Stats */}
        <View style={styles.heroRow}>
           <Reveal index={0} style={[styles.heroCard, { backgroundColor: T.accent }]}>
              <CountUp value={data.total_days || 0} style={styles.heroVal} />
              <Text style={styles.heroLabel}>{t('days_active_caps')}</Text>
           </Reveal>
           <Reveal index={1} style={[styles.heroCard, { backgroundColor: T.accentDeep }]}>
              <CountUp value={data.total_ayahs || 0} duration={1300} style={styles.heroVal} />
              <Text style={styles.heroLabel}>{t('ayahs_read_caps')}</Text>
           </Reveal>
        </View>

        {/* Secondary Stats */}
        <View style={styles.statsGrid}>
           <Reveal index={2} style={[styles.statBox, { backgroundColor: T.surface, borderColor: T.hairline }]}>
              <Ionicons name="heart" size={20} color={T.accent} />
              <CountUp value={data.total_azkar || 0} style={[styles.statVal, { color: T.ink }]} />
              <Text style={[styles.statLabel, { color: T.muted }]}>{t('azkar_done')}</Text>
           </Reveal>
           <Reveal index={3} style={[styles.statBox, { backgroundColor: T.surface, borderColor: T.hairline }]}>
              <Ionicons name="headset" size={20} color={T.accent} />
              <CountUp value={data.total_audio || 0} style={[styles.statVal, { color: T.ink }]} />
              <Text style={[styles.statLabel, { color: T.muted }]}>{t('full_audios')}</Text>
           </Reveal>
        </View>

        {/* Activity Trend */}
        {data.activity_trends && data.activity_trends.length > 0 && (
          <Reveal index={4} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('monthly_consistency_caps')}</Text>
            <LineChart
              data={{
                labels: data.activity_trends.filter((_, i) => i % 5 === 0).map(d => d.date.slice(8)),
                datasets: [{ data: data.activity_trends.map(d => d.count) }]
              }}
              width={width - 44}
              height={180}
              chartConfig={{
                backgroundColor: T.surface,
                backgroundGradientFrom: T.surface,
                backgroundGradientTo: T.surface,
                decimalPlaces: 0,
                color: (opacity = 1) => T.accent,
                labelColor: (opacity = 1) => T.muted,
                style: { borderRadius: 16 },
                propsForDots: { r: "3", strokeWidth: "1", stroke: T.accentDeep }
              }}
              bezier
              style={{ marginVertical: 8, borderRadius: 16 }}
            />
          </Reveal>
        )}

        {/* Badges Earned */}
        {data.badges_earned?.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('milestones_unlocked_caps')}</Text>
            <View style={styles.badgesGrid}>
               {data.badges_earned.map((badge, i) => (
                 <View key={i} style={[styles.badgeItem, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                   <Ionicons name={badge.icon} size={24} color={T.accent} />
                   <Text style={[styles.badgeName, { color: T.ink }]} numberOfLines={1}>{badge.name}</Text>
                 </View>
               ))}
            </View>
          </View>
        )}

        {/* Motivational Footer */}
        <View style={styles.footer}>
           <Text style={[styles.footerText, { color: T.muted }]}>
             {t('recap_dua')}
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
  headerTitle: { fontSize: 32, fontWeight: '700', fontStyle: 'italic', fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif' },
  headerSub: { fontSize: 14, marginTop: 4 },
  heroRow: { flexDirection: 'row', paddingHorizontal: 22, gap: 12 },
  heroCard: { flex: 1, padding: 25, borderRadius: 25, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 20 },
  heroVal: { fontSize: 36, fontWeight: '800', color: '#fff' },
  heroLabel: { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.7)', letterSpacing: 1.5, marginTop: 4 },
  statsGrid: { flexDirection: 'row', paddingHorizontal: 22, gap: 12, marginTop: 12 },
  statBox: { flex: 1, padding: 18, borderRadius: 22, borderWidth: 1, alignItems: 'center' },
  statVal: { fontSize: 20, fontWeight: '700', marginTop: 8 },
  statLabel: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  section: { paddingHorizontal: 22, marginTop: 40 },
  sectionTitle: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 16, opacity: 0.6 },
  badgesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badgeItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 16, borderWidth: 1, gap: 10, width: (width - 54) / 2 },
  badgeName: { fontSize: 12, fontWeight: '600', flex: 1 },
  footer: { marginTop: 50, paddingHorizontal: 40, alignItems: 'center' },
  footerText: { fontSize: 13, textAlign: 'center', fontStyle: 'italic', lineHeight: 20 }
});
