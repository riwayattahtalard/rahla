// Leagues: a ladder of consistency (goal met on 5 days of the week → up,
// 0-1 day → down) and, for each of your circles, this week's table.
// Nobody is compared with strangers.
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Page } from '../../theme';
import { Touchable, Reveal, ProgressBar } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../api';
import { FONTS } from '../../fonts';
import LeagueIcon, { LEAGUES } from '../../path/LeagueIcon';

export default function LeaguesScreen({ T, navigation }) {
  const { t } = useLanguage();
  const [progress, setProgress] = useState(null);
  const [leagues, setLeagues] = useState(null);

  useFocusEffect(useCallback(() => {
    Promise.all([api.getProgress(), api.getLeagues()]).then(([p, l]) => {
      setProgress(p);
      setLeagues(l);
    });
  }, []));

  const tier = progress?.league.tier || 0;
  const daysMet = progress?.league.days_met || 0;
  const promoteAt = progress?.league.promote_at || 5;
  const top = tier === LEAGUES.length - 1;

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Touchable onPress={() => navigation.goBack()} style={[styles.back, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>

        {!progress ? (
          <ActivityIndicator color={T.accent} style={{ marginTop: 60 }} />
        ) : (
          <>
            <View style={styles.hero}>
              <Animated.View entering={ZoomIn.springify().damping(11)}>
                <LeagueIcon tier={tier} size={132} />
              </Animated.View>
              <Text style={[styles.kicker, { color: T.muted }]}>{t('league_your')}</Text>
              <Text style={[styles.heroTitle, { color: T.ink }]}>{t(`league_${LEAGUES[tier].key}`)}</Text>
              <View style={[styles.weekBox, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.weekLabel, { color: T.ink }]}>{daysMet === 1 ? t('league_week_day_one') : t('league_week_days', { n: daysMet })}</Text>
                  <Text style={[styles.weekLabel, { color: T.accent }]}>{daysMet}/7</Text>
                </View>
                <View style={styles.dots}>
                  {Array.from({ length: 7 }, (_, i) => (
                    <View key={i} style={[styles.dot, { backgroundColor: i < daysMet ? '#FF8A1F' : T.hairline, borderColor: i === promoteAt - 1 ? T.accent : 'transparent' }]} />
                  ))}
                </View>
                <Text style={[styles.hint, { color: T.muted }]}>
                  {top ? t('league_top_hint') : daysMet >= promoteAt ? t('league_promoting') : t('league_promote_hint', { n: promoteAt - daysMet })}
                </Text>
              </View>
            </View>

            {/* The ladder, top tier first */}
            <Reveal index={1}>
              <Text style={[styles.section, { color: T.muted }]}>{t('league_ladder')}</Text>
              <View style={[styles.ladder, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                {[...LEAGUES].reverse().map((l) => {
                  const i = LEAGUES.indexOf(l);
                  const current = i === tier;
                  const reached = i <= tier;
                  return (
                    <View key={l.key} style={[styles.rung, current && { backgroundColor: T.accent + '14', borderColor: T.accent }]}>
                      <LeagueIcon tier={i} size={46} locked={!reached} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rungName, { color: reached ? T.ink : T.muted }]}>{t(`league_${l.key}`)}</Text>
                        <Text style={[styles.rungDesc, { color: T.muted }]}>{t(`league_${l.key}_desc`)}</Text>
                      </View>
                      {current && <Text style={[styles.you, { color: T.accent }]}>{t('league_you')}</Text>}
                    </View>
                  );
                })}
              </View>
              <Text style={[styles.hint, { color: T.muted, paddingHorizontal: 4 }]}>{t('league_rules')}</Text>
            </Reveal>

            {/* Circle tables */}
            <Reveal index={2}>
              <Text style={[styles.section, { color: T.muted }]}>{t('league_circles')}</Text>
              {leagues === null ? (
                <ActivityIndicator color={T.accent} />
              ) : leagues.length === 0 ? (
                <View style={[styles.emptyBox, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                  <Text style={[styles.hint, { color: T.muted, textAlign: 'center', marginTop: 0 }]}>{t('league_no_circles')}</Text>
                  <Touchable haptic onPress={() => navigation.navigate('Circles')} style={[styles.cta, { backgroundColor: T.accent }]}>
                    <Ionicons name="people" size={18} color="#fff" />
                    <Text style={styles.ctaText}>{t('league_join_circle')}</Text>
                  </Touchable>
                </View>
              ) : (
                leagues.map((circle) => (
                  <View key={circle.circle_id} style={[styles.table, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                    <Text style={[styles.tableTitle, { color: T.ink }]}>{circle.name}</Text>
                    {circle.members.map((m, rank) => (
                      <View key={`${circle.circle_id}-${rank}`} style={[styles.member, m.is_me && { backgroundColor: T.accent + '14' }]}>
                        <Text style={[styles.rank, { color: rank < 3 ? '#E0A019' : T.muted }]}>{rank + 1}</Text>
                        <LeagueIcon tier={m.tier} size={30} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.memberName, { color: T.ink }]} numberOfLines={1}>{m.name}{m.is_me ? ` · ${t('league_you')}` : ''}</Text>
                          <ProgressBar progress={m.days_met / 7} color="#FF8A1F" track={T.hairline} height={4} style={{ marginTop: 5, width: '70%' }} />
                        </View>
                        <Text style={[styles.memberXp, { color: T.ink }]}>{m.week_xp} XP</Text>
                      </View>
                    ))}
                  </View>
                ))
              )}
            </Reveal>
          </>
        )}
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingTop: 50, paddingBottom: 60 },
  back: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', marginTop: 4 },
  kicker: { fontSize: 11, fontWeight: '900', letterSpacing: 1.4, textTransform: 'uppercase', marginTop: 10 },
  heroTitle: { fontSize: 32, fontFamily: FONTS.serifSemiBold, marginTop: 2 },
  weekBox: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 20, padding: 16, marginTop: 16 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weekLabel: { fontSize: 14, fontWeight: '800' },
  dots: { flexDirection: 'row', gap: 8, marginTop: 12 },
  dot: { flex: 1, height: 12, borderRadius: 6, borderWidth: 2 },
  hint: { fontSize: 12, lineHeight: 18, marginTop: 10 },
  section: { fontSize: 11, fontWeight: '900', letterSpacing: 1.4, textTransform: 'uppercase', marginTop: 28, marginBottom: 10 },
  ladder: { borderWidth: 1, borderRadius: 22, padding: 8, gap: 4 },
  rung: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 16, borderWidth: 1.5, borderColor: 'transparent' },
  rungName: { fontSize: 16, fontWeight: '900' },
  rungDesc: { fontSize: 12, marginTop: 2 },
  you: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  emptyBox: { borderWidth: 1, borderRadius: 20, padding: 18 },
  cta: { height: 48, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 },
  ctaText: { color: '#fff', fontWeight: '900' },
  table: { borderWidth: 1, borderRadius: 20, padding: 14, marginBottom: 12 },
  tableTitle: { fontSize: 16, fontWeight: '900', marginBottom: 8 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 12 },
  rank: { width: 20, fontSize: 15, fontWeight: '900', textAlign: 'center' },
  memberName: { fontSize: 14, fontWeight: '800' },
  memberXp: { fontSize: 13, fontWeight: '900' },
});
