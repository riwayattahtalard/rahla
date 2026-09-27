import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Dimensions, Modal, TextInput, Alert } from 'react-native';
import KeyboardAware from '../components/KeyboardAware';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Touchable, Reveal, ProgressBar, CountUp, Pulse } from '../components/motion';

import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import SpiritualHeatmap from '../components/SpiritualHeatmap';
import * as SecureStore from 'expo-secure-store';
import { NotificationService } from '../notificationService';
import { useLanguage } from '../context/LanguageContext';
import SpiritualAnalytics from '../components/SpiritualAnalytics';
import { useAuth } from '../context/AuthContext';
import { fmt } from '../learn/format';
import { FONTS } from '../fonts';
import { intlLocale } from '../utils/intl';


const { width } = Dimensions.get('window');

export default function JourneyScreen({ T, navigation }) {
  const { logoutWithAlert } = useAuth();
  const [journey, setJourney] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPublic, setIsPublic] = useState(false);
  const { lang, t } = useLanguage();
  const [goals, setGoals] = useState([]);
  const [showGoalModal, setShowGoalModal] = useState(false);



  useEffect(() => {
    fetchJourney();
  }, []);
  const fetchJourney = async () => {
    try {
      const [jData, gData] = await Promise.all([
        api.getUserJourney(),
        api.getGoals()
      ]);
      
      if ((jData && jData.authError) || (gData && gData.authError)) {
        logoutWithAlert(Alert);
        return;
      }

      setJourney(jData);
      setGoals(gData);
      setIsPublic(jData?.is_public || false);

      if (jData?.badges) {
        checkNewBadges(jData.badges);
      }

    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };


  const checkNewBadges = async (badges) => {
    try {
      const seenStr = await SecureStore.getItemAsync('seen_badges') || '[]';
      const seenIds = JSON.parse(seenStr);
      
      let updated = false;
      for (const b of badges) {
        if (!seenIds.includes(b.id)) {
          NotificationService.notifyBadgeEarned(b.name, lang);
          seenIds.push(b.id);
          updated = true;
        }
      }

      if (updated) {
        await SecureStore.setItemAsync('seen_badges', JSON.stringify(seenIds));
      }
    } catch (err) {
      console.log("Badge check error:", err);
    }
  };

  const togglePrivacy = async () => {
    const newVal = !isPublic;
    setIsPublic(newVal);
    try {
      await api.updatePrivacy(newVal);
    } catch (e) {
      console.log(e);
      setIsPublic(!newVal); // Rollback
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

  return (
    <Page T={T} pad={false}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <Touchable onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={24} color={T.ink} />
            </Touchable>
            <Touchable onPress={togglePrivacy} style={[styles.privacyBtn, { backgroundColor: isPublic ? T.accent + '20' : T.hairline }]}>
              <Ionicons name={isPublic ? "eye" : "eye-off"} size={16} color={isPublic ? T.accent : T.muted} />
              <Text style={[styles.privacyText, { color: isPublic ? T.accentDeep : T.muted }]}>
                {isPublic ? t('public_caps') : t('private_caps')}
              </Text>
            </Touchable>
          </View>
          <Text style={[styles.title, { color: T.ink }]}>{t('my_journey')}</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>{t('my_journey_sub')}</Text>
        </View>


        {/* Streak Hero */}
        <Reveal index={0} style={styles.streakHero}>
          <LinearGradient
            colors={[T.accent, T.accentDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.streakCard, { shadowColor: T.accent, overflow: 'hidden' }]}
          >
             <Pulse to={1.12} duration={900}>
               <Ionicons name="flame" size={48} color="#fff" />
             </Pulse>
             <CountUp value={journey?.current_streak || 0} duration={1100} style={styles.streakVal} />
             <Text style={styles.streakLabel}>{t('day_streak_caps')}</Text>
             <View style={styles.streakMeta}>
                <Text style={styles.streakMetaText}>Best: {journey?.longest_streak || 0} days</Text>
             </View>
          </LinearGradient>
        </Reveal>

        {/* Recap Entry */}
        <Touchable 
          onPress={() => navigation.navigate('MonthlyRecap', { month: new Date().toISOString().slice(0, 7) })}
          style={[styles.recapBtn, { backgroundColor: T.accent + '15', borderColor: T.accent + '30' }]}
        >
          <View style={styles.recapIcon}>
            <Ionicons name="sparkles" size={20} color={T.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.recapTitle, { color: T.ink }]}>{t('monthly_reel')}</Text>
            <Text style={[styles.recapSub, { color: T.muted }]}>{fmt(t('monthly_reel_sub'), { m: new Date().toLocaleString(lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US', { month: 'long' }) })}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={T.accent} />
        </Touchable>

        {/* Audio Stats Entry */}
        <Touchable 
          onPress={() => navigation.navigate('AudioStats')}
          style={[styles.recapBtn, { backgroundColor: T.accentDeep + '10', borderColor: T.accentDeep + '20', marginTop: 12 }]}
        >
          <View style={[styles.recapIcon, { backgroundColor: T.accentDeep + '10' }]}>
            <Ionicons name="headset" size={20} color={T.accentDeep} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.recapTitle, { color: T.ink }]}>{t('audio_legacy')}</Text>
            <Text style={[styles.recapSub, { color: T.muted }]}>{t('audio_legacy_sub')}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={T.accentDeep} />
        </Touchable>



        {/* Progress Grid */}
        <View style={styles.statsRow}>
          <StatBox 
            T={T} 
            label={t('quran_completion')} 
            value={`${Math.round(isFinite(journey?.completion_pct) ? journey.completion_pct : 0)}%`} 
            icon="book" 
          />
          <StatBox 
            T={T} 
            label={t('azkar_recited')} 
            value={journey?.reading_stats?.find(s => s.category === 'Azkar')?.value || 0} 
            icon="heart" 
          />
        </View>

        {/* Heatmap */}
        <View style={styles.section}>
          <SpiritualHeatmap data={journey?.activity_heatmap || []} T={T} />
        </View>

        {/* Spiritual Milestones (Badges) */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('milestones_caps')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.badgesRow}>
            {!journey?.badges || journey.badges.length === 0 ? (
              <View style={[styles.emptyBadgeCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                <Text style={[styles.emptyBadgeText, { color: T.muted }]}>{t('no_milestones')}</Text>
              </View>
            ) : (
              journey.badges.map((badge, i) => (
                <Reveal key={i} index={i} delay={80} style={[styles.badgeCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                  <View style={[styles.badgeIconBox, { backgroundColor: T.accent + '15' }]}>
                    <Ionicons name={badge.icon} size={28} color={T.accent} />
                  </View>
                  <Text style={[styles.badgeName, { color: T.ink }]}>{badge.name}</Text>
                  <Text style={[styles.badgeDate, { color: T.muted }]}>
                    {new Date(badge.awarded_at).toLocaleDateString(intlLocale(lang), { month: 'short', day: 'numeric' })}
                  </Text>
                </Reveal>
              ))
            )}
          </ScrollView>
        </View>

        {/* Upcoming Milestones (Predictions) */}
        {journey?.predictions?.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('upcoming_milestones_caps')}</Text>
            {journey.predictions.map((pred, i) => (
              <Reveal key={i} index={i} delay={80} style={[styles.predictionCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                <View style={styles.predHeader}>
                  <View style={[styles.predIconBox, { backgroundColor: T.accent + '15' }]}>
                    <Ionicons name={pred.icon} size={20} color={T.accent} />
                  </View>
                  <View style={styles.predInfo}>
                    <Text style={[styles.predName, { color: T.ink }]}>{pred.name}</Text>
                    <Text style={[styles.predRemaining, { color: T.muted }]}>{pred.remaining}</Text>
                  </View>
                </View>
                <ProgressBar progress={(pred.progress_pct || 0) / 100} color={T.accent} track={T.hairline} style={styles.predProgressBg} />
              </Reveal>
            ))}
          </View>
        )}


        {/* Advanced Analytics */}
        <View style={styles.section}>
          <SpiritualAnalytics journey={journey} T={T} />
        </View>

        {/* Detailed Stats */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('engagement_caps')}</Text>

          {journey?.reading_stats?.map((stat, i) => (
            <View key={i} style={[styles.statItem, { borderBottomColor: T.hairline }]}>
              <Text style={[styles.statItemLabel, { color: T.ink }]}>{stat.category}</Text>
              <Text style={[styles.statItemVal, { color: T.accentDeep }]}>{stat.value}</Text>
            </View>
          ))}
        </View>


        {/* My Goals Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('my_goals_caps')}</Text>
            <Touchable onPress={() => setShowGoalModal(true)}>
               <Text style={{ color: T.accent, fontSize: 11, fontWeight: '700' }}>{t('edit_goals_caps')}</Text>
            </Touchable>
          </View>
          
          {(!Array.isArray(goals) || goals.length === 0) ? (
            <Touchable onPress={() => setShowGoalModal(true)} style={[styles.emptyGoals, { backgroundColor: T.surface, borderColor: T.hairline }]}>
               <Ionicons name="add-circle-outline" size={32} color={T.muted} />
               <Text style={[styles.emptyGoalsText, { color: T.muted }]}>{t('first_goal')}</Text>
            </Touchable>
          ) : (
            goals.map((g, i) => (
              <Reveal key={i} index={i} delay={80} style={[styles.goalCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                 <View style={styles.goalInfo}>
                    <Text style={[styles.goalType, { color: T.ink }]}>{g.goal_type.replace('_', ' ').toUpperCase()}</Text>
                    <Text style={[styles.goalTarget, { color: T.muted }]}>{g.current_value} / {g.target_value} {g.frequency}</Text>
                 </View>
                 <ProgressBar progress={(g.progress_pct || 0) / 100} color={T.accent} track={T.hairline} style={styles.goalProgressBg} />
              </Reveal>
            ))
          )}
        </View>


        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Goal Setting Modal */}
      <Modal visible={showGoalModal} transparent animationType="fade">
        <KeyboardAware>
        <View style={styles.modalOverlay}>
           <Animated.View entering={SlideInDown.springify().damping(20).mass(0.9)} style={[styles.modalContent, { backgroundColor: T.page }]}>
              <View style={styles.modalHeader}>
                 <Text style={[styles.modalTitle, { color: T.ink }]}>{t('set_goal')}</Text>
                 <Touchable onPress={() => setShowGoalModal(false)}>
                    <Ionicons name="close" size={24} color={T.ink} />
                 </Touchable>
              </View>

              <GoalSetter 
                T={T} 
                label={t('daily_ayahs')} 
                type="read_ayahs" 
                freq="daily" 
                onSave={async (val) => {
                  await api.setGoal('read_ayahs', val, 'daily');
                  fetchJourney();
                }} 
              />
              <GoalSetter 
                T={T} 
                label={t('weekly_surahs')} 
                type="listen_surahs" 
                freq="weekly" 
                onSave={async (val) => {
                  await api.setGoal('listen_surahs', val, 'weekly');
                  fetchJourney();
                }} 
              />
              <GoalSetter 
                T={T} 
                label={t('daily_azkar')} 
                type="complete_azkar" 
                freq="daily" 
                onSave={async (val) => {
                  await api.setGoal('complete_azkar', val, 'daily');
                  fetchJourney();
                }} 
              />
              
              <Touchable 
                onPress={() => setShowGoalModal(false)}
                style={[styles.doneBtn, { backgroundColor: T.accent }]}
              >
                 <Text style={styles.doneBtnText}>{t('all_done_btn')}</Text>
              </Touchable>
           </Animated.View>
        </View>
        </KeyboardAware>
      </Modal>
    </Page>

  );
}

function StatBox({ T, label, value, icon }) {
  return (
    <View style={[styles.statBox, { backgroundColor: T.surface, borderColor: T.hairline }]}>
      <Ionicons name={icon} size={20} color={T.accent} />
      <Text style={[styles.statBoxVal, { color: T.ink }]}>{value}</Text>
      <Text style={[styles.statBoxLabel, { color: T.muted }]}>{label}</Text>
    </View>
  );
}

function GoalSetter({ T, label, onSave }) {
  const [val, setVal] = useState('');
  return (
    <View style={styles.goalSetter}>
       <Text style={[styles.setterLabel, { color: T.muted }]}>{label}</Text>
       <View style={styles.setterRow}>
          <TextInput 
            style={[styles.setterInput, { color: T.ink, borderColor: T.hairline }]} 
            keyboardType="numeric"
            placeholder="0"
            value={val}
            onChangeText={setVal}
          />
          <Touchable onPress={() => onSave(parseInt(val))} style={[styles.setterBtn, { backgroundColor: T.accent + '20' }]}>
             <Text style={{ color: T.accent, fontWeight: '700' }}>SET</Text>
          </Touchable>
       </View>
    </View>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 56,
    marginBottom: 20,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  privacyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  privacyText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  backBtn: {
    marginBottom: 0,
  },

  title: {
    fontSize: 28,
    fontFamily: FONTS.serifItalic,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 4,
  },
  streakHero: {
    paddingHorizontal: 22,
    alignItems: 'center',
    marginTop: 10,
  },
  streakCard: {
    width: '100%',
    padding: 30,
    borderRadius: 30,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 5,
  },
  streakVal: {
    fontSize: 64,
    fontWeight: '800',
    color: '#fff',
    marginTop: 10,
  },
  streakLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.8)',
    letterSpacing: 2,
  },
  streakMeta: {
    marginTop: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  streakMetaText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 22,
    gap: 12,
    marginTop: 24,
  },
  statBox: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
  },
  statBoxVal: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 8,
  },
  statBoxLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginTop: 4,
  },
  section: {
    paddingHorizontal: 22,
    marginTop: 30,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 16,
    opacity: 0.6,
  },
  statItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  statItemLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  statItemVal: {
    fontSize: 15,
    fontWeight: '700',
  },
  badgesRow: {
    gap: 12,
  },
  badgeCard: {
    width: 130,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
  },
  badgeIconBox: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  badgeName: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 16,
  },
  badgeDate: {
    fontSize: 10,
    marginTop: 6,
    fontWeight: '600',
  },
  emptyBadgeCard: {
    width: width - 44,
    padding: 24,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBadgeText: {
    fontSize: 13,
    textAlign: 'center',
  },
  predictionCard: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
  },
  predHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  predIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  predInfo: {
    marginLeft: 12,
  },
  predName: {
    fontSize: 14,
    fontWeight: '700',
  },
  predRemaining: {
    fontSize: 11,
    marginTop: 2,
    fontWeight: '600',
  },
  predProgressBg: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  predProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  recapBtn: {
    marginHorizontal: 22,
    marginTop: 24,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recapIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  goalCard: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
  },
  goalInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  goalType: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  goalTarget: {
    fontSize: 11,
    fontWeight: '600',
  },
  goalProgressBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  goalProgressFill: {
    height: '100%',
    borderRadius: 4,
  },
  emptyGoals: {
    padding: 30,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyGoalsText: {
    fontSize: 13,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 30,
    paddingBottom: 50,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  goalSetter: {
    marginBottom: 20,
  },
  setterLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  setterRow: {
    flexDirection: 'row',
    gap: 12,
  },
  setterInput: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16,
    fontWeight: '600',
  },
  setterBtn: {
    width: 80,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtn: {
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  doneBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  recapTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  recapSub: {
    fontSize: 12,
    marginTop: 2,
  }
});


