import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Touchable, Reveal, ProgressBar } from './motion';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../api';

/**
 * The circle's shared khatm: the 30 juz split between members. Tap a free
 * juz to take it, tap yours to mark it read (or give it back). Any member
 * starts one; whoever started it, or the owner, deletes it.
 */
export default function CircleKhatm({ circleId, me, isOwner, T, navigation, index = 1 }) {
  const { t } = useLanguage();
  const [khatms, setKhatms] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setKhatms(await api.getCircleKhatms(circleId));
  }, [circleId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!khatms) return null;
  const replace = (k) => setKhatms((list) => list.map((x) => (x.id === k.id ? k : x)));
  const fail = (res) => Alert.alert(t('error'), res?.error || t('check_connection'));

  const start = async () => {
    setBusy(true);
    const res = await api.createCircleKhatm(circleId, '');
    setBusy(false);
    if (res?.error) fail(res); else load();
  };

  const onJuz = (k, part) => {
    if (k.completed_at) return;
    const mine = part.user_id && part.user_id === me;
    if (!part.user_id) {
      Haptics.selectionAsync().catch(() => {});
      api.claimJuz(circleId, k.id, part.juz).then((res) => (res?.error ? fail(res) : replace(res)));
      return;
    }
    if (!mine) {
      Alert.alert(t('juz_n', { n: part.juz }), t('ck_taken_by', { name: part.user_name || '…' }));
      return;
    }
    Alert.alert(t('juz_n', { n: part.juz }), part.done_at ? t('ck_read') : t('ck_yours'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('ck_give_back'), style: 'destructive', onPress: () => api.claimJuz(circleId, k.id, part.juz, false).then((res) => (res?.error ? fail(res) : replace(res))) },
      part.done_at
        ? { text: t('ck_not_read'), onPress: () => api.markJuzRead(circleId, k.id, part.juz, false).then((res) => (res?.error ? fail(res) : replace(res))) }
        : { text: t('ck_mark_read'), onPress: () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); api.markJuzRead(circleId, k.id, part.juz, true).then((res) => (res?.error ? fail(res) : replace(res))); } },
    ]);
  };

  const remove = (k) => Alert.alert(t('ck_delete_q'), '', [
    { text: t('cancel'), style: 'cancel' },
    { text: t('remove'), style: 'destructive', onPress: async () => { const res = await api.deleteCircleKhatm(circleId, k.id); if (res?.error) fail(res); else load(); } },
  ]);

  const active = khatms.filter((k) => !k.completed_at).length;

  return (
    <Reveal index={index} style={styles.section}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: T.ink }]}>{t('ck_title_caps')}</Text>
        {active < 3 && (
          <Touchable haptic disabled={busy} onPress={start} style={[styles.addBtn, { backgroundColor: T.accent }]} accessibilityRole="button">
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={styles.addText}>{t('ck_start')}</Text>
          </Touchable>
        )}
      </View>
      {!khatms.length && <Text style={[styles.empty, { color: T.muted }]}>{t('ck_empty')}</Text>}
      {khatms.map((k) => {
        const read = k.parts.filter((p) => p.done_at).length;
        const taken = k.parts.filter((p) => p.user_id).length;
        const mineOpen = k.parts.filter((p) => p.user_id === me && !p.done_at);
        const canDelete = isOwner || k.created_by === me;
        return (
          <View key={k.id} style={[styles.card, { backgroundColor: k.completed_at ? T.accent : T.surface, borderColor: T.hairline }]}>
            <View style={styles.cardTop}>
              <Ionicons name={k.completed_at ? 'sparkles' : 'book-outline'} size={18} color={k.completed_at ? '#fff' : T.accentDeep} />
              <Text style={[styles.cardTitle, { color: k.completed_at ? '#fff' : T.ink }]}>
                {k.completed_at ? t('ck_done') : t('ck_progress', { read, taken })}
              </Text>
              {canDelete && (
                <Touchable onPress={() => remove(k)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('delete_a11y')}>
                  <Ionicons name="trash-outline" size={16} color={k.completed_at ? '#fff' : T.muted} />
                </Touchable>
              )}
            </View>
            {!k.completed_at && <ProgressBar progress={read / 30} color={T.accent} track={T.hairline} style={{ marginTop: 10 }} />}
            {!k.completed_at && (
              <View style={styles.grid}>
                {k.parts.map((p) => {
                  const mine = p.user_id && p.user_id === me;
                  const bg = p.done_at ? T.accent : mine ? T.accent + '33' : p.user_id ? T.hairline : 'transparent';
                  return (
                    <Touchable key={p.juz} onPress={() => onJuz(k, p)} scaleTo={0.85}
                      style={[styles.juz, { backgroundColor: bg, borderColor: mine ? T.accent : T.hairlineStrong }]}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('juz_n', { n: p.juz })}: ${p.done_at ? t('ck_read') : p.user_id ? (mine ? t('ck_yours') : t('ck_taken_by', { name: p.user_name })) : t('ck_free')}`}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: p.done_at ? '#fff' : T.ink }}>{p.juz}</Text>
                    </Touchable>
                  );
                })}
              </View>
            )}
            {mineOpen.length > 0 && (
              <Touchable onPress={() => navigation.navigate('Tabs', { screen: 'Quran' })} style={styles.readLink} accessibilityRole="button">
                <Text style={{ color: T.accentDeep, fontWeight: '700', fontSize: 13 }}>{t('ck_your_juz', { list: mineOpen.map((p) => p.juz).join(', ') })}</Text>
              </Touchable>
            )}
            {!k.completed_at && <Text style={[styles.legend, { color: T.muted }]}>{t('ck_legend')}</Text>}
          </View>
        );
      })}
    </Reveal>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: 20, marginTop: 24 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  addText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  empty: { fontSize: 13, lineHeight: 19 },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  juz: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  readLink: { paddingTop: 10 },
  legend: { fontSize: 11, marginTop: 10, lineHeight: 15 },
});
