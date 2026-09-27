// Teacher view inside a circle: each student on the Path — surahs mastered,
// furthest section, live streak, league, this week's XP, verses waiting for
// review and last activity. Only the circle owner gets data (others: 403 → hidden).
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Reveal } from './motion';
import { useLanguage } from '../context/LanguageContext';
import LeagueIcon from '../path/LeagueIcon';
import { api } from '../api';

function lastSeen(iso, t) {
  if (!iso) return t('class_never');
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return t('class_today');
  if (days === 1) return t('class_yesterday');
  return t('class_days_ago', { n: days });
}

export default function ClassProgress({ circleId, T, index = 1 }) {
  const { t } = useLanguage();
  const [students, setStudents] = useState(null);

  useFocusEffect(useCallback(() => {
    api.getClassProgress(circleId).then(setStudents);
  }, [circleId]));

  if (!students) return null; // not the teacher (or offline)

  return (
    <Reveal index={index} style={styles.section}>
      <Text style={[styles.title, { color: T.ink }]}>{t('class_progress_caps')}</Text>
      {students.length === 0 ? (
        <Text style={[styles.empty, { color: T.muted }]}>{t('class_empty')}</Text>
      ) : students.map((s, i) => {
        const idle = !s.last_active || Date.now() - new Date(s.last_active).getTime() > 7 * 86400000;
        return (
          <View key={`${s.name}-${i}`} style={[styles.card, { backgroundColor: T.surface, borderColor: idle ? '#E6A23C' : T.hairline }]}>
            <View style={styles.row}>
              <LeagueIcon tier={s.league_tier} size={34} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: T.ink }]} numberOfLines={1}>{s.name}</Text>
                <Text style={[styles.meta, { color: T.muted }]} numberOfLines={1}>
                  {s.section || t('class_not_started')} · {lastSeen(s.last_active, t)}
                </Text>
              </View>
              <View style={styles.streak}>
                <Ionicons name="flame" size={16} color={s.streak ? '#FF8A1F' : T.muted} />
                <Text style={[styles.streakText, { color: s.streak ? '#FF8A1F' : T.muted }]}>{s.streak}</Text>
              </View>
            </View>
            <View style={styles.stats}>
              <Stat T={T} icon="star" value={s.mastered} label={t('class_mastered')} />
              <Stat T={T} icon="flash" value={s.week_xp} label={t('class_week_xp')} />
              <Stat T={T} icon="refresh" value={s.due_reviews} label={t('class_due')} warn={s.due_reviews >= 20} />
            </View>
          </View>
        );
      })}
    </Reveal>
  );
}

function Stat({ T, icon, value, label, warn }) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={14} color={warn ? '#E6A23C' : T.accent} />
      <Text style={[styles.statValue, { color: warn ? '#E6A23C' : T.ink }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: T.muted }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: 20, marginTop: 24 },
  title: { fontSize: 12, fontWeight: '800', letterSpacing: 1.5, marginBottom: 12 },
  empty: { fontSize: 13, lineHeight: 19 },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 16, fontWeight: '800' },
  meta: { fontSize: 12, marginTop: 2 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  streakText: { fontSize: 15, fontWeight: '900' },
  stats: { flexDirection: 'row', marginTop: 12, gap: 8 },
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  statValue: { fontSize: 14, fontWeight: '900' },
  statLabel: { fontSize: 11, flexShrink: 1 },
});
