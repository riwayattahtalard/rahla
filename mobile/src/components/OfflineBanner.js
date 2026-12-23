// A small banner while our server can't be reached: the app goes on with
// what is on the phone (Settings → Offline).
import React, { useEffect, useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../context/LanguageContext';
import { isOffline, onOfflineChange } from '../offline/status';

export default function OfflineBanner({ T }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [offline, setOffline] = useState(isOffline());
  useEffect(() => onOfflineChange(setOffline), []);
  if (!offline) return null;
  return (
    <Animated.View entering={FadeInUp} exiting={FadeOutUp} pointerEvents="none"
      style={[styles.banner, { top: insets.top + 6, backgroundColor: T.ink }]}
      accessibilityLiveRegion="polite" accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={14} color={T.page} />
      <Text style={[styles.text, { color: T.page }]}>{t('offline_banner')}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute', alignSelf: 'center', zIndex: 50, flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, opacity: 0.92,
  },
  text: { fontSize: 12, fontWeight: '700' },
});
