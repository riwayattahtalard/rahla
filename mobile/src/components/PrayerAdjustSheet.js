// "Adjust prayer times": move each prayer by a few minutes to match the
// local mosque or the official calendar (e.g. Tunisia's Ministry of
// Religious Affairs). Shows the calculated time next to the adjusted one.
// Screen readers get each prayer as an adjustable control (swipe up/down).
import React from 'react';
import { View, Text, StyleSheet, ScrollView, Modal, Dimensions } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Touchable } from './motion';
import { computePrayerTimes, DEFAULT_SETTINGS, PRAYERS, hhmm } from '../prayer/times';

export const MAX_ADJUST = 30;
const ADJUSTABLE = PRAYERS.filter((p) => !p.nonFard);
const SHEET_MAX = Dimensions.get('window').height * 0.8;

const signed = (v) => `${v > 0 ? '+' : ''}${v}`;

export default function PrayerAdjustSheet({ visible, onClose, T, t, lang, place, settings, onAdjust, onReset }) {
  if (!visible || !place) return null;
  const adj = { ...DEFAULT_SETTINGS.adjustments, ...(settings.adjustments || {}) };
  // The times before any adjustment, to show what is being moved.
  const base = computePrayerTimes(place, { ...settings, adjustments: DEFAULT_SETTINGS.adjustments });
  const anyAdjusted = ADJUSTABLE.some((p) => adj[p.key]);
  const onAccent = T.dark ? '#1a1a1a' : '#fff';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Touchable activeOpacity={1} style={styles.overlay} onPress={onClose} accessibilityLabel={t('adjust_done')}>
        <Animated.View entering={SlideInDown.springify().damping(20)} style={[styles.sheet, { backgroundColor: T.page }]}>
          <Touchable activeOpacity={1} onPress={() => {}} accessible={false}>
            <ScrollView style={{ maxHeight: SHEET_MAX }} showsVerticalScrollIndicator={false}>
              <View style={styles.handle} />
              <Text style={[styles.title, { color: T.ink }]} accessibilityRole="header">{t('adjust_times_btn')}</Text>
              <Text style={[styles.hint, { color: T.muted }]}>{t('adjust_hint')}</Text>

              {ADJUSTABLE.map((p) => {
                const v = adj[p.key] || 0;
                const calc = base.find((b) => b.key === p.key)?.at;
                const now = calc ? hhmm(new Date(calc.getTime() + v * 60000)) : '--:--';
                const name = lang === 'ar' ? p.ar : p.en;
                const valueText = t('adjust_value_a11y', { v: signed(v), t: now });
                const step = (d) => onAdjust(p.key, d);
                return (
                  <View key={p.key} style={[styles.row, { borderColor: T.hairline, backgroundColor: v ? T.surface : 'transparent' }]}>
                    <View
                      style={{ flex: 1 }}
                      accessible
                      accessibilityRole="adjustable"
                      accessibilityLabel={name}
                      accessibilityValue={{ text: valueText }}
                      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                      onAccessibilityAction={(e) => {
                        if (e.nativeEvent.actionName === 'increment' && v < MAX_ADJUST) step(1);
                        if (e.nativeEvent.actionName === 'decrement' && v > -MAX_ADJUST) step(-1);
                      }}
                    >
                      <Text style={[styles.name, { color: T.ink }]}>
                        {name}{lang !== 'ar' && <Text style={{ color: T.muted, fontSize: 15 }}>  {p.ar}</Text>}
                      </Text>
                      <Text style={[styles.calc, { color: T.muted }]}>{t('adjust_calc', { t: calc ? hhmm(calc) : '--:--' })}</Text>
                    </View>
                    <Touchable
                      onPress={() => step(-1)}
                      disabled={v <= -MAX_ADJUST}
                      style={[styles.stepBtn, { borderColor: T.hairlineStrong, opacity: v <= -MAX_ADJUST ? 0.35 : 1 }]}
                      accessibilityRole="button"
                      accessibilityLabel={t('adjust_earlier_a11y', { p: name })}
                      hitSlop={6}
                    >
                      <Ionicons name="remove" size={22} color={T.ink} />
                    </Touchable>
                    <View style={styles.value} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                      <Text style={[styles.time, { color: T.ink }]}>{now}</Text>
                      <Text style={[styles.delta, { color: v ? T.accentDeep : T.muted }]}>{v ? t('adjusted_badge', { v: signed(v) }) : t('adjust_none')}</Text>
                    </View>
                    <Touchable
                      onPress={() => step(1)}
                      disabled={v >= MAX_ADJUST}
                      style={[styles.stepBtn, { borderColor: T.hairlineStrong, opacity: v >= MAX_ADJUST ? 0.35 : 1 }]}
                      accessibilityRole="button"
                      accessibilityLabel={t('adjust_later_a11y', { p: name })}
                      hitSlop={6}
                    >
                      <Ionicons name="add" size={22} color={T.ink} />
                    </Touchable>
                  </View>
                );
              })}

              <View style={styles.actions}>
                <Touchable
                  onPress={onReset}
                  disabled={!anyAdjusted}
                  style={[styles.actionBtn, { borderColor: T.hairlineStrong, opacity: anyAdjusted ? 1 : 0.4 }]}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !anyAdjusted }}
                >
                  <Ionicons name="refresh" size={18} color={T.ink} />
                  <Text style={[styles.actionText, { color: T.ink }]}>{t('adjust_reset')}</Text>
                </Touchable>
                <Touchable onPress={onClose} style={[styles.actionBtn, { backgroundColor: T.accent, borderColor: T.accent }]} accessibilityRole="button">
                  <Ionicons name="checkmark" size={18} color={onAccent} />
                  <Text style={[styles.actionText, { color: onAccent }]}>{t('adjust_done')}</Text>
                </Touchable>
              </View>
            </ScrollView>
          </Touchable>
        </Animated.View>
      </Touchable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 36 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(128,128,128,0.4)', marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '700' },
  hint: { fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, marginTop: 10 },
  name: { fontSize: 18, fontWeight: '600' },
  calc: { fontSize: 13, marginTop: 2 },
  stepBtn: { width: 48, height: 48, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  value: { minWidth: 70, alignItems: 'center' },
  time: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  delta: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 20 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderRadius: 16, paddingVertical: 14 },
  actionText: { fontSize: 16, fontWeight: '700' },
});
