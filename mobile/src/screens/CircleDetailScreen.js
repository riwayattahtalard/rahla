import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Share, Alert , Dimensions } from 'react-native';
import { Touchable, Reveal } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { LineChart } from 'react-native-chart-kit';
import { useLanguage } from '../context/LanguageContext';
import CircleAssignments from '../components/CircleAssignments';
import ClassProgress from '../components/ClassProgress';

const { width } = Dimensions.get('window');


export default function CircleDetailScreen({ T, route, navigation }) {
  const { t } = useLanguage();
  const { id } = route.params;
  const [data, setData] = useState(null);
  
  const getThemeColors = (themeName) => {
    switch(themeName) {
      case 'gold': return { accent: '#FFD700', bg: '#1A1A1A', card: '#2A2A2A' };
      case 'emerald': return { accent: '#50C878', bg: '#0A1A0A', card: '#1A2A1A' };
      case 'rose': return { accent: '#FF007F', bg: '#1A0A10', card: '#2A1A20' };
      default: return { accent: T.accent, bg: T.page, card: T.surface };
    }
  };

  const theme = data?.circle?.theme ? getThemeColors(data.circle.theme) : { accent: T.accent, bg: T.page, card: T.surface };

  const [analytics, setAnalytics] = useState(null);
  const [activities, setActivities] = useState([]);
  const [goals, setGoals] = useState([]);
  const [reflections, setReflections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refLoading, setRefLoading] = useState(false);





  useEffect(() => {
    fetchDetails();
  }, []);

  const fetchDetails = async () => {
    try {
      const [details, analyticsData, activityFeed, goalData, reflectionData] = await Promise.all([
        api.getCircleDetails(id),
        api.getCircleAnalytics(id),
        api.getCircleActivities(id),
        api.getCircleGoals(id),
        api.getCircleReflections(id)
      ]);
      setData(details);
      setAnalytics(analyticsData);
      setActivities(activityFeed);
      setGoals(goalData);
      setReflections(reflectionData);



    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };


  const onShare = async () => {
    try {
      await Share.share({
        message: `Join my Spiritual Circle "${data.circle.name}" on Quran App! Use code: ${data.circle.invite_code}`,
      });
    } catch (error) {
      Alert.alert(error.message);
    }
  };

  const handleLeave = () => {
    Alert.alert(
      t('leave_circle'),
      t('leave_circle_confirm'),
      [
        { text: t('cancel'), style: 'cancel' },
        { 
          text: t('leave'), 
          style: 'destructive',
          onPress: async () => {
            try {
              await api.leaveCircle(id);
              navigation.goBack();
            } catch (e) {
              Alert.alert(t('error'), e.message);
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <Page T={T}>
        <ActivityIndicator color={T.accent} style={{ flex: 1 }} />
      </Page>
    );
  }

  // Not a member any more, deleted circle or offline: the API gives null.
  if (!data?.circle) {
    return (
      <Page T={T}>
        <Touchable onPress={() => navigation.goBack()} style={{ marginTop: 20 }}>
          <Ionicons name="arrow-back" size={24} color={T.ink} />
        </Touchable>
        <Text style={{ color: T.muted, marginTop: 30, textAlign: 'center' }}>{t('circle_load_failed')}</Text>
      </Page>
    );
  }

  return (
    <Page T={T} pad={false}>
      <View style={styles.header}>
        <Touchable onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={T.ink} />
        </Touchable>
        <Touchable onPress={handleLeave}>
          <Text style={{ color: '#FF4444', fontWeight: '600' }}>{t('leave')}</Text>
        </Touchable>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Reveal index={0} delay={70} style={styles.hero}>
          <View style={[styles.avatar, { backgroundColor: T.accent + '20' }]}>
            <Text style={[styles.avatarText, { color: T.accent }]}>{data.circle.name[0].toUpperCase()}</Text>
          </View>
          <Text style={[styles.name, { color: T.ink }]}>{data.circle.name}</Text>
          <Text style={[styles.desc, { color: T.muted }]}>{data.circle.description || t('no_description')}</Text>
          
          {/* Circle Hall of Fame */}
          {data.circle.badges?.length > 0 && (
            <View style={styles.badgeRow}>
              {data.circle.badges.map((b, i) => (
                <View key={i} style={[styles.circleBadgeItem, { backgroundColor: T.surface, borderColor: T.accent + '30' }]}>
                  <Ionicons name={b.icon} size={20} color={T.accent} />
                  <Text style={[styles.circleBadgeName, { color: T.ink }]}>{b.name.toUpperCase()}</Text>
                </View>
              ))}
            </View>
          )}

          
          <Touchable onPress={onShare} style={[styles.inviteCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <View>
              <Text style={[styles.inviteLabel, { color: T.muted }]}>{t('invite_code_caps')}</Text>
              <Text style={[styles.inviteCode, { color: T.accentDeep }]}>{data.circle.invite_code}</Text>
            </View>
            <Ionicons name="share-outline" size={24} color={T.accent} />
          </Touchable>
        </Reveal>

        {/* Teacher mode: lessons assigned to the circle */}
        <CircleAssignments circleId={id} T={T} navigation={navigation} />
        <ClassProgress circleId={id} T={T} />

        {/* Shared Circle Goals */}
        {(goals && goals.length > 0) && (


          <Reveal index={1} delay={70} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('communal_goals_caps')}</Text>
            {goals.map((g, i) => (
              <View key={i} style={[styles.sharedGoalCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                 <View style={styles.sharedGoalHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={[styles.sharedGoalType, { color: T.ink }]}>{g.goal_type.replace('_', ' ').toUpperCase()}</Text>
                      {g.current_streak > 0 && (
                        <View style={[styles.streakBadge, { backgroundColor: '#FF950020' }]}>
                          <Ionicons name="flame" size={12} color="#FF9500" />
                          <Text style={styles.streakText}>{g.current_streak}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.sharedGoalFreq, { color: T.muted }]}>{g.frequency.toUpperCase()}</Text>
                 </View>

                 <View style={[styles.progressBarBg, { backgroundColor: T.hairline, height: 12, borderRadius: 6 }]}>
                    <View style={[styles.progressBarFill, { backgroundColor: T.accent, width: `${g.progress_pct}%`, borderRadius: 6 }]} />
                 </View>
                 <View style={styles.sharedGoalMeta}>
                    <Text style={[styles.sharedGoalProgress, { color: T.ink }]}>{g.current_value} / {g.target_value}</Text>
                    <Text style={[styles.sharedGoalPct, { color: T.accentDeep }]}>{Math.round(g.progress_pct)}%</Text>
                 </View>

                 {/* Contribution Breakdown */}
                 {g.contributions?.length > 0 && (
                   <View style={styles.contribList}>
                      <Text style={[styles.contribTitle, { color: T.muted }]}>{t('contributors_caps')}</Text>
                      {g.contributions.map((c, idx) => (
                        <View key={idx} style={styles.contribItem}>
                           <Text style={[styles.contribName, { color: T.ink }]}>{c.user_name}</Text>
                           <View style={styles.contribBarContainer}>
                              <View style={[styles.contribBarFill, { backgroundColor: T.accent + '40', width: `${c.pct}%` }]} />
                              <Text style={[styles.contribVal, { color: T.muted }]}>{c.value}</Text>
                           </View>
                        </View>
                      ))}
                   </View>
                 )}
              </View>
            ))}
          </Reveal>
        )}




        {/* You vs Group Chart */}
        {analytics && (
          <Reveal index={2} delay={70} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('you_vs_group_caps')}</Text>
            <LineChart
              data={{
                labels: analytics.labels,
                datasets: [
                  {
                    data: analytics.average,
                    color: (opacity = 1) => `rgba(160, 160, 160, ${opacity})`, // Group Avg in Grey
                    strokeWidth: 2,
                    withDots: false,
                  },
                  {
                    data: analytics.user,
                    color: (opacity = 1) => T.accent, // User in Accent
                    strokeWidth: 3
                  }
                ],
                legend: [t('group_avg'), t('you')]
              }}
              width={width - 44}
              height={220}
              chartConfig={{
                backgroundColor: T.surface,
                backgroundGradientFrom: T.surface,
                backgroundGradientTo: T.surface,
                decimalPlaces: 0,
                color: (opacity = 1) => T.accent,
                labelColor: (opacity = 1) => T.muted,
                style: { borderRadius: 16 },
                propsForDots: { r: "5", strokeWidth: "2", stroke: T.accentDeep }
              }}
              bezier
              style={{ marginVertical: 8, borderRadius: 16 }}
            />
          </Reveal>
        )}

        {/* Social Activity Feed */}
        <Reveal index={3} delay={70} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('circle_activity_caps')}</Text>
          <View style={styles.activityFeed}>
             {(!activities || activities.length === 0) ? (
               <Text style={[styles.emptyText, { color: T.muted }]}>{t('no_activities')}</Text>
             ) : (
               activities.map((act, idx) => (
                 <View key={idx} style={[styles.activityItem, { borderLeftColor: T.accent }]}>
                    <View style={styles.activityMeta}>
                       <Text style={[styles.actUser, { color: T.ink }]}>{act.user_name}</Text>
                       <Text style={[styles.actTime, { color: T.muted }]}>
                          {new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                       </Text>
                    </View>
                    <Text style={[styles.actMsg, { color: T.ink }]}>
                       {act.activity_type === 'badge_earned' 
                         ? t('act_badge', { b: JSON.parse(act.metadata).badge_id.replace('_', ' ').toUpperCase() })
                         : act.activity_type === 'goal_met'
                         ? t('act_goal', { g: JSON.parse(act.metadata).goal_type.replace('_', ' ').toUpperCase() })
                         : act.activity_type === 'group_goal_met'
                         ? t('act_group_goal', { g: JSON.parse(act.metadata).goal_type.replace('_', ' ').toUpperCase() })
                         : t('act_progress')

                       }
                    </Text>

                 </View>
               ))
             )}
          </View>
        </Reveal>

        {/* Goal Achievers Leaderboard */}
        {analytics?.goal_leaderboard?.length > 0 && (
          <Reveal index={4} delay={70} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('goal_achievers_caps')}</Text>
            {analytics.goal_leaderboard.map((entry, idx) => (
               <View key={idx} style={[styles.memberItem, { borderBottomColor: T.hairline }]}>
                  <View style={[styles.goalBadge, { backgroundColor: T.accent + '20' }]}>
                     <Ionicons name="trophy" size={16} color={T.accent} />
                  </View>
                  <View style={styles.memberInfo}>
                     <Text style={[styles.memberName, { color: T.ink }]}>{entry.user_name}</Text>
                     <Text style={[styles.memberMeta, { color: T.muted }]}>Last: {entry.last_goal.replace('_', ' ').toUpperCase()}</Text>
                  </View>
                  <View style={styles.memberProgress}>
                     <Text style={[styles.progressVal, { color: T.accentDeep }]}>{entry.goals_met} MET</Text>
                  </View>
               </View>
            ))}
          </Reveal>
        )}

        {/* Shared Reflection Space */}
        <Reveal index={5} delay={70} style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('reflections_caps')}</Text>
            <Touchable onPress={() => {/* Show Reflection Modal */}}>
              <Ionicons name="add-circle" size={24} color={T.accent} />
            </Touchable>
          </View>
          
          {(!reflections || reflections.length === 0) ? (

            <Text style={[styles.emptyText, { color: T.muted }]}>{t('no_reflections')}</Text>
          ) : (
            <View style={styles.reflectionList}>
              {reflections.map((ref, i) => (
                <View key={i} style={[styles.reflectionCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                  <View style={styles.reflectionHeader}>
                    <Text style={[styles.reflectionUser, { color: T.ink }]}>{ref.user_name}</Text>
                    <Text style={[styles.reflectionTime, { color: T.muted }]}>{new Date(ref.created_at).toLocaleDateString()}</Text>
                  </View>
                  <Text style={[styles.reflectionContent, { color: T.ink }]}>{ref.content}</Text>
                </View>
              ))}
            </View>
          )}
        </Reveal>


        <Reveal index={6} delay={70} style={styles.section}>

          <Text style={[styles.sectionTitle, { color: T.ink }]}>{t('leaderboard_caps')}</Text>
          {data.leaderboard?.length === 0 ? (
            <Text style={[styles.emptyText, { color: T.muted }]}>{t('no_activity')}</Text>
          ) : (
            data.leaderboard.map((member, idx) => (
                <Touchable 
                  key={member.user_id} 
                  style={[styles.memberItem, { borderBottomColor: T.hairline }]}
                  onPress={() => navigation.navigate('PublicJourney', { userID: member.user_id })}
                >
                  <View style={styles.memberRank}>
                    <Text style={[styles.rankText, { color: T.muted }]}>{idx + 1}</Text>
                  </View>
                  <View style={styles.memberInfo}>
                    <Text style={[styles.memberName, { color: T.ink }]}>{member.full_name}</Text>
                    <Text style={[styles.memberMeta, { color: T.muted }]}>{member.current_streak} day streak</Text>
                  </View>
                  <View style={styles.memberProgress}>
                     <Text style={[styles.progressVal, { color: T.accentDeep }]}>{Math.round(member.completion_pct)}%</Text>
                  </View>
                </Touchable>

            ))
          )}
        </Reveal>

        <View style={{ height: 100 }} />
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 22, 
    paddingTop: 60, 
    marginBottom: 20 
  },
  content: { flex: 1 },
  hero: { alignItems: 'center', paddingHorizontal: 22 },
  avatar: { width: 80, height: 80, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  avatarText: { fontSize: 32, fontWeight: '700' },
  name: { fontSize: 24, fontWeight: '700', textAlign: 'center' },
  desc: { fontSize: 14, textAlign: 'center', marginTop: 8, paddingHorizontal: 20 },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 16,
  },
  circleBadgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  circleBadgeName: {
    fontSize: 9,
    fontWeight: '800',
    marginLeft: 6,
    letterSpacing: 0.5,
  },

  inviteCard: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    padding: 20, 
    borderRadius: 22, 
    borderWidth: 1, 
    width: '100%', 
    marginTop: 30 
  },
  inviteLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  inviteCode: { fontSize: 24, fontWeight: '800', marginTop: 4 },
  groupProgressCard: {
    width: '100%',
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    marginTop: 12,
  },
  groupProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  groupProgressTitle: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  groupProgressVal: {
    fontSize: 16,
    fontWeight: '700',
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    width: '100%',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  section: { paddingHorizontal: 22, marginTop: 40 },

  sectionTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 20, opacity: 0.6 },
  memberItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1 },
  memberRank: { width: 30 },
  rankText: { fontSize: 14, fontWeight: '700' },
  memberInfo: { flex: 1, marginLeft: 10 },
  memberName: { fontSize: 16, fontWeight: '600' },
  memberMeta: { fontSize: 12, marginTop: 2 },
  memberProgress: { alignItems: 'flex-end' },
  progressVal: { fontSize: 16, fontWeight: '700' },
  goalBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  sharedGoalCard: {
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: 16,
  },
  sharedGoalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sharedGoalType: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
  sharedGoalFreq: {
    fontSize: 10,
    fontWeight: '700',
  },
  sharedGoalMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  sharedGoalProgress: {
    fontSize: 13,
    fontWeight: '600',
  },
  sharedGoalPct: {
    fontSize: 13,
    fontWeight: '700',
  },
  contribList: {
    marginTop: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  contribTitle: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 12,
  },
  contribItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  contribName: {
    width: 100,
    fontSize: 12,
    fontWeight: '600',
  },
  contribBarContainer: {
    flex: 1,
    height: 16,
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    justifyContent: 'space-between',
  },
  contribBarFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 8,
  },
  contribVal: {
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 'auto',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  streakText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FF9500',
    marginLeft: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  reflectionCard: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 12,
  },
  reflectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  reflectionUser: {
    fontSize: 12,
    fontWeight: '700',
  },
  reflectionTime: {
    fontSize: 10,
  },
  reflectionContent: {
    fontSize: 14,
    lineHeight: 20,
  }
});




