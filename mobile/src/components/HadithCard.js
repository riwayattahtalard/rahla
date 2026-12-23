// One hadith: the Arabic text, the translation in the reader's language when
// the collection has one, and where it comes from. Texts come from the
// collections imported on the server (never written by us).
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FONTS } from '../fonts';

export const collectionName = (h, lang) =>
  (lang === 'ar' ? h.collection_name_ar : lang === 'fr' ? (h.collection_name_fr || h.collection_name_en) : h.collection_name_en) || '';

export default function HadithCard({ h, T, lang, showCollection }) {
  const source = [showCollection ? collectionName(h, lang) : null, `#${h.number}`, h.reference, h.grade].filter(Boolean).join(' · ');
  return (
    <View style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
      {!!h.chapter && <Text style={[styles.chapter, { color: T.accentDeep }]}>{h.chapter}</Text>}
      <Text style={[styles.ar, { color: T.ink }]}>{h.text_ar}</Text>
      {lang !== 'ar' && !!h.text && <Text style={[styles.tr, { color: T.ink }]}>{h.text}</Text>}
      <Text style={[styles.source, { color: T.muted }]}>{source}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: 18, gap: 10 },
  chapter: { fontSize: 12, fontWeight: '700' },
  ar: { fontFamily: FONTS.arabic, fontSize: 20, lineHeight: 36, textAlign: 'right', writingDirection: 'rtl' },
  tr: { fontSize: 15, lineHeight: 22 },
  source: { fontSize: 12 },
});
