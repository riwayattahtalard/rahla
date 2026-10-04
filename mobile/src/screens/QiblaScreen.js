import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Pulse, Touchable } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line, Text as SvgText, G, Path } from 'react-native-svg';
import { useHeading, useQiblaTarget } from '../prayer/useQibla';
import * as Haptics from 'expo-haptics';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';


export default function QiblaScreen({ T, navigation }) {
  const { t } = useLanguage();
  // Device heading (from the OS compass) and the Qibla bearing for this place.
  const { heading: compass, lowAccuracy } = useHeading();
  const target = useQiblaTarget();
  const current = compass ?? 0;
  const heading = target.bearing ?? 0; // Qibla bearing, degrees from north

  // Continuous (unwrapped) dial angle so crossing 359°→0° doesn't spin the
  // dial all the way round; the spring smooths the sensor steps.
  const dial = useSharedValue(0);
  const unwrapped = useRef(null);
  const dialStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${dial.value}deg` }] }));
  useEffect(() => {
    if (compass === null) return;
    if (unwrapped.current === null) unwrapped.current = compass;
    else unwrapped.current += ((compass - (unwrapped.current % 360) + 540) % 360) - 180;
    dial.value = withSpring(-unwrapped.current, { damping: 20, stiffness: 90, mass: 0.6 });
  }, [compass, dial]);

  const diff = ((heading - current + 360) % 360);
  const aligned = target.bearing !== null && compass !== null && (diff < 5 || diff > 355);

  const alignP = useSharedValue(0);
  useEffect(() => {
    alignP.value = withTiming(aligned ? 1 : 0, { duration: 300 });
    if (aligned) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [alignP, aligned]);
  const kaabaStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(alignP.value, [0, 1], [T.surface, T.accent]),
    transform: [{ scale: 1 + alignP.value * 0.08 }],
  }), [T.surface, T.accent]);


  return (
    <Page T={T} pad={false}>
      <View style={[styles.topBar, { flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
        {navigation?.canGoBack() && (
          <Touchable onPress={() => navigation.goBack()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('back')}>
            <Ionicons name="arrow-back" size={22} color={T.ink} />
          </Touchable>
        )}
        <View>
          <Text style={[styles.topTitle, { color: T.ink }]}>Qibla</Text>
          <Text style={[styles.topArabic, { color: T.muted }]}>القِبْلَة</Text>
        </View>
      </View>

      <Text style={[styles.introText, { color: T.muted }]}>
        {{ gps: t('qibla_live'), saved: t('qibla_saved_place'), denied: t('qibla_location_needed'), nofix: t('qibla_no_fix') }[target.source] || t('qibla_acquiring')}
      </Text>
      {lowAccuracy && (
        <Text style={[styles.introText, { color: T.accentDeep, marginTop: 4 }]}>{t('compass_calibrate')}</Text>
      )}

      {/* Compass */}
      <View style={styles.compassWrapper}>
        <View style={styles.compassContainer}>
          <Animated.View style={dialStyle}>
            <Svg width="300" height="300" viewBox="0 0 300 300">
              <Circle cx="150" cy="150" r="140" fill="none" stroke={T.hairlineStrong} strokeWidth="1" />
              <Circle cx="150" cy="150" r="118" fill="none" stroke={T.hairline} strokeWidth="1" />
              {Array.from({ length: 72 }).map((_, i) => {
                const a = (i * 5) * Math.PI / 180;
                const r1 = i % 9 === 0 ? 128 : 134;
                const r2 = 140;
                const x1 = 150 + Math.cos(a - Math.PI/2) * r1;
                const y1 = 150 + Math.sin(a - Math.PI/2) * r1;
                const x2 = 150 + Math.cos(a - Math.PI/2) * r2;
                const y2 = 150 + Math.sin(a - Math.PI/2) * r2;
                return <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={T.ink} strokeWidth={i % 9 === 0 ? 1.5 : 0.6} opacity="0.4" />;
              })}
              {[['N', 0], ['E', 90], ['S', 180], ['W', 270]].map(([l, a]) => {
                const r = 100;
                const x = 150 + Math.cos((a - 90) * Math.PI / 180) * r;
                const y = 150 + Math.sin((a - 90) * Math.PI / 180) * r;
                return <SvgText key={l} x={x} y={y + 5} textAnchor="middle" fill={l === 'N' ? T.accent : T.muted} fontSize="13" fontWeight="600">{l}</SvgText>;
              })}

              {target.bearing !== null && <G transform={`rotate(${heading} 150 150)`}>
                <Line x1="150" y1="150" x2="150" y2="18" stroke={T.accent} strokeWidth="1" strokeDasharray="2 3" opacity="0.5" />
                <G transform="translate(150, 20)">
                  <Path d="M0 -12 L10 0 L0 12 L-10 0 Z" fill={T.accent} />
                  <Circle cx="0" cy="0" r="3" fill={T.page} />
                </G>
              </G>}
            </Svg>
          </Animated.View>

          {/* Glow while aligned */}
          {aligned && (
            <Pulse to={1.25} duration={900} style={[styles.kaabaHalo, { backgroundColor: T.accent }]} />
          )}

          {/* Center Kaaba */}
          <Animated.View style={[
            styles.kaabaBox,
            { borderColor: T.hairlineStrong, shadowColor: T.accent },
            kaabaStyle,
          ]}>
            <Text style={[styles.kaabaAr, { color: aligned ? '#fff' : T.ink }]}>الكعبة</Text>
            <Text style={[styles.kaabaEn, { color: aligned ? 'rgba(255,255,255,0.7)' : T.muted }]}>{t('mecca_caps')}</Text>
          </Animated.View>

          {/* Top Needle */}
          <View style={[styles.needle, { borderTopColor: T.ink }]} />
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatCard T={T} label={t('bearing')} value={target.bearing !== null ? `${Math.round(heading)}°` : '-'} />
        <StatCard T={T} label={t('latitude')} value={target.coords ? target.coords.latitude.toFixed(2) : '-'} />
        <StatCard T={T} label={t('longitude')} value={target.coords ? target.coords.longitude.toFixed(2) : '-'} />
      </View>

      <View style={styles.statusBox}>
        <View style={[styles.statusCard, { backgroundColor: aligned ? T.accent : T.surface, borderColor: T.hairline }]}>
          <Ionicons name={aligned ? "checkmark-circle" : "compass-outline"} size={18} color={aligned ? "#fff" : T.ink} />
          <Text style={[styles.statusText, { color: aligned ? "#fff" : T.ink }]}>
             {target.bearing === null ? t(target.source === 'locating' ? 'qibla_acquiring' : 'qibla_no_direction')
               : compass === null ? t('qibla_no_compass', { d: Math.round(heading) })
               : aligned ? t('facing_kaaba_caps') : t(diff < 180 ? 'turn_right' : 'turn_left', { d: Math.round(Math.min(diff, 360 - diff)) })}
          </Text>
        </View>
        {(target.source === 'denied' || target.source === 'nofix') && (
          <Touchable onPress={target.retry} style={[styles.retryBtn, { borderColor: T.hairline }]} accessibilityRole="button">
            <Ionicons name="locate-outline" size={16} color={T.ink} />
            <Text style={[styles.retryText, { color: T.ink }]}>{t('try_again')}</Text>
          </Touchable>
        )}
      </View>
    </Page>
  );
}

function StatCard({ T, label, value }) {
  return (
    <View style={[styles.statCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
      <Text style={[styles.statLabel, { color: T.muted }]}>{label}</Text>
      <Text style={[styles.statVal, { color: T.ink }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 22,
    paddingTop: 56,
  },
  topTitle: {
    fontSize: 28,
    fontFamily: FONTS.serifItalic,
  },
  topArabic: {
    fontSize: 16,
    fontFamily: FONTS.arabic,
    marginTop: -4,
  },
  introText: {
    paddingHorizontal: 22,
    fontSize: 11,
    lineHeight: 18,
    marginTop: 4,
    opacity: 0.6,
  },
  compassWrapper: {
    alignItems: 'center',
    marginTop: 28,
  },
  compassContainer: {
    width: 300,
    height: 300,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kaabaHalo: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    opacity: 0.25,
  },
  kaabaBox: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kaabaAr: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: FONTS.arabic,
  },
  kaabaEn: {
    fontSize: 9,
    letterSpacing: 1.5,
    fontWeight: '600',
    marginTop: 2,
  },
  needle: {
    position: 'absolute',
    top: -4,
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 22,
    gap: 10,
    marginTop: 28,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 10,
    letterSpacing: 1.2,
    fontWeight: '600',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '500',
    fontFamily: FONTS.serifItalic,
    marginTop: 4,
  },
  statusBox: {
    paddingHorizontal: 22,
    marginTop: 20,
    marginBottom: 40,
  },
  statusCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  retryBtn: {
    marginTop: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
