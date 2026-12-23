import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, TextInput, ActivityIndicator, Alert } from 'react-native';
import KeyboardAware from './KeyboardAware';
import { useFocusEffect } from '@react-navigation/native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Touchable, Reveal, ProgressBar } from './motion';
import { useLanguage } from '../context/LanguageContext';
import { PATH_STEPS } from '../learn/format';
import { api } from '../api';

const isoDate = (d) => d.toISOString().slice(0, 10);
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDate(d); };

/**
 * Teacher mode inside a circle. Members see assigned lessons with their own
 * progress and start them; the owner (teacher) also assigns lessons and opens
 * each assignment's class report.
 */
export default function CircleAssignments({ circleId, T, navigation, index = 1 }) {
  const { t, lang } = useLanguage();
  const [state, setState] = useState(null); // { assignments, is_teacher }
  const [picking, setPicking] = useState(false);

  const load = useCallback(async () => {
    const res = await api.getAssignments(circleId).catch(() => null);
    setState(res && !res.error ? res : { assignments: [], is_teacher: false });
  }, [circleId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!state) return null;
  const { assignments, is_teacher: isTeacher } = state;
  if (!assignments.length && !isTeacher) return null;

  const remove = (a) => Alert.alert(t('remove_assignment'), a.lesson_title, [
    { text: t('cancel'), style: 'cancel' },
    { text: t('remove'), style: 'destructive', onPress: async () => { await api.removeAssignment(circleId, a.id); load(); } },
  ]);

  return (
    <Reveal index={index} style={styles.section}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: T.ink }]}>{t('assignments_caps')}</Text>
        {isTeacher && (
          <Touchable haptic onPress={() => setPicking(true)} style={[styles.addBtn, { backgroundColor: T.accent }]}>
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={styles.addText}>{t('assign_lesson')}</Text>
          </Touchable>
        )}
      </View>

      {!assignments.length && <Text style={[styles.empty, { color: T.muted }]}>{t('no_assignments_teacher')}</Text>}

      {assignments.map(a => {
        const done = !!a.my_completed_at;
        const overdue = a.due_date && !done && new Date(a.due_date) < new Date(new Date().toDateString());
        return (
          <View key={a.id} style={[styles.card, { backgroundColor: T.surface, borderColor: overdue ? '#E6A23C' : T.hairline }]}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.lesson, { color: T.ink }]}>{a.lesson_title}</Text>
                <Text style={[styles.meta, { color: T.muted }]}>
                  {a.surah_name_en} {a.ayah_start}–{a.ayah_end}
                  {a.due_date ? `  ·  ${t('due_on', { d: new Date(a.due_date).toLocaleDateString(lang === 'fr' ? 'fr-FR' : lang === 'ar' ? 'ar' : 'en-US', { day: 'numeric', month: 'short' }) })}` : ''}
                </Text>
              </View>
              <Text style={[styles.surahAr, { color: T.accentDeep }]}>{a.surah_name_ar}</Text>
            </View>
            {!!a.note && <Text style={[styles.note, { color: T.ink }]}>“{a.note}”</Text>}

            {isTeacher ? (
              <>
                <ProgressBar progress={a.members_total ? a.members_done / a.members_total : 0} color={T.accent} track={T.hairline} style={{ marginTop: 12 }} />
                <View style={styles.row}>
                  <Text style={[styles.meta, { color: T.muted, flex: 1 }]}>{t('members_mastered', { d: a.members_done, n: a.members_total })}</Text>
                  <Touchable onPress={() => remove(a)} style={styles.iconAction} accessibilityRole="button" accessibilityLabel={t('delete_a11y')}>
                    <Ionicons name="trash-outline" size={16} color={T.muted} />
                  </Touchable>
                  <Touchable haptic onPress={() => navigation.navigate('AssignmentReport', { circleId, assignmentId: a.id })} style={[styles.smallBtn, { borderColor: T.hairlineStrong }]}>
                    <Text style={{ color: T.ink, fontWeight: '700', fontSize: 12 }}>{t('class_report')}</Text>
                  </Touchable>
                </View>
              </>
            ) : (
              <View style={styles.row}>
                <Text style={[styles.status, { color: done ? '#2E9E6B' : overdue ? '#E6A23C' : T.muted }]}>
                  {done ? t('learn_mastered_badge') : a.my_best_score > 0 ? t('best_pct', { p: Math.round(a.my_best_score * 100) }) : t('not_started')}
                </Text>
                <Touchable
                  haptic
                  onPress={() => navigation.navigate('Recitation', {
                    lesson: { id: a.lesson_id, title: a.lesson_title, surah_number: a.surah_number, ayah_start: a.ayah_start, ayah_end: a.ayah_end, pass_score: 0.8 },
                    steps: PATH_STEPS,
                  })}
                  style={[styles.smallBtn, { backgroundColor: T.accent, borderColor: T.accent }]}
                >
                  <Ionicons name="mic" size={14} color="#fff" />
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>{done ? t('learn_retry') : t('start')}</Text>
                </Touchable>
              </View>
            )}
          </View>
        );
      })}

      {picking && <AssignSheet T={T} t={t} circleId={circleId} onClose={() => setPicking(false)} onDone={() => { setPicking(false); load(); }} />}
    </Reveal>
  );
}

