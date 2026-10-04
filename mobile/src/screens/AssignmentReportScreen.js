import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../theme';
import { Touchable, Reveal, ProgressBar } from '../components/motion';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { api } from '../api';

// Teacher's view of one assignment: each student's result and hardest words.
export default function AssignmentReportScreen({ T, navigation, route }) {
  const { circleId, assignmentId } = route.params;
  const { t, lang } = useLanguage();
  const [report, setReport] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api.getAssignmentReport(circleId, assignmentId)
      .then(r => (r && !r.error ? setReport(r) : setError(true)))
      .catch(() => setError(true));
  }, [circleId, assignmentId]);

  const fmtDate = (d) => d ? new Date(d).toLocaleDateString(lang === 'fr' ? 'fr-FR' : lang === 'ar' ? 'ar' : 'en-US', { day: 'numeric', month: 'short' }) : '—';

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView contentContainerStyle={styles.body}>
        <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>
        {!report ? (
          error
            ? <Text style={{ color: T.muted, marginTop: 30 }}>{t('learn_load_failed')}</Text>
            : <ActivityIndicator color={T.accent} style={{ marginTop: 40 }} />
        ) : (
          <>
            <Reveal index={0}>
              <Text style={[styles.title, { color: T.ink }]}>{report.assignment.lesson_title}</Text>
              <Text style={[styles.sub, { color: T.muted }]}>{t('class_report')} · {report.assignment.surah_name_en} {report.assignment.ayah_start}–{report.assignment.ayah_end}</Text>
            </Reveal>
            {report.members.length === 0 && <Text style={{ color: T.muted, marginTop: 20 }}>{t('no_students_yet')}</Text>}
            {report.members.map((m, i) => (
              <Reveal key={m.user_id} index={i + 1} delay={50} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                <View style={styles.row}>
                  <View style={[styles.avatar, { backgroundColor: T.accent + '22' }]}>
                    <Text style={{ color: T.accentDeep, fontWeight: '800' }}>{(m.full_name || '?')[0].toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: T.ink }]}>{m.full_name || '—'}</Text>
                    <Text style={[styles.meta, { color: T.muted }]}>
                      {t('attempts_n', { n: m.attempts })} · {t('last_practice', { d: fmtDate(m.last_attempt_at) })}
                    </Text>
                  </View>
                  {m.completed_at
                    ? <Ionicons name="checkmark-circle" size={22} color="#2E9E6B" />
                    : <Text style={[styles.score, { color: T.ink }]}>{Math.round(m.best_score * 100)}%</Text>}
                </View>
                <ProgressBar progress={m.best_score} color={m.completed_at ? '#2E9E6B' : T.accent} track={T.hairline} style={{ marginTop: 10 }} />
                {m.missed_words?.length > 0 && (
                  <View style={styles.missed}>
                    <Text style={[styles.meta, { color: T.muted }]}>{t('often_missed')}</Text>
                    <Text style={[styles.words, { color: '#D64545' }]}>{m.missed_words.join('   ')}</Text>
                  </View>
                )}
              </Reveal>
            ))}
          </>
        )}
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { padding: 22, paddingBottom: 60 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, fontFamily: FONTS.serifItalic, marginTop: 16 },
  sub: { fontSize: 13, marginTop: 4, marginBottom: 8 },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 15, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2 },
  score: { fontSize: 16, fontWeight: '800' },
  missed: { marginTop: 10 },
  words: { fontSize: 20, fontFamily: FONTS.quran, marginTop: 4, textAlign: 'right' },
});
