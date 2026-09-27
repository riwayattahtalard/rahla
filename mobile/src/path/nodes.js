// Map nodes: each unit is a khatam star "button" with depth; the section
// challenge is a mihrab arch. Mastered units wear a strength ring that fades
// (and turns amber) as their ayahs fall due; gold units shine.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, Easing } from 'react-native-reanimated';
import Svg, { Polygon, Path, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Touchable, Pulse } from '../components/motion';
import { khatamPoints, archPath, ringDash } from './geometry';

const GOLD = '#F2B92C';
const GOLD_DEEP = '#B98309';
const WEAK = '#F28C28';

const STEP_ICONS = { listen: 'headset', read: 'book', memory: 'sparkles' };

/**
 * Floating "START" bubble beside the active node (on the side with room, so it
 * never covers the surah names above and below), nudging towards it.
 */
function StartBubble({ label, color, side, box }) {
  const x = useSharedValue(0);
  const dir = side === 'right' ? -1 : 1; // nudges towards the node
  React.useEffect(() => {
    x.value = withRepeat(withSequence(
      withTiming(4 * dir, { duration: 650, easing: Easing.inOut(Easing.quad) }),
      withTiming(0, { duration: 650, easing: Easing.inOut(Easing.quad) }),
    ), -1);
  }, [x, dir]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const place = side === 'right' ? { left: box + 2 } : { right: box + 2 };
  return (
    <Animated.View pointerEvents="none" style={[styles.bubble, place, { top: box / 2 - 16, borderColor: color }, style]}>
      <Text style={[styles.bubbleText, { color }]}>{label}</Text>
      <View style={[side === 'right' ? styles.tailLeft : styles.tailRight, side === 'right' ? { borderRightColor: color } : { borderLeftColor: color }]} />
    </Animated.View>
  );
}

export function UnitNode({ unit, theme, size = 78, startLabel, bubbleSide = 'right', onPress }) {
  const { state, gold, weak, strength, steps } = unit;
  const mastered = state === 'mastered';
  const locked = state === 'locked';
  const face = locked ? theme.locked : mastered && gold ? GOLD : theme.accent;
  const depth = locked ? theme.lockedDeep : mastered && gold ? GOLD_DEEP : theme.deep;
  const nextStep = steps?.find((s) => !s.done)?.mode || 'memory';
  const icon = locked ? 'lock-closed' : mastered ? (gold ? 'star' : 'checkmark') : STEP_ICONS[nextStep];
  const done = steps?.filter((s) => s.done).length || 0;

  const box = size + 22; // room for the ring
  const c = box / 2;
  const R = size / 2;
  const ringR = R + 7;

  const node = (
    <Touchable haptic disabled={locked} onPress={onPress} scaleTo={0.9} style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={box} height={box} style={StyleSheet.absoluteFill}>
        {mastered && strength != null && (
          <>
            <Circle cx={c} cy={c} r={ringR} stroke={theme.locked} strokeWidth={4} fill="none" opacity={0.7} />
            <Circle cx={c} cy={c} r={ringR} stroke={weak ? WEAK : gold ? GOLD : theme.accent} strokeWidth={4} fill="none"
              strokeLinecap="round" strokeDasharray={ringDash(ringR, strength)} transform={`rotate(-90 ${c} ${c})`} />
          </>
        )}
        {state === 'active' && done > 0 && (
          <Circle cx={c} cy={c} r={ringR} stroke={theme.accent} strokeWidth={4} fill="none" strokeLinecap="round"
            strokeDasharray={ringDash(ringR, done / 3)} transform={`rotate(-90 ${c} ${c})`} opacity={0.6} />
        )}
        <Polygon points={khatamPoints(c, c + 5, R)} fill={depth} />
        <Polygon points={khatamPoints(c, c, R)} fill={face} stroke="#FFFFFF" strokeWidth={2} strokeOpacity={locked ? 0.4 : 0.9} />
        <Circle cx={c} cy={c} r={R * 0.52} fill="#FFFFFF" opacity={locked ? 0.15 : 0.2} />
      </Svg>
      <Ionicons name={icon} size={size * 0.36} color={locked ? theme.lockedDeep : '#FFFFFF'} />
      {weak && (
        <View style={[styles.badge, { backgroundColor: WEAK }]}>
          <Ionicons name="refresh" size={12} color="#fff" />
        </View>
      )}
    </Touchable>
  );

  return (
    <View style={{ alignItems: 'center' }}>
      {state === 'active' && <StartBubble label={startLabel} color={theme.accent} side={bubbleSide} box={box} />}
      {state === 'active' ? <Pulse to={1.05} duration={1500}>{node}</Pulse> : node}
    </View>
  );
}

/** The section challenge: a mihrab arch with a trophy. */
export function ChallengeGate({ state, theme, label, onPress }) {
  const w = 96, h = 112;
  const passed = state === 'passed';
  const locked = state === 'locked';
  const face = locked ? theme.locked : passed ? GOLD : theme.accent;
  const depth = locked ? theme.lockedDeep : passed ? GOLD_DEEP : theme.deep;
  return (
    <View style={{ alignItems: 'center' }}>
      <Touchable haptic disabled={locked} onPress={onPress} scaleTo={0.92} style={{ width: w, height: h + 6, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={w} height={h + 6} style={StyleSheet.absoluteFill}>
          <Path d={archPath(w, h)} fill={depth} transform="translate(0 6)" />
          <Path d={archPath(w, h)} fill={face} stroke="#FFFFFF" strokeWidth={2.5} />
          <Path d={archPath(w - 28, h - 26)} fill="#FFFFFF" opacity={0.18} transform="translate(14 26)" />
        </Svg>
        <Ionicons name={locked ? 'lock-closed' : 'trophy'} size={36} color={locked ? theme.lockedDeep : '#FFFFFF'} style={{ marginTop: 18 }} />
      </Touchable>
      <Text style={[styles.gateLabel, { color: theme.ink }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { position: 'absolute', zIndex: 2, backgroundColor: '#FFFFFF', borderWidth: 2, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 },
  bubbleText: { fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  tailLeft: { position: 'absolute', left: -9, top: 8, width: 0, height: 0, borderTopWidth: 7, borderBottomWidth: 7, borderRightWidth: 8, borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  tailRight: { position: 'absolute', right: -9, top: 8, width: 0, height: 0, borderTopWidth: 7, borderBottomWidth: 7, borderLeftWidth: 8, borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  badge: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  gateLabel: { fontWeight: '900', fontSize: 13, marginTop: 6, letterSpacing: 0.5 },
});
