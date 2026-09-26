import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Platform, ScrollView } from 'react-native';
import Animated, {
  Easing, ZoomIn, FadeIn, useAnimatedProps, useAnimatedStyle, useSharedValue,
  withSequence, withSpring, withTiming, interpolate,
} from 'react-native-reanimated';
import { Touchable, Burst } from '../components/motion';
import * as Haptics from 'expo-haptics';
import { Page } from '../theme';
import { IslamicPattern } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line } from 'react-native-svg';
import { useLanguage } from '../context/LanguageContext';
import { fmt } from '../learn/format';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const R = 112;
const CIRCUM = 2 * Math.PI * R;

export default function TasbihScreen({ T, navigation }) {
  const { t } = useLanguage();
  const presets = [
    { ar: 'سُبْحَانَ ٱللَّٰهِ', tr: 'Subhanallah', target: 33 },
    { ar: 'ٱلْحَمْدُ لِلَّٰهِ', tr: 'Alhamdulillah', target: 33 },
    { ar: 'ٱللَّٰهُ أَكْبَرُ', tr: 'Allahu Akbar', target: 34 },
    { ar: 'لَا إِلَٰهَ إِلَّا ٱللَّٰه', tr: 'La ilaha illa Allah', target: 100 },
  ];

  const [presetIdx, setPresetIdx] = useState(0);
  const [count, setCount] = useState(0);
  const [rounds, setRounds] = useState(0);

  const p = presets[presetIdx];

  // UI-thread animation state
  const progress = useSharedValue(0);   // ring fill 0..1
  const press = useSharedValue(1);      // center disc scale
  const ripple = useSharedValue(0);     // expanding ring on each tap
  const glow = useSharedValue(0);       // halo when a round completes

  useEffect(() => {
    progress.value = withTiming(Math.min(count / p.target, 1), { duration: 260, easing: Easing.out(Easing.cubic) });
  }, [count, p.target]);

  const tap = () => {
    press.value = withSequence(withTiming(0.93, { duration: 70 }), withSpring(1, { damping: 9, stiffness: 260 }));
    ripple.value = 0;
    ripple.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.quad) });

    const next = count + 1;
    if (next >= p.target) {
      // Fill the ring completely, celebrate, then start the next round.
      progress.value = withSequence(
        withTiming(1, { duration: 200 }),
        withTiming(0, { duration: 500, easing: Easing.inOut(Easing.cubic) }),
      );
      glow.value = withSequence(withTiming(1, { duration: 220 }), withTiming(0, { duration: 900 }));
      setCount(0);
      setRounds(r => r + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      setCount(next);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const reset = () => { setCount(0); setRounds(0); };

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: CIRCUM * (1 - progress.value) }));
  const discStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ripple.value, [0, 1], [0.55, 0]),
    transform: [{ scale: interpolate(ripple.value, [0, 1], [0.75, 1.25]) }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value * 0.5,
    transform: [{ scale: 1 + glow.value * 0.12 }],
  }));

  return (
    <Page T={T} pad={false}>
      {/* Header */}
      <View style={styles.header}>
        <Touchable onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        <View style={styles.titleArea}>
          <Text style={[styles.title, { color: T.ink }]}>Tasbih</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>السبحة</Text>
        </View>
        <Touchable onPress={reset} style={styles.iconBtn} haptic>
          <Ionicons name="refresh" size={20} color={T.muted} />
        </Touchable>
      </View>

      {/* Preset strip */}
      <View style={styles.presetWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetContent}>
          {presets.map((pr, i) => (
            <Touchable
              key={i}
              haptic
              onPress={() => { setPresetIdx(i); setCount(0); setRounds(0); }}
              style={[
                styles.presetBtn,
                { backgroundColor: i === presetIdx ? T.ink : 'transparent', borderColor: T.hairlineStrong }
              ]}
            >
              <Text style={[styles.presetText, { color: i === presetIdx ? T.page : T.ink }]}>{pr.tr}</Text>
            </Touchable>
          ))}
        </ScrollView>
      </View>

      {/* Current Dhikr — cross-fades when the preset changes */}
      <Animated.View key={presetIdx} entering={FadeIn.duration(350)} style={styles.dhikrArea}>
        <Text style={[styles.arabicText, { color: T.ink }]}>{p.ar}</Text>
        <Text style={[styles.translitText, { color: T.muted }]}>{p.tr}</Text>
      </Animated.View>

      {/* Counter Ring */}
      <View style={styles.ringArea}>
        <Touchable activeOpacity={1} onPress={tap} style={styles.ringContainer}>
          <Animated.View pointerEvents="none" style={[styles.glowRing, { backgroundColor: T.accent }, glowStyle]} />
          <Animated.View pointerEvents="none" style={[styles.pulseRing, { borderColor: T.accent }, rippleStyle]} />

          <Svg width="260" height="260" viewBox="0 0 260 260">
            <Circle cx="130" cy="130" r={R} fill="none" stroke={T.hairlineStrong} strokeWidth="2" />
            <AnimatedCircle
              cx="130" cy="130" r={R}
              fill="none" stroke={T.accent} strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={CIRCUM}
              animatedProps={ringProps}
              transform="rotate(-90 130 130)"
            />
            {/* Ticks (simplified for performance) */}
            {Array.from({ length: 33 }).map((_, i) => {
              const a = (i / 33) * Math.PI * 2 - Math.PI / 2;
              const x1 = 130 + Math.cos(a) * (R + 10);
              const y1 = 130 + Math.sin(a) * (R + 10);
              const x2 = 130 + Math.cos(a) * (R + 14);
              const y2 = 130 + Math.sin(a) * (R + 14);
              return <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={T.hairlineStrong} strokeWidth="1" />;
            })}
          </Svg>

          <Burst trigger={rounds} color={T.accent} radius={150} />

          <Animated.View style={[
            styles.centerBox,
            { backgroundColor: T.surface, borderColor: T.hairline },
            discStyle,
          ]}>
            <IslamicPattern color={T.accent} opacity={0.05} size={32} />
            <View style={styles.centerText}>
              <Text style={[styles.label, { color: T.muted }]}>{t('count_caps')}</Text>
              <Animated.Text key={count} entering={ZoomIn.duration(160)} style={[styles.countNum, { color: T.ink }]}>{count}</Animated.Text>
              <Text style={[styles.targetText, { color: T.muted }]}>{fmt(t('of_n'), { n: p.target })}</Text>
            </View>
          </Animated.View>
        </Touchable>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={[styles.statLabel, { color: T.muted }]}>{t('rounds_caps')}</Text>
          <Animated.Text key={rounds} entering={ZoomIn.springify().damping(10)} style={[styles.statVal, { color: T.ink }]}>{rounds}</Animated.Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: T.hairlineStrong }]} />
        <View style={styles.statBox}>
          <Text style={[styles.statLabel, { color: T.muted }]}>{t('total_caps')}</Text>
          <Text style={[styles.statVal, { color: T.ink }]}>{rounds * p.target + count}</Text>
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: 54,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    padding: 6,
  },
  titleArea: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontStyle: 'italic',
    fontWeight: '500',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
  },
  subtitle: {
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
    marginTop: -2,
  },
  presetWrapper: {
    marginTop: 14,
  },
  presetContent: {
    paddingHorizontal: 22,
    gap: 8,
  },
  presetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '500',
  },
  dhikrArea: {
    alignItems: 'center',
    marginTop: 28,
    paddingHorizontal: 22,
  },
  arabicText: {
    fontSize: 32,
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
  },
  translitText: {
    fontSize: 16,
    fontStyle: 'italic',
    marginTop: 8,
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
  },
  ringArea: {
    alignItems: 'center',
    marginTop: 28,
  },
  ringContainer: {
    width: 260,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowRing: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  pulseRing: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    borderWidth: 2,
  },
  centerBox: {
    position: 'absolute',
    width: 208,
    height: 208,
    borderRadius: 104,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    zIndex: 1,
    alignItems: 'center',
  },
  label: {
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: '600',
  },
  countNum: {
    fontSize: 88,
    fontWeight: '500',
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
    lineHeight: 88,
    marginTop: 4,
  },
  targetText: {
    fontSize: 12,
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    marginTop: 20,
    marginBottom: 40,
  },
  statBox: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: '600',
  },
  statVal: {
    fontSize: 24,
    fontWeight: '500',
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 30,
    alignSelf: 'center',
  }
});
