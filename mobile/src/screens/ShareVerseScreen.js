import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert, Dimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../theme';
import { IslamicPattern, Ornament } from '../components/IslamicDesign';
import { Touchable } from '../components/motion';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';

// Card styles: gradient, text colour, accent.
const STYLES = [
  { id: 'night', colors: ['#0A120F', '#16302A'], ink: '#F4EFE6', accent: '#E6C17A' },
  { id: 'sand', colors: ['#FBF6EC', '#E8DFCE'], ink: '#2C2620', accent: '#8B6536' },
  { id: 'rose', colors: ['#FAF2EC', '#E9CFC4'], ink: '#3B2A26', accent: '#A8776A' },
  { id: 'sea', colors: ['#1B3A4B', '#3E6B7E'], ink: '#F2F7F9', accent: '#BFE3EC' },
];
const FORMATS = { square: 1, story: 16 / 9 };

// Greeting cards (not Quran text: set in the Arabic text font, without reference).
const GREETINGS = {
  ramadan: { ar: 'رَمَضَانُ مُبَارَك', key: 'greet_ramadan' },
  ramadan_soon: { ar: 'رَمَضَانُ مُبَارَك', key: 'greet_ramadan_soon' },
  eid: { ar: 'عِيدٌ مُبَارَك\nتَقَبَّلَ اللَّهُ مِنَّا وَمِنْكُمْ', key: 'greet_eid' },
};

/**
 * Renders a verse as a shareable image card. Params: { ayah } (text_ar,
 * translation, surah names…), or { greeting: 'ramadan' | 'ramadan_soon' | 'eid' }.
 */
export default function ShareVerseScreen({ T, navigation, route }) {
  const { t } = useLanguage();
  const greeting = GREETINGS[route.params?.greeting];
  const ayah = greeting ? { text_ar: greeting.ar, translation: t(greeting.key) } : route.params.ayah;
  const [styleIdx, setStyleIdx] = useState(0);
  const [format, setFormat] = useState('square');
  const [withTranslation, setWithTranslation] = useState(true);
  const [busy, setBusy] = useState(false);
  const cardRef = useRef(null);

  const s = STYLES[styleIdx];
  const width = Dimensions.get('window').width - 44;
  const height = width * FORMATS[format];
  const ref = greeting ? '' : `${ayah.surah_name_en || ''} ${ayah.surah_number}:${ayah.number_in_surah}`.trim();
  const translation = ayah.translation || ayah.text_en;
  // Long verses get a smaller size so they still fit the card.
  const len = (ayah.text_ar || '').length;
  const arabicSize = len > 400 ? 17 : len > 220 ? 20 : len > 120 ? 24 : 28;

  const share = async () => {
    setBusy(true);
    try {
      // 1080px wide whatever the phone: crisp on social networks.
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, width: 1080, height: Math.round(1080 * FORMATS[format]) });
      if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: ref || 'Rahla' });
    } catch (e) {
      Alert.alert(t('error'), t('share_failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('close')}>
            <Ionicons name="close" size={20} color={T.ink} />
          </Touchable>
          <Text style={[styles.title, { color: T.ink }]}>{t('share_image')}</Text>
          <View style={{ width: 38 }} />
        </View>

        {/* The card that becomes the image */}
        <Animated.View entering={FadeIn} key={`${styleIdx}-${format}`}>
          <View ref={cardRef} collapsable={false} style={{ width, height, borderRadius: 24, overflow: 'hidden' }}>
            <LinearGradient colors={s.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
              <IslamicPattern color={s.accent} opacity={0.08} size={46} />
              <View style={styles.cardInner}>
                <Ornament color={s.accent} width={90} style={{ alignSelf: 'center', opacity: 0.8 }} />
                <Text style={[styles.arabic, greeting && { fontFamily: FONTS.arabic }, { color: s.ink, fontSize: greeting ? 40 : arabicSize, lineHeight: (greeting ? 40 : arabicSize) * 1.9 }]}>{ayah.text_ar}</Text>
                {withTranslation && !!translation && (
                  <Text style={[styles.translation, { color: s.ink }]} numberOfLines={format === 'story' ? 10 : 6}>{translation}</Text>
                )}
                {!!ref && <Text style={[styles.ref, { color: s.accent }]}>— {ref}</Text>}
              </View>
              <Text style={[styles.brand, { color: s.ink }]}>Rahla · رحلة</Text>
            </LinearGradient>
          </View>
        </Animated.View>

        {/* Options */}
        <Text style={[styles.label, { color: T.muted }]}>{t('card_style')}</Text>
        <View style={styles.row}>
          {STYLES.map((st, i) => (
            <Touchable key={st.id} haptic onPress={() => setStyleIdx(i)} scaleTo={0.9}>
              <LinearGradient colors={st.colors} style={[styles.swatch, i === styleIdx && { borderColor: T.accent, borderWidth: 3 }]} />
            </Touchable>
          ))}
        </View>

        <Text style={[styles.label, { color: T.muted }]}>{t('card_format')}</Text>
        <View style={styles.row}>
          {[['square', t('format_square')], ['story', t('format_story')]].map(([k, label]) => (
            <Touchable key={k} haptic onPress={() => setFormat(k)} style={[styles.pill, { borderColor: format === k ? T.accent : T.hairlineStrong, backgroundColor: format === k ? T.accent : 'transparent' }]}>
              <Text style={{ color: format === k ? '#fff' : T.ink, fontWeight: '700' }}>{label}</Text>
            </Touchable>
          ))}
          <Touchable haptic onPress={() => setWithTranslation(v => !v)} style={[styles.pill, { borderColor: withTranslation ? T.accent : T.hairlineStrong }]}>
            <Ionicons name={withTranslation ? 'checkbox' : 'square-outline'} size={16} color={withTranslation ? T.accent : T.muted} />
            <Text style={{ color: T.ink, fontWeight: '700' }}>{t('with_translation')}</Text>
          </Touchable>
        </View>

        <Touchable haptic disabled={busy} onPress={share} style={[styles.shareBtn, { backgroundColor: T.accent }]}>
          {busy ? <ActivityIndicator color="#fff" /> : (
            <>
              <Ionicons name="share-social" size={18} color="#fff" />
              <Text style={styles.shareText}>{t('share_caps')}</Text>
            </>
          )}
        </Touchable>
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { padding: 22, paddingBottom: 50 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontFamily: FONTS.serifItalic },
  card: { flex: 1, padding: 26, justifyContent: 'space-between' },
  cardInner: { flex: 1, justifyContent: 'center', gap: 16 },
  arabic: { fontFamily: FONTS.quran, textAlign: 'center', writingDirection: 'rtl' },
  translation: { fontSize: 15, lineHeight: 22, textAlign: 'center', fontFamily: FONTS.serifItalic, opacity: 0.9 },
  ref: { fontSize: 13, fontWeight: '700', textAlign: 'center', letterSpacing: 0.5 },
  brand: { fontSize: 11, textAlign: 'center', opacity: 0.55, letterSpacing: 1.2 },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 22, marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 48, height: 48, borderRadius: 14 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  shareBtn: { height: 56, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 28 },
  shareText: { color: '#fff', fontWeight: '800', fontSize: 15, letterSpacing: 1 },
});
