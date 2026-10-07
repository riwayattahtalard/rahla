// "Listen & memorise": repeat a passage verse by verse, speed, sleep timer
// and continuous playback, for the Quran reader.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, Switch } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Ionicons } from '@expo/vector-icons';
import { Touchable } from './motion';
import { useAudio } from '../context/AudioContext';
import { REPEAT_EACH, REPEAT_TIMES } from '../quran/repeat';

const PREFS_KEY = 'hifzPrefs';
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];
const SLEEP = [null, 15, 30, 60, 'end'];

/**
 * verses: the reader's list; startIdx: the verse the passage starts at.
 * onStart({ fromIdx, toIdx, each, times }). autoNext/onAutoNext: continue
 * with the next surah (hidden in a juz, which already plays on).
 */
export default function HifzSheet({ visible, onClose, T, t, verses, startIdx, juz, autoNext, onAutoNext, onStart }) {
  const { playbackRate, setPlaybackRate, sleep, setSleepTimer } = useAudio();
  const [fromIdx, setFromIdx] = useState(0);
  const [toIdx, setToIdx] = useState(0);
  const [each, setEach] = useState(3);
  const [times, setTimes] = useState(1);

  // The last choices are kept for the next session.
  useEffect(() => {
    SecureStore.getItemAsync(PREFS_KEY).then((v) => {
      const p = v ? JSON.parse(v) : null;
      if (REPEAT_EACH.includes(p?.each)) setEach(p.each);
      if (REPEAT_TIMES.includes(p?.times)) setTimes(p.times);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!visible) return;
    const i = Math.max(0, Math.min(startIdx ?? 0, verses.length - 1));
    setFromIdx(i);
    setToIdx(i);
  }, [visible, startIdx, verses.length]);

  const surahOf = (i) => Number(verses[i]?.surah_number);
  const label = (i) => (verses[i] ? `${surahOf(i)}:${verses[i].number_in_surah}` : '–');
  // A passage stays inside one surah (one audio file).
  const canMove = (i) => i >= 0 && i < verses.length && surahOf(i) === surahOf(fromIdx);
  const moveFrom = (d) => {
    const i = fromIdx + d;
    if (i < 0 || i >= verses.length) return;
    setFromIdx(i);
    if (toIdx < i || surahOf(toIdx) !== surahOf(i)) setToIdx(i);
  };
  const moveTo = (d) => { const i = toIdx + d; if (i >= fromIdx && canMove(i)) setToIdx(i); };

  const start = () => {
    SecureStore.setItemAsync(PREFS_KEY, JSON.stringify({ each, times })).catch(() => {});
    onStart({ fromIdx, toIdx, each, times });
  };

  const sleepValue = !sleep ? null : sleep.endOfTrack ? 'end' : sleep.minutes;
  const sleepLeft = sleep?.endsAt ? Math.max(1, Math.round((sleep.endsAt - Date.now()) / 60000)) : null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Touchable activeOpacity={1} style={styles.overlay} onPress={onClose}>
        <Touchable activeOpacity={1} onPress={() => {}} style={[styles.sheet, { backgroundColor: T.page }]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
            <Text style={[styles.title, { color: T.ink }]}>{t('hifz_title')}</Text>

            {/* Passage */}
            <View style={styles.rangeRow}>
              <Stepper T={T} label={t('hifz_from')} value={label(fromIdx)} onMinus={() => moveFrom(-1)} onPlus={() => moveFrom(1)} />
              <Stepper T={T} label={t('hifz_to')} value={label(toIdx)} onMinus={() => moveTo(-1)} onPlus={() => moveTo(1)} />
            </View>

            <Choice T={T} label={t('hifz_each')} options={REPEAT_EACH} value={each} onChange={setEach} format={(n) => `${n}×`} />
            <Choice T={T} label={t('hifz_times')} options={REPEAT_TIMES} value={times} onChange={setTimes} format={(n) => (n === 0 ? '∞' : `${n}×`)} />

            <Touchable haptic onPress={start} style={[styles.startBtn, { backgroundColor: T.accent }]} accessibilityRole="button">
              <Ionicons name="repeat" size={18} color="#fff" />
              <Text style={styles.startText}>{t('hifz_start')}</Text>
            </Touchable>

            <View style={[styles.divider, { backgroundColor: T.hairline }]} />

            <Choice T={T} label={t('hifz_speed')} options={SPEEDS} value={playbackRate} onChange={setPlaybackRate} format={(n) => `${n}×`} />
            <Choice
              T={T}
              label={sleepLeft ? t('sleep_left', { n: sleepLeft }) : t('hifz_sleep')}
              options={SLEEP}
              value={sleepValue}
              onChange={setSleepTimer}
              format={(n) => (n === null ? t('sleep_off') : n === 'end' ? t('sleep_end') : t('sleep_min', { n }))}
            />

            {!juz && (
              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: T.ink }]}>{t('hifz_auto_next')}</Text>
                <Switch value={!!autoNext} onValueChange={onAutoNext} trackColor={{ true: T.accent, false: T.hairlineStrong }} />
              </View>
            )}
          </ScrollView>
        </Touchable>
      </Touchable>
    </Modal>
  );
}

function Stepper({ T, label, value, onMinus, onPlus }) {
  return (
    <View style={[styles.stepper, { borderColor: T.hairline }]}>
      <Text style={[styles.label, { color: T.muted }]}>{label}</Text>
      <View style={styles.stepperRow}>
        <Touchable onPress={onMinus} hitSlop={8} style={[styles.stepBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={`${label} −`}>
          <Ionicons name="remove" size={16} color={T.ink} />
        </Touchable>
        <Text style={[styles.stepValue, { color: T.ink }]}>{value}</Text>
        <Touchable onPress={onPlus} hitSlop={8} style={[styles.stepBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={`${label} +`}>
          <Ionicons name="add" size={16} color={T.ink} />
        </Touchable>
      </View>
    </View>
  );
}

function Choice({ T, label, options, value, onChange, format }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={[styles.label, { color: T.muted }]}>{label}</Text>
      <View style={styles.chips}>
        {options.map((o) => {
          const on = o === value;
          return (
            <Touchable
              key={String(o)}
              onPress={() => onChange(o)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[styles.chip, { borderColor: on ? T.accent : T.hairlineStrong, backgroundColor: on ? T.accent + '22' : 'transparent' }]}
            >
              <Text style={[styles.chipText, { color: on ? T.accentDeep : T.ink }]}>{format(o)}</Text>
            </Touchable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 36, maxHeight: '88%' },
  title: { fontSize: 18, fontWeight: '700' },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 0.3 },
  rangeRow: { flexDirection: 'row', gap: 12 },
  stepper: { flex: 1, borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBtn: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontSize: 16, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontSize: 13, fontWeight: '600' },
  startBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16, paddingVertical: 14 },
  startText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  divider: { height: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  switchLabel: { flex: 1, fontSize: 14 },
});
