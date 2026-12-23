// A small banner while our server can't be reached (the app goes on with
// what is on the phone, Settings → Offline), and while what was done
// offline is being sent.
import React, { useEffect, useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../context/LanguageContext';
import { isOffline, onOfflineChange } from '../offline/status';
import { pendingCount, onPendingChange } from '../api';

export default function OfflineBanner({ T }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [offline, setOffline] = useState(isOffline());
  const [pending, setPending] = useState(0);
  useEffect(() => onOfflineChange(setOffline), []);
  useEffect(() => {
    pendingCount().then(setPending).catch(() => {});
    return onPendingChange(setPending);
  }, []);
  if (!offline && !pending) return null;
  const label = offline ? (pending ? t('offline_pending', { n: pending }) : t('offline_banner')) : t('sync_pending', { n: pending });
  return (
    <Animated.View entering={FadeInUp} exiting={FadeOutUp} pointerEvents="none"
      style={[styles.banner, { top: insets.top + 6, backgroundColor: T.ink }]}
      accessibilityLiveRegion="polite" accessibilityRole="alert">
      <Ionicons name={offline ? 'cloud-offline-outline' : 'cloud-upload-outline'} size={14} color={T.page} />
      <Text style={[styles.text, { color: T.page }]}>{label}</Text>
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
