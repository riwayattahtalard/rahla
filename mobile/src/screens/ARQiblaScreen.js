import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Touchable } from '../components/motion';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useHeading, useQiblaTarget } from '../prayer/useQibla';
import { turnTo, distanceToKaaba } from '../prayer/qibla';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../context/LanguageContext';


export default function ARQiblaScreen({ navigation }) {
  const { t } = useLanguage();
  const [permission, requestPermission] = useCameraPermissions();
  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  }, [permission, requestPermission]);

  // The real Qibla bearing for this place (it was a fixed 135° before) and
  // the OS compass heading (the raw magnetometer read 90° off).
  const { heading } = useHeading();
  const target = useQiblaTarget();
  const turn = target.bearing !== null && heading !== null ? turnTo(heading, target.bearing) : null;
  const isAligned = turn !== null && Math.abs(turn) < 8;

  if (!permission) return <View />;
  if (!permission.granted) return <Text style={{ color: '#fff', textAlign: 'center', marginTop: 100 }}>{t('no_camera')}</Text>;

  return (
    <View style={styles.container}>
      <CameraView style={styles.camera} facing="back">
        <View style={styles.overlay}>
          {/* Header */}
          <View style={styles.header}>
            <Touchable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={t('back')}>
                <Ionicons name="arrow-back" size={24} color="#fff" />
            </Touchable>
            <Text style={styles.headerTitle}>{t('ar_kaaba')}</Text>
          </View>

          {/* AR Target */}
          <View style={styles.targetContainer}>
            <Animated.View style={[
                styles.kaabaContainer,
                // The Kaaba drifts towards the side to turn to.
                { transform: [{ translateX: Math.max(-160, Math.min(160, (turn ?? 0) * 5)) }], opacity: turn === null ? 0.3 : 1 }
            ]}>
                <View style={[styles.kaabaModel, { borderColor: isAligned ? '#FFD700' : 'rgba(255,255,255,0.3)' }]}>
                    <View style={styles.kaabaTop} />
                    <View style={styles.kaabaGoldLine} />
                    <Ionicons name="location" size={40} color={isAligned ? '#FFD700' : '#fff'} style={{ marginTop: 20 }} />
                </View>
                <Text style={styles.distanceText}>{t('holy_kaaba')}</Text>
                <Text style={styles.cityText}>
                  {t('makkah')}{target.coords ? ` · ${Math.round(distanceToKaaba(target.coords.latitude, target.coords.longitude)).toLocaleString()} km` : ''}
                </Text>
            </Animated.View>
          </View>

          {/* Alignment Indicator */}
          <View style={[styles.indicator, { backgroundColor: isAligned ? '#4CAF50' : '#F44336' }]}>
            <Text style={styles.indicatorText}>
                {turn === null ? t(target.source === 'locating' ? 'qibla_acquiring' : target.bearing === null ? 'qibla_no_direction' : 'qibla_no_compass', { d: Math.round(target.bearing ?? 0) }) : isAligned ? t('aligned_caps') : t(turn > 0 ? 'turn_right' : 'turn_left', { d: Math.round(Math.abs(turn)) })}
            </Text>
          </View>
        </View>
      </CameraView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  camera: { flex: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.2)', padding: 20, justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', marginTop: 40 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold', marginLeft: 15 },
  targetContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  kaabaContainer: { alignItems: 'center' },
  kaabaModel: {
    width: 120,
    height: 120,
    backgroundColor: '#1a1a1a',
    borderWidth: 4,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  kaabaTop: { width: '100%', height: 20, backgroundColor: '#000', position: 'absolute', top: 0 },
  kaabaGoldLine: { width: '100%', height: 5, backgroundColor: '#FFD700', position: 'absolute', top: 25 },
  distanceText: { color: '#fff', fontSize: 24, fontWeight: 'bold', marginTop: 20 },
  cityText: { color: 'rgba(255,255,255,0.7)', fontSize: 14 },
  indicator: { padding: 15, borderRadius: 20, alignItems: 'center', marginBottom: 30 },
  indicatorText: { color: '#fff', fontWeight: 'bold', fontSize: 12, letterSpacing: 1 }
});
