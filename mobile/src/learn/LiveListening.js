// What the phone hears while the student recites: a live level meter (the
// microphone works), the recogniser's state (listening / hearing speech) and
// the words recognised so far. It makes a silent failure visible: moving bars
// but no words means the voice arrives but isn't recognised.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { FONTS } from '../fonts';

export const METER_BARS = 28;

/** Volume from the recogniser (-2 = silent … 10 = loud) → bar height 0..1. */
export const levelToHeight = (v) => Math.max(0, Math.min(1, ((v ?? -2) + 2) / 12));

const STATUS_ICON = { starting: 'hourglass-outline', listening: 'mic-outline', speech: 'mic', silence: 'pause-outline' };

export default function LiveListening({ T, t, status, levels, transcript }) {
  const bars = Array.from({ length: METER_BARS }, (_, i) => levels[levels.length - METER_BARS + i]);
  const speaking = status === 'speech';
  return (
    <Animated.View entering={FadeIn} style={[styles.card, { backgroundColor: T.surface, borderColor: speaking ? T.accent : T.hairline }]}>
      <View style={styles.statusRow}>
        <Ionicons name={STATUS_ICON[status] || 'mic-outline'} size={16} color={speaking ? T.accent : T.muted} />
        <Text style={[styles.status, { color: speaking ? T.accent : T.muted }]}>{t(`rec_status_${status || 'starting'}`)}</Text>
      </View>

      <View style={styles.meter} accessibilityLabel={t('rec_meter')}>
        {bars.map((v, i) => {
          const h = levelToHeight(v);
          return (
            <View key={i} style={[styles.bar, { height: 4 + h * 40, backgroundColor: h > 0.2 ? T.accent : T.hairlineStrong, opacity: v === undefined ? 0.35 : 1 }]} />
          );
        })}
      </View>

      <Text style={[styles.heardLabel, { color: T.muted }]}>{t('rec_heard')}</Text>
      <Text style={[styles.heard, { color: transcript ? T.ink : T.muted }]} numberOfLines={4}>
        {transcript || '…'}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: 20, padding: 14, marginTop: 14 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  status: { fontSize: 13, fontWeight: '800' },
  meter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 48, marginVertical: 10 },
  bar: { width: 5, borderRadius: 3 },
  heardLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  heard: { fontFamily: FONTS.arabic, fontSize: 22, lineHeight: 38, textAlign: 'right', writingDirection: 'rtl', marginTop: 2 },
});
