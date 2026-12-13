// On phones that stop closed apps (Xiaomi…): shortcuts to the settings that
// let reminders and widgets work. Shown until the user closes it.
import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { getBackgroundInfo, openAutostartSettings, openBatterySettings } from '../../modules/background-work';
import { backgroundHelp } from '../utils/backgroundWork';

const DISMISSED_KEY = 'backgroundWorkDismissed';

export default function BackgroundWorkCard({ T, t }) {
  const [help, setHelp] = useState(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const refresh = () => setHelp(backgroundHelp(getBackgroundInfo()));
    refresh();
    SecureStore.getItemAsync(DISMISSED_KEY).then((v) => setDismissed(v === '1')).catch(() => setDismissed(false));
    // Back from the settings: the battery button goes once it's done.
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    return () => sub.remove();
  }, []);

  if (!help || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    SecureStore.setItemAsync(DISMISSED_KEY, '1').catch(() => {});
  };
  const button = (label, onPress) => (
    <TouchableOpacity onPress={onPress} style={[styles.btn, { backgroundColor: T.accent }]} accessibilityRole="button">
      <Text style={styles.btnText}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.accent + '55' }]}>
      <View style={styles.row}>
        <Ionicons name="battery-charging-outline" size={18} color={T.accentDeep} />
        <Text style={[styles.title, { color: T.ink }]}>{t('bg_work_title')}</Text>
        <TouchableOpacity onPress={dismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('adhan_dismiss')}>
          <Ionicons name="close" size={18} color={T.muted} />
        </TouchableOpacity>
      </View>
      <Text style={[styles.body, { color: T.muted }]}>{t('bg_work_body')}</Text>
      <View style={styles.row}>
        {help.autostart && button(t('bg_work_autostart'), openAutostartSettings)}
        {help.battery && button(t('bg_work_battery'), openBatterySettings)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginHorizontal: 22, marginBottom: 10, padding: 12, borderRadius: 14, borderWidth: 1, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontWeight: '700', fontSize: 13 },
  body: { fontSize: 12, lineHeight: 17 },
  btn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 12 },
});
