import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Platform, Modal } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../../theme';
import { Touchable, Reveal, ProgressBar, Skeleton, Pulse } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../api';
import { fmt, LEVEL_COLORS, PATH_STEPS } from '../../learn/format';

const MODES = [
  { id: 'path', icon: 'trail-sign', steps: PATH_STEPS },
  { id: 'listen', icon: 'headset', steps: ['listen'] },
  { id: 'read', icon: 'book', steps: ['read'] },
  { id: 'memory', icon: 'eye-off', steps: ['memory'] },
];

export default function CourseScreen({ T, navigation, route }) {
  const { course } = route.params;
  const { t, lang } = useLanguage();
  const [lessons, setLessons] = useState(null);
  const [picked, setPicked] = useState(null); // lesson whose mode sheet is open

  useFocusEffect(useCallback(() => {
    api.getLearnLessons(course.id).then(setLessons).catch(() => setLessons([]));
  }, [course.id]));

  const levelColor = LEVEL_COLORS[course.level] || T.accent;
  // Suggest the first lesson that isn't mastered yet.
  const nextId = lessons?.find(l => !l.completed_at)?.id;
  const mastered = lessons?.filter(l => l.completed_at).length || 0;

  const start = (lesson, mode) => {
    setPicked(null);
    navigation.navigate('Recitation', { lesson, steps: mode.steps });
  };

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>
        <View style={styles.topBar}>
          <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]}>
            <Ionicons name="arrow-back" size={20} color={T.ink} />
          </Touchable>
        </View>

        <Reveal index={0} style={styles.header}>
          <View style={[styles.levelPill, { backgroundColor: levelColor + '1F' }]}>
            <Text style={[styles.levelText, { color: levelColor }]}>{t(`level_${course.level}`)}</Text>
          </View>
          <Text style={[styles.title, { color: T.ink }]}>{lang === 'ar' && course.title_ar ? course.title_ar : course.title}</Text>
          {!!course.title_ar && lang !== 'ar' && <Text style={[styles.titleAr, { color: T.accent }]}>{course.title_ar}</Text>}
          <Text style={[styles.desc, { color: T.muted }]}>{course.description}</Text>
          {lessons && (
            <>
              <Text style={[styles.meta, { color: T.muted }]}>
                {fmt(t('learn_lessons_done'), { done: mastered, total: lessons.length })}
              </Text>
              <ProgressBar progress={lessons.length ? mastered / lessons.length : 0} color={levelColor} track={T.hairline} height={6} style={{ marginTop: 8 }} />
            </>
          )}
        </Reveal>

        <View style={styles.path}>
          {lessons === null
            ? [0, 1, 2, 3].map(i => (
                <Skeleton key={i} height={78} radius={18} color={T.dark ? 'rgba(255,255,255,0.07)' : T.surfaceDeep} style={{ marginBottom: 14 }} />
              ))
            : lessons.map((l, i) => {
                const done = !!l.completed_at;
                const isNext = l.id === nextId;
                const range = l.ayah_start === l.ayah_end ? `${l.ayah_start}` : `${l.ayah_start}–${l.ayah_end}`;
                return (
                  <Reveal key={l.id} index={1 + i} delay={50} cap={16}>
                    <View style={styles.row}>
                      {/* Timeline rail + node */}
                      <View style={styles.rail}>
                        {i > 0 && <View style={[styles.railLine, styles.railTop, { backgroundColor: T.hairlineStrong }]} />}
                        {i < lessons.length - 1 && <View style={[styles.railLine, styles.railBottom, { backgroundColor: T.hairlineStrong }]} />}
                        {isNext ? (
                          <Pulse to={1.15} duration={900}>
                            <View style={[styles.node, { backgroundColor: T.accent }]}>
                              <Ionicons name="play" size={14} color="#fff" />
                            </View>
                          </Pulse>
                        ) : (
                          <View style={[styles.node, { backgroundColor: done ? levelColor : T.surface, borderColor: done ? levelColor : T.hairlineStrong, borderWidth: 1 }]}>
                            {done
                              ? <Ionicons name="checkmark" size={16} color="#fff" />
                              : <Text style={[styles.nodeNum, { color: T.muted }]}>{i + 1}</Text>}
                          </View>
                        )}
                      </View>

                      <Touchable
                        haptic
                        onPress={() => setPicked(l)}
                        style={[
                          styles.lessonCard,
                          { backgroundColor: T.surface, borderColor: isNext ? T.accent : T.hairline },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.lessonTitle, { color: T.ink }]}>{l.title}</Text>
                          <Text style={[styles.lessonSub, { color: T.muted }]}>
                            {l.surah_name_en} · {range}
                          </Text>
                          <View style={styles.modesRow}>
                            {PATH_STEPS.map(m => (
                              <Ionicons
                                key={m}
                                name={MODES.find(x => x.id === m).icon}
                                size={12}
                                color={l.modes_done?.includes(m) ? levelColor : T.subtle}
                              />
                            ))}
                            {done && <Text style={[styles.masteredText, { color: levelColor }]}>{t('learn_mastered_badge')}</Text>}
                            {!done && l.best_score > 0 && (
                              <Text style={[styles.bestText, { color: T.muted }]}>{Math.round(l.best_score * 100)}%</Text>
                            )}
                          </View>
                        </View>
                        <Text style={[styles.surahAr, { color: T.accentDeep }]}>{l.surah_name_ar}</Text>
                      </Touchable>
                    </View>
                  </Reveal>
                );
              })}
        </View>
      </ScrollView>

      {/* Mode picker */}
      <Modal visible={!!picked} transparent animationType="fade" onRequestClose={() => setPicked(null)}>
        <Touchable activeOpacity={1} style={styles.overlay} onPress={() => setPicked(null)}>
          <Animated.View entering={SlideInDown.springify().damping(20)} style={[styles.sheet, { backgroundColor: T.page }]}>
            <Touchable activeOpacity={1} onPress={() => {}}>
              <View style={[styles.grabber, { backgroundColor: T.hairlineStrong }]} />
              <Text style={[styles.sheetTitle, { color: T.ink }]}>{picked?.title}</Text>
              <Text style={[styles.sheetSub, { color: T.muted }]}>{t('learn_choose_mode')}</Text>
              {MODES.map((m, i) => (
                <Reveal key={m.id} index={i} delay={50}>
                  <Touchable
                    haptic
                    onPress={() => start(picked, m)}
                    style={[
                      styles.modeCard,
                      m.id === 'path'
                        ? { backgroundColor: T.accent, borderColor: T.accent }
                        : { backgroundColor: T.surface, borderColor: T.hairline },
                    ]}
                  >
                    <View style={[styles.modeIcon, { backgroundColor: m.id === 'path' ? 'rgba(255,255,255,0.2)' : T.accent + '1F' }]}>
                      <Ionicons name={m.icon} size={20} color={m.id === 'path' ? '#fff' : T.accentDeep} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modeTitle, { color: m.id === 'path' ? '#fff' : T.ink }]}>{t(`mode_${m.id}`)}</Text>
                      <Text style={[styles.modeDesc, { color: m.id === 'path' ? 'rgba(255,255,255,0.8)' : T.muted }]}>{t(`mode_${m.id}_desc`)}</Text>
                    </View>
                    {picked?.modes_done?.includes(m.id) && (
                      <Ionicons name="checkmark-circle" size={18} color={m.id === 'path' ? '#fff' : T.accent} />
                    )}
                  </Touchable>
                </Reveal>
              ))}
            </Touchable>
          </Animated.View>
        </Touchable>
      </Modal>
    </Page>
  );
}

