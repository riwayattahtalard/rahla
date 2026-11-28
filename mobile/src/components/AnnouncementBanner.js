import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Touchable, Reveal } from './motion';
import { useLanguage } from '../context/LanguageContext';
import { getLatestAnnouncement, dismissLatestAnnouncement } from '../season/announcements';

/** The team's latest announcement on Home, until dismissed or ended (also seen without notifications). */
export default function AnnouncementBanner({ T, index = 1 }) {
  const { t } = useLanguage();
  const [a, setA] = useState(null);
  useFocusEffect(useCallback(() => {
    getLatestAnnouncement().then((x) => {
      const ended = x?.ends_at && new Date(x.ends_at) < new Date();
      setA(x && !x.dismissed && !ended ? x : null);
    });
  }, []));
  if (!a) return null;
  const dismiss = () => { dismissLatestAnnouncement(a); setA(null); };
  return (
    <Reveal index={index} style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: T.surface, borderColor: T.accent + '66' }]}>
        <Ionicons name="megaphone-outline" size={20} color={T.accentDeep} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: T.ink }]}>{a.title}</Text>
          {!!a.body && <Text style={[styles.body, { color: T.muted }]}>{a.body}</Text>}
        </View>
        <Touchable onPress={dismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('close')}>
          <Ionicons name="close" size={18} color={T.muted} />
        </Touchable>
      </View>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 22, marginTop: 12 },
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 18, borderWidth: 1, padding: 14 },
  title: { fontSize: 15, fontWeight: '700' },
  body: { fontSize: 13, marginTop: 3, lineHeight: 18 },
});
