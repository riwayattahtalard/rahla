import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { ADHAN_DUA } from '../content/adhanDua';

/** The invocation after the adhan, with what comes before and after it. */
export default function AdhanDua({ T, compact = false }) {
  const { t, lang } = useLanguage();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.title, { color: T.accentDeep }]}>{t('adhan_dua_title')}</Text>
      {!compact && <Text style={[styles.note, { color: T.muted }]}>{t('adhan_dua_before')}</Text>}
      <Text style={[styles.ar, { color: T.ink }]}>{ADHAN_DUA.ar}</Text>
      {lang !== 'ar' && <Text style={[styles.translit, { color: T.muted }]}>{ADHAN_DUA.translit}</Text>}
      {lang !== 'ar' && <Text style={[styles.meaning, { color: T.ink }]}>{lang === 'fr' ? ADHAN_DUA.fr : ADHAN_DUA.en}</Text>}
      <Text style={[styles.ref, { color: T.subtle }]}>{ADHAN_DUA.ref}</Text>
      {!compact && <Text style={[styles.note, { color: T.muted }]}>{t('adhan_dua_after')}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 14 },
  title: { fontSize: 12, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  ar: { fontSize: 21, fontFamily: FONTS.arabic, textAlign: 'right', lineHeight: 38, marginTop: 8 },
  translit: { fontSize: 12, fontStyle: 'italic', paddingHorizontal: 3, marginTop: 6, lineHeight: 17 },
  meaning: { fontSize: 14, marginTop: 6, lineHeight: 20 },
  ref: { fontSize: 11, marginTop: 6 },
  note: { fontSize: 12, lineHeight: 17, marginTop: 8 },
});
