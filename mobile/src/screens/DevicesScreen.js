// Devices signed in to the account, with a way to sign one out (a lost
// phone, a borrowed tablet). This one is marked and signs out from Settings.
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Touchable, Reveal } from '../components/motion';
import { Page } from '../theme';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { intlLocale } from '../utils/intl';

const ICONS = { Android: 'phone-portrait-outline', iOS: 'phone-portrait-outline', Web: 'desktop-outline' };
const iconFor = (name) => ICONS[(name || '').split(' · ').pop()] || 'hardware-chip-outline';

export default function DevicesScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(useCallback(() => {
    let alive = true;
    api.getSessions()
      .then((l) => { if (alive) { setList(Array.isArray(l) ? l : []); setFailed(false); } })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []));

  const when = (iso) => new Date(iso).toLocaleDateString(intlLocale(lang), { day: 'numeric', month: 'short', year: 'numeric' });

  const signOut = (s) => {
    Alert.alert(t('devices_sign_out_title'), t('devices_sign_out_body', { name: s.device_name || t('devices_unknown') }), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('devices_sign_out'),
        style: 'destructive',
        onPress: async () => {
          try {
            await api.revokeSession(s.id);
            setList((l) => l.filter((x) => x.id !== s.id));
          } catch (e) {
            Alert.alert(t('error'), e.message || t('request_failed'));
          }
        },
      },
    ]);
  };

  return (
    <Page T={T}>
      <View style={styles.body}>
        <View style={styles.header}>
          <Touchable onPress={() => navigation.goBack()} accessibilityLabel={t('back')} hitSlop={10}>
            <Ionicons name="arrow-back" size={22} color={T.ink} />
          </Touchable>
          <Text style={[styles.title, lang === 'ar' && { fontFamily: FONTS.arabic }, { color: T.ink }]}>{t('devices_title')}</Text>
        </View>
        <Text style={[styles.intro, { color: T.muted }]}>{t('devices_intro')}</Text>
        {failed ? (
          <Text style={[styles.empty, { color: T.muted }]}>{t('request_failed')}</Text>
        ) : list === null ? (
          <ActivityIndicator color={T.accent} style={{ marginTop: 40 }} />
        ) : list.map((s, i) => (
          <Reveal key={s.id} index={i} delay={40}>
            <View style={[styles.row, { borderBottomColor: T.hairline }]}>
              <Ionicons name={iconFor(s.device_name)} size={24} color={s.current ? T.accentDeep : T.muted} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: T.ink }]}>{s.device_name || t('devices_unknown')}</Text>
                <Text style={[styles.meta, { color: s.current ? T.accentDeep : T.muted }]}>
                  {s.current ? t('devices_this_one') : t('devices_last_used', { date: when(s.last_used_at) })}
                </Text>
              </View>
              {!s.current && (
                <Touchable onPress={() => signOut(s)} style={[styles.btn, { borderColor: T.hairlineStrong }]}
                  accessibilityRole="button" accessibilityLabel={`${t('devices_sign_out')} · ${s.device_name || t('devices_unknown')}`}>
                  <Text style={{ color: T.accentDeep, fontWeight: '700', fontSize: 12 }}>{t('devices_sign_out')}</Text>
                </Touchable>
              )}
            </View>
          </Reveal>
        ))}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 22, paddingTop: 30 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  title: { fontSize: 24, fontFamily: FONTS.serifItalic },
  intro: { fontSize: 13, lineHeight: 19, marginBottom: 12 },
  empty: { textAlign: 'center', marginTop: 40, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1 },
  name: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 12, marginTop: 2 },
  btn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
});