const serif = Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif';
const arabic = Platform.OS === 'ios' ? 'Amiri' : 'serif';

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 22, paddingTop: 12 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: 22, marginTop: 14 },
  levelPill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  levelText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  title: { fontSize: 30, fontStyle: 'italic', fontFamily: serif, marginTop: 10 },
  titleAr: { fontSize: 20, fontFamily: arabic, marginTop: 2 },
  desc: { fontSize: 14, marginTop: 8, lineHeight: 20 },
  meta: { fontSize: 12, fontWeight: '700', marginTop: 16 },
  path: { paddingHorizontal: 16, marginTop: 22 },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  rail: { width: 44, alignItems: 'center', justifyContent: 'center' },
  railLine: { position: 'absolute', width: 2, left: 21 },
  railTop: { top: 0, height: '50%' },
  railBottom: { bottom: 0, height: '50%' },
  node: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  nodeNum: { fontSize: 12, fontWeight: '800' },
  lessonCard: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, padding: 14, marginVertical: 7, gap: 10 },
  lessonTitle: { fontSize: 16, fontWeight: '700' },
  lessonSub: { fontSize: 12, marginTop: 3 },
  modesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  masteredText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', marginLeft: 4 },
  bestText: { fontSize: 11, fontWeight: '700', marginLeft: 4 },
  surahAr: { fontSize: 20, fontFamily: arabic },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 40 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  sheetTitle: { fontSize: 22, fontWeight: '700' },
  sheetSub: { fontSize: 14, marginTop: 4, marginBottom: 16 },
  modeCard: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18, borderWidth: 1, padding: 14, marginBottom: 10 },
  modeIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  modeTitle: { fontSize: 15, fontWeight: '700' },
  modeDesc: { fontSize: 12, marginTop: 2 },
});
