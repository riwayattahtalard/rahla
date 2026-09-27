// The child's map: one winding path of lesson bubbles per unit, lessons
// unlocking one after the other. Leaving kids mode needs the parent gate.
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, BackHandler } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Touchable, Pulse, Reveal } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { useKidsMode } from '../../kids/KidsModeContext';
import { lessonStates, nextLesson, poolUpTo } from '../../kids/activities';
import { KID, UNIT_COLORS, AVATARS, STICKERS } from '../../kids/theme';
import ParentGate from '../../kids/ParentGate';
import { api } from '../../api';

// Bubbles zigzag across the screen like a path.
const OFFSETS = [0, 70, 100, 70, 0, -70, -100, -70];

export default function KidsHomeScreen({ navigation }) {
  const { t } = useLanguage();
  const { activeKid, exitKidsMode } = useKidsMode();
  const [curriculum, setCurriculum] = useState(null);
  const [states, setStates] = useState({});
  const [gate, setGate] = useState(false);

  useFocusEffect(useCallback(() => {
    let alive = true;
    Promise.all([api.getKidsCurriculum(), api.getKidProgress(activeKid.id)]).then(([units, progress]) => {
      if (!alive) return;
      setCurriculum(units);
      setStates(lessonStates(units, progress));
    });
    // Android back button: a child must not leave the kids area.
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => { alive = false; sub.remove(); };
  }, [activeKid.id]));

  const open = (lesson, unit) => {
    navigation.navigate('KidsLesson', { lesson, pool: poolUpTo(curriculum, lesson), color: UNIT_COLORS[unit.key] || KID.orange });
  };

  const totalStars = Object.values(states).reduce((sum, s) => sum + s.stars, 0);
  const next = curriculum ? nextLesson(curriculum, states) : null;
  const nextUnit = next && curriculum.find((u) => u.key === next.unit);

  return (
    <SafeAreaView style={styles.page} edges={['top']}>
      {/* Dark icons: the kids space is light whatever the app theme. */}
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <Text style={styles.avatar}>{AVATARS[activeKid.avatar] || '🙂'}</Text>
        <Text style={styles.kidName} numberOfLines={1}>{activeKid.name}</Text>
        <View style={styles.starPill}>
          <Text style={styles.starIcon}>⭐</Text>
          <Text style={styles.starCount}>{totalStars}</Text>
        </View>
        <Touchable onPress={() => setGate(true)} style={styles.lock} accessibilityLabel={t('kids_exit')}>
          <Ionicons name="lock-closed" size={18} color={KID.muted} />
        </Touchable>
      </View>

      {!curriculum ? (
        <ActivityIndicator color={KID.orange} size="large" style={{ flex: 1 }} />
      ) : curriculum.length === 0 ? (
        <Text style={styles.offline}>{t('kids_offline')}</Text>
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {next ? (
            <Pulse to={1.04} style={styles.playWrap}>
              <Touchable haptic onPress={() => open(next, nextUnit)} style={[styles.play, { backgroundColor: UNIT_COLORS[next.unit] || KID.orange }]}>
                <Ionicons name="play" size={34} color="#fff" />
                <Text style={styles.playText}>{t('kids_play')}</Text>
              </Touchable>
            </Pulse>
          ) : (
            <Text style={styles.allDone}>{t('kids_all_done')} 🎉</Text>
          )}

          {curriculum.map((unit, ui) => {
            const color = UNIT_COLORS[unit.key] || KID.orange;
            const earned = unit.lessons.every((l) => states[l.key]?.done);
            return (
              <Reveal key={unit.key} index={ui} cap={3}>
                <View style={styles.unit}>
                  <View style={[styles.unitHeader, { backgroundColor: color }]}>
                    <Text style={[styles.sticker, !earned && styles.stickerLocked]}>{STICKERS[unit.sticker] || '⭐'}</Text>
                    <Text style={styles.unitTitle}>{t(`qaida_unit_${unit.key}`)}</Text>
                    <Text style={styles.unitSample}>{unit.lessons[0].items.slice(0, 3).map((i) => i.text).join(' ')}</Text>
                  </View>
                  {unit.lessons.map((lesson, li) => {
                    const st = states[lesson.key] || {};
                    return (
                      <View key={lesson.key} style={[styles.bubbleRow, { transform: [{ translateX: OFFSETS[li % OFFSETS.length] }] }]}>
                        <Touchable
                          haptic
                          disabled={!st.unlocked}
                          onPress={() => open(lesson, unit)}
                          scaleTo={0.9}
                          style={[styles.bubble, { backgroundColor: st.unlocked ? color : KID.locked, borderColor: st.done ? KID.sun : 'rgba(0,0,0,0.08)' }]}
                        >
                          {st.unlocked
                            ? <Text style={styles.bubbleText}>{lesson.items[0].text}</Text>
                            : <Ionicons name="lock-closed" size={22} color="#fff" />}
                        </Touchable>
                        <Text style={styles.bubbleStars}>{st.done ? '⭐'.repeat(st.stars) : ' '}</Text>
                      </View>
                    );
                  })}
                </View>
              </Reveal>
            );
          })}
        </ScrollView>
      )}

      <ParentGate visible={gate} onCancel={() => setGate(false)} onPass={() => { setGate(false); exitKidsMode(); }} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: KID.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 10, gap: 10 },
  avatar: { fontSize: 38 },
  kidName: { flex: 1, fontSize: 22, fontWeight: '800', color: KID.ink },
  starPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: KID.card, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 2, borderColor: KID.line },
  starIcon: { fontSize: 18 },
  starCount: { fontSize: 18, fontWeight: '800', color: KID.ink },
  lock: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: KID.card, borderWidth: 2, borderColor: KID.line },
  offline: { flex: 1, textAlign: 'center', marginTop: 80, fontSize: 18, color: KID.muted, paddingHorizontal: 30 },
  body: { paddingBottom: 80, paddingTop: 8 },
  playWrap: { alignSelf: 'center', marginVertical: 14 },
  play: { width: 132, height: 132, borderRadius: 66, alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  playText: { color: '#fff', fontWeight: '900', fontSize: 16, marginTop: 2 },
  allDone: { textAlign: 'center', fontSize: 22, fontWeight: '800', color: KID.ink, marginVertical: 24 },
  unit: { marginTop: 18, alignItems: 'center' },
  unitHeader: { width: '88%', borderRadius: 24, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  sticker: { fontSize: 32 },
  stickerLocked: { opacity: 0.35 },
  unitTitle: { flex: 1, color: '#fff', fontSize: 20, fontWeight: '900' },
  unitSample: { color: 'rgba(255,255,255,0.9)', fontSize: 22, fontFamily: 'Amiri-Bold' },
  bubbleRow: { alignItems: 'center', marginVertical: 4 },
  bubble: { width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center', borderWidth: 5 },
  bubbleText: { color: '#fff', fontSize: 30, fontFamily: 'Amiri-Bold', lineHeight: 48 },
  bubbleStars: { fontSize: 12, height: 16, marginTop: 2 },
});
