import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions, Animated } from 'react-native';
import { Touchable } from '../components/motion';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Magnetometer } from 'expo-sensors';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../context/LanguageContext';

const { width, height } = Dimensions.get('window');

export default function ARQiblaScreen({ navigation, T }) {
  const { t } = useLanguage();
  const [permission, requestPermission] = useCameraPermissions();
  const [magnetometer, setMagnetometer] = useState(0);

  useEffect(() => {
    if (!permission) {
      requestPermission();
    }

    Magnetometer.setUpdateInterval(100);
    const subscription = Magnetometer.addListener(data => {
      let angle = Math.atan2(data.y, data.x) * (180 / Math.PI);
      if (angle < 0) angle += 360;
      setMagnetometer(Math.round(angle));
    });

    return () => subscription.remove();
  }, [permission]);

  const qiblaAngle = 135; // Simplified for demo, should be calculated from GPS
  const diff = Math.abs(magnetometer - qiblaAngle);
  const isAligned = diff < 10 || diff > 350;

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
                { transform: [{ translateX: (magnetometer - qiblaAngle) * 5 }] }
            ]}>
                <View style={[styles.kaabaModel, { borderColor: isAligned ? '#FFD700' : 'rgba(255,255,255,0.3)' }]}>
                    <View style={styles.kaabaTop} />
                    <View style={styles.kaabaGoldLine} />
                    <Ionicons name="location" size={40} color={isAligned ? '#FFD700' : '#fff'} style={{ marginTop: 20 }} />
                </View>
                <Text style={styles.distanceText}>{t('holy_kaaba')}</Text>
                <Text style={styles.cityText}>{t('makkah')}</Text>
            </Animated.View>
          </View>

          {/* Alignment Indicator */}
          <View style={[styles.indicator, { backgroundColor: isAligned ? '#4CAF50' : '#F44336' }]}>
            <Text style={styles.indicatorText}>
                {isAligned ? t('aligned_caps') : t('rotate_caps')}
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
