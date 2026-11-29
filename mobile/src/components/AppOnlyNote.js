// Web build: in place of a feature only the phone app has (reminders, the
// adhan, the AR Qibla…), a short note saying where to find it.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../context/LanguageContext';

export default function AppOnlyNote({ T, title, icon = 'phone-portrait-outline', style }) {
  const { t } = useLanguage();
  return (
    <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline }, style]}>
      <Ionicons name={icon} size={20} color={T.accentDeep} />
      <View style={{ flex: 1 }}>
        {!!title && <Text style={[styles.title, { color: T.ink }]}>{title}</Text>}
        <Text style={[styles.body, { color: T.muted }]}>{t('web_app_only')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 16, borderWidth: 1 },
  title: { fontWeight: '700', fontSize: 14 },
  body: { fontSize: 12, lineHeight: 17, marginTop: 2 },
});
