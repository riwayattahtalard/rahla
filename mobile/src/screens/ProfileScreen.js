import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, ActivityIndicator, Platform, Alert } from 'react-native';
import { Touchable, Reveal } from '../components/motion';
import { Page, Typography } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { IslamicPattern, Ornament } from '../components/IslamicDesign';
import { useLanguage } from '../context/LanguageContext';
export default function ProfileScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const { logoutWithAlert } = useAuth();
  const [profile, setProfile] = useState(null);
  const [journey, setJourney] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const p = await api.getProfile();
      if (p && p.authError) {
        logoutWithAlert(Alert);
        return;
      }
      const j = await api.getUserJourney();
      setProfile(p);
      setJourney(j);
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Page T={T}><View style={styles.center}><ActivityIndicator color={T.accent} /></View></Page>;

  return (
    <Page T={T} pad={false}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
            <Touchable onPress={() => navigation.goBack()} style={styles.backBtn}>
                <Ionicons name="chevron-back" size={24} color={T.ink} />
            </Touchable>
            <Text style={[styles.headerTitle, { color: T.ink }]}>{t('spiritual_profile')}</Text>
            <Touchable 
              onPress={() => navigation.navigate('Tabs', { screen: 'Settings' })}
              style={styles.backBtn}
            >
                <Ionicons name="settings-outline" size={22} color={T.ink} />
            </Touchable>
        </View>

        <Reveal index={0} delay={70} style={styles.hero}>
            <View style={[styles.avatarWrapper, { borderColor: T.accent, backgroundColor: T.surface }]}>
                <Text style={[styles.avatarText, { color: T.accent }]}>
                    {profile?.full_name?.charAt(0).toUpperCase() || 'U'}
                </Text>
            </View>
            <Text style={[styles.userName, { color: T.ink }]}>{profile?.full_name}</Text>
            <Text style={[styles.userEmail, { color: T.muted }]}>{profile?.email}</Text>
            <View style={[styles.locationBadge, { backgroundColor: T.accent + '15' }]}>
                <Ionicons name="location-outline" size={12} color={T.accent} />
                <Text style={[styles.locationText, { color: T.accent }]}>{profile?.city}, {profile?.country}</Text>
            </View>
        </Reveal>

        <Reveal index={1} delay={70} style={styles.statsRow}>
            <StatItem label={t('streak_caps')} value={`${journey?.streak?.current_streak || 0}d`} icon="flame-outline" color="#FF9800" T={T} />
            <StatItem label={t('total_ayah_caps')} value={journey?.total_ayahs || 0} icon="book-outline" color="#4CAF50" T={T} />
            <StatItem label={t('oasis_caps')} value={journey?.oasis_score || 0} icon="leaf-outline" color="#2196F3" T={T} />
        </Reveal>

        <View style={styles.content}>
            <Text style={[styles.sectionTitle, { color: T.muted }]}>{t('badges_caps')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.badgesScroll}>
                {journey?.badges?.length
                  ? journey.badges.map((b, i) => <Badge key={i} icon={b.icon || 'ribbon-outline'} label={b.name} T={T} />)
                  : <Text style={{ color: T.muted, fontSize: 13 }}>{t('no_badges')}</Text>}
            </ScrollView>

            <Text style={[styles.sectionTitle, { color: T.muted, marginTop: 32 }]}>{t('account_details_caps')}</Text>
            <View style={[styles.detailsBox, { backgroundColor: T.surface, borderColor: T.hairline, borderWidth: 1 }]}>
                <DetailRow label={t('member_since')} value={new Date(profile?.created_at).toLocaleDateString()} T={T} />
                <DetailRow label={t('app_language')} value={lang.toUpperCase()} T={T} last />
            </View>
            
            <Touchable 
                style={[styles.editBtn, { backgroundColor: T.accent }]}
                onPress={() => navigation.navigate('Tabs', { screen: 'Settings' })}
            >
                <Text style={styles.editBtnText}>{t('edit_preferences')}</Text>
            </Touchable>
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </Page>
  );
}

const StatItem = ({ label, value, icon, color, T }) => (
    <View style={[styles.statItem, { backgroundColor: T.surface, borderColor: T.hairline, borderWidth: 1 }]}>
        <Ionicons name={icon} size={20} color={color} />
        <Text style={[styles.statValue, { color: T.ink }]}>{value}</Text>
        <Text style={[styles.statLabel, { color: T.muted }]}>{label}</Text>
    </View>
);

const Badge = ({ icon, label, T }) => (
    <View style={[styles.badgeCard, { backgroundColor: T.surface, borderColor: T.hairline, borderWidth: 1 }]}>
        <Ionicons name={icon} size={24} color={T.accent} />
        <Text style={[styles.badgeLabel, { color: T.ink }]}>{label}</Text>
    </View>
);

const DetailRow = ({ label, value, T, last }) => (
    <View style={[styles.detailRow, !last && { borderBottomWidth: 1, borderBottomColor: T.hairline }]}>
        <Text style={[styles.detailLabel, { color: T.muted }]}>{label}</Text>
        <Text style={[styles.detailValue, { color: T.ink }]}>{value}</Text>
    </View>
);

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 22, paddingTop: 64, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif' },
  hero: { alignItems: 'center', marginTop: 32 },
  avatarWrapper: { width: 100, height: 100, borderRadius: 50, borderWidth: 2, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 4 },
  avatarText: { fontSize: 40, fontWeight: '700' },
  userName: { fontSize: 24, fontWeight: '700', marginTop: 16, fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif' },
  userEmail: { fontSize: 14, opacity: 0.7, marginTop: 4 },
  locationBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginTop: 12 },
  locationText: { fontSize: 11, fontWeight: '700' },
  statsRow: { flexDirection: 'row', paddingHorizontal: 22, gap: 10, marginTop: 32 },
  statItem: { flex: 1, padding: 16, borderRadius: 24, alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: '700', marginTop: 8, fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif' },
  statLabel: { fontSize: 9, letterSpacing: 1, textTransform: 'uppercase', marginTop: 2 },
  content: { paddingHorizontal: 22, marginTop: 32 },
  sectionTitle: { fontSize: 10, letterSpacing: 1.5, fontWeight: '800', marginBottom: 16 },
  badgesScroll: { gap: 12 },
  badgeCard: { width: 100, height: 100, borderRadius: 24, alignItems: 'center', justifyContent: 'center', padding: 12 },
  badgeLabel: { fontSize: 10, fontWeight: '700', marginTop: 8, textAlign: 'center' },
  detailsBox: { borderRadius: 24, paddingHorizontal: 20 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 18 },
  detailLabel: { fontSize: 14 },
  detailValue: { fontSize: 14, fontWeight: '600' },
  editBtn: { height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginTop: 32 },
  editBtnText: { color: '#fff', fontWeight: '700', fontSize: 15, letterSpacing: 0.5 }
});
