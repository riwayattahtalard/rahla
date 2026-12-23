// Home: the hadith of the day, once a collection is published (nothing otherwise).
import React, { useEffect, useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import { Touchable } from './motion';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';
import HadithCard from './HadithCard';

export default function HadithOfDayCard({ T, navigation, style }) {
  const { t, lang } = useLanguage();
  const [h, setH] = useState(null);
  useEffect(() => {
    let alive = true;
    api.getHadithToday(lang).then((x) => { if (alive) setH(x); });
    return () => { alive = false; };
  }, [lang]);
  if (!h) return null;
  return (
    <Touchable onPress={() => navigation.navigate('Hadiths')} style={style} accessibilityRole="button" accessibilityLabel={t('hadith_of_day')}>
      <Text style={[styles.label, { color: T.muted }]}>{t('hadith_of_day')}</Text>
      <HadithCard h={h} T={T} lang={lang} showCollection />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 8 },
});
