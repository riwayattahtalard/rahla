import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Animated, ScrollView } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Page } from '../theme';
import { IslamicPattern } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line } from 'react-native-svg';

export default function TasbihScreen({ T, navigation }) {
  const presets = [
    { ar: 'سُبْحَانَ ٱللَّٰهِ', tr: 'Subhanallah', target: 33 },
    { ar: 'ٱلْحَمْدُ لِلَّٰهِ', tr: 'Alhamdulillah', target: 33 },
    { ar: 'ٱللَّٰهُ أَكْبَرُ', tr: 'Allahu Akbar', target: 34 },
    { ar: 'لَا إِلَٰهَ إِلَّا ٱللَّٰه', tr: 'La ilaha illa Allah', target: 100 },
  ];

  const [presetIdx, setPresetIdx] = useState(0);
  const [count, setCount] = useState(0);
  const [rounds, setRounds] = useState(0);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  const p = presets[presetIdx];
  const pct = Math.min(count / p.target, 1);

  const tap = () => {
    // Animation
    scaleAnim.setValue(0.95);
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();
    
    pulseAnim.setValue(1);
    Animated.timing(pulseAnim, { toValue: 0, duration: 400, useNativeDriver: true }).start();

    const next = count + 1;
    if (next >= p.target) {
      setCount(0);
      setRounds(r => r + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      setCount(next);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const reset = () => { setCount(0); setRounds(0); };

  const r = 112;
  const circum = 2 * Math.PI * r;
  const strokeDashoffset = circum * (1 - pct);

  return (
    <Page T={T} pad={false}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </TouchableOpacity>
        <View style={styles.titleArea}>
          <Text style={[styles.title, { color: T.ink }]}>Tasbih</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>السبحة</Text>
        </View>
        <TouchableOpacity onPress={reset} style={styles.iconBtn}>
          <Ionicons name="refresh" size={20} color={T.muted} />
        </TouchableOpacity>
      </View>

      {/* Preset strip */}
      <View style={styles.presetWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetContent}>
          {presets.map((pr, i) => (
            <TouchableOpacity 
              key={i} 
              onPress={() => { setPresetIdx(i); setCount(0); setRounds(0); }}
              style={[
                styles.presetBtn, 
                { backgroundColor: i === presetIdx ? T.ink : 'transparent', borderColor: T.hairlineStrong }
              ]}
            >
              <Text style={[styles.presetText, { color: i === presetIdx ? T.page : T.ink }]}>{pr.tr}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Current Dhikr */}
      <View style={styles.dhikrArea}>
        <Text style={[styles.arabicText, { color: T.ink }]}>{p.ar}</Text>
        <Text style={[styles.translitText, { color: T.muted }]}>{p.tr}</Text>
      </View>

      {/* Counter Ring */}
      <View style={styles.ringArea}>
        <TouchableOpacity activeOpacity={1} onPress={tap} style={styles.ringContainer}>
          {/* Pulse Effect */}
          <Animated.View style={[
            styles.pulseRing, 
            { 
              borderColor: T.accent, 
              opacity: pulseAnim,
              transform: [{ scale: pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1.2, 1] }) }]
            }
          ]} />

          <Svg width="260" height="260" viewBox="0 0 260 260">
            <Circle cx="130" cy="130" r={r} fill="none" stroke={T.hairlineStrong} strokeWidth="2" />
            <Circle 
              cx="130" cy="130" r={r} 
              fill="none" stroke={T.accent} strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={circum}
              strokeDashoffset={strokeDashoffset}
              transform="rotate(-90 130 130)"
            />
            {/* Ticks (simplified for performance) */}
            {Array.from({ length: 33 }).map((_, i) => {
              const a = (i / 33) * Math.PI * 2 - Math.PI / 2;
              const x1 = 130 + Math.cos(a) * (r + 10);
              const y1 = 130 + Math.sin(a) * (r + 10);
              const x2 = 130 + Math.cos(a) * (r + 14);
              const y2 = 130 + Math.sin(a) * (r + 14);
              return <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={T.hairlineStrong} strokeWidth="1" />;
            })}
          </Svg>

          <Animated.View style={[
            styles.centerBox, 
            { backgroundColor: T.surface, borderColor: T.hairline, transform: [{ scale: scaleAnim }] }
          ]}>
            <IslamicPattern color={T.accent} opacity={0.05} size={32} />
            <View style={styles.centerText}>
               <Text style={[styles.label, { color: T.muted }]}>COUNT</Text>
               <Text style={[styles.countNum, { color: T.ink }]}>{count}</Text>
               <Text style={[styles.targetText, { color: T.muted }]}>OF {p.target}</Text>
            </View>
          </Animated.View>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={[styles.statLabel, { color: T.muted }]}>ROUNDS</Text>
          <Text style={[styles.statVal, { color: T.ink }]}>{rounds}</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: T.hairlineStrong }]} />
        <View style={styles.statBox}>
          <Text style={[styles.statLabel, { color: T.muted }]}>TOTAL</Text>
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