// Teacher picks a lesson (course → lesson), an optional due date and a note.
function AssignSheet({ T, t, circleId, onClose, onDone }) {
  const [courses, setCourses] = useState(null);
  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState(null);
  const [lesson, setLesson] = useState(null);
  const [due, setDue] = useState(inDays(7));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => { api.getLearnCourses().then(setCourses).catch(() => setCourses([])); }, []);
  const openCourse = async (c) => { setCourse(c); setLessons(null); setLessons(await api.getLearnLessons(c.id).catch(() => [])); };

  const save = async () => {
    setSaving(true);
    const res = await api.assignLesson(circleId, lesson.id, due, note);
    setSaving(false);
    if (res && !res.error) onDone();
    else Alert.alert(t('error'), res?.error || t('check_connection'));
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAware>
      <Touchable activeOpacity={1} style={styles.overlay} onPress={onClose}>
        <Animated.View entering={SlideInDown.springify().damping(20)} style={[styles.sheet, { backgroundColor: T.page }]}>
          <Touchable activeOpacity={1} onPress={() => {}}>
            <Text style={[styles.sheetTitle, { color: T.ink }]}>{t('assign_lesson')}</Text>
            <ScrollView style={{ maxHeight: 280 }}>
              {!course ? (courses === null ? <ActivityIndicator color={T.accent} /> : courses.map(c => (
                <Touchable key={c.id} onPress={() => openCourse(c)} style={[styles.pickRow, { borderBottomColor: T.hairline }]}>
                  <Text style={{ color: T.ink, flex: 1, fontWeight: '600' }}>{c.title}</Text>
                  <Ionicons name="chevron-forward" size={16} color={T.muted} />
                </Touchable>
              ))) : (
                <>
                  <Touchable onPress={() => { setCourse(null); setLesson(null); }} style={styles.backRow}>
                    <Ionicons name="chevron-back" size={16} color={T.accentDeep} />
                    <Text style={{ color: T.accentDeep, fontWeight: '700' }}>{course.title}</Text>
                  </Touchable>
                  {lessons === null ? <ActivityIndicator color={T.accent} /> : lessons.map(l => (
                    <Touchable key={l.id} onPress={() => setLesson(l)} style={[styles.pickRow, { borderBottomColor: T.hairline }]}>
                      <Text style={{ color: T.ink, flex: 1 }}>{l.title}</Text>
                      {lesson?.id === l.id && <Ionicons name="checkmark-circle" size={18} color={T.accent} />}
                    </Touchable>
                  ))}
                </>
              )}
            </ScrollView>

            {lesson && (
              <>
                <Text style={[styles.label, { color: T.muted }]}>{t('due_date')}</Text>
                <View style={styles.chips}>
                  {[[3, t('in_n_days', { n: 3 })], [7, t('in_n_days', { n: 7 })], [14, t('in_n_days', { n: 14 })], [0, t('no_due_date')]].map(([n, label]) => {
                    const value = n ? inDays(n) : '';
                    return (
                      <Touchable key={n} onPress={() => setDue(value)} style={[styles.chip, { borderColor: due === value ? T.accent : T.hairlineStrong, backgroundColor: due === value ? T.accent : 'transparent' }]}>
                        <Text style={{ color: due === value ? '#fff' : T.ink, fontSize: 12, fontWeight: '700' }}>{label}</Text>
                      </Touchable>
                    );
                  })}
                </View>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  placeholder={t('note_for_students')}
                  placeholderTextColor={T.subtle}
                  maxLength={500}
                  style={[styles.input, { borderColor: T.hairlineStrong, color: T.ink, backgroundColor: T.surface }]}
                />
                <Touchable haptic disabled={saving} onPress={save} style={[styles.saveBtn, { backgroundColor: T.accent }]}>
                  {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.addText}>{t('assign_to_circle')}</Text>}
                </Touchable>
              </>
            )}
          </Touchable>
        </Animated.View>
      </Touchable>
      </KeyboardAware>
    </Modal>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: 20, marginTop: 24 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  addText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  empty: { fontSize: 13, lineHeight: 19 },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lesson: { fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 3 },
  surahAr: { fontSize: 20 },
  note: { fontSize: 13, fontStyle: 'italic', paddingHorizontal: 3, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  status: { flex: 1, fontSize: 12, fontWeight: '700' },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  iconAction: { padding: 6 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 36 },
  sheetTitle: { fontSize: 20, fontWeight: '700', marginBottom: 10 },
  pickRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 16, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  input: { borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 14 },
  saveBtn: { height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
});
