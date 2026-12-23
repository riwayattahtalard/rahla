import React from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, ActivityIndicator } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Touchable } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { Ornament } from './IslamicDesign';
import { useLanguage } from '../context/LanguageContext';
import { fmt } from '../learn/format';
import { FONTS } from '../fonts';

// Established commentary for one ayah (Tafsir al-Muyassar in Arabic, Ibn
// Kathir abridged otherwise), fetched from Quran.com by the backend.
export default function TafsirModal({ visible, onClose, insight, loading, T, ayahNum }) {
  const { t, lang } = useLanguage();
  const arabic = insight?.lang === 'ar';
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* Re-created when the text arrives: the card then takes the text's height (80 % at most). */}
        <Animated.View key={loading ? 'loading' : 'text'} entering={SlideInDown.springify().damping(20).mass(0.9)} style={[styles.content, { backgroundColor: T.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: T.ink }]}>{t('tafsir_title')}</Text>
            <Touchable onPress={onClose} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel={t('close')}>
              <Ionicons name="close" size={24} color={T.muted} />
            </Touchable>
          </View>

          <ScrollView style={styles.scroll}>
            <View style={[styles.metaRow, { borderBottomColor: T.hairline }]}>
              <Text style={[styles.meta, { color: T.accent }, lang === 'ar' && { letterSpacing: 0, fontSize: 13 }]}>{t('ayah')} {ayahNum}</Text>
            </View>

            {loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={T.accent} />
                <Text style={[styles.loadingText, { color: T.muted }]}>{t('tafsir_loading')}</Text>
              </View>
            ) : insight?.error || !insight?.insight ? (
              <Text style={[styles.loadingText, { color: T.muted }]}>{t('tafsir_unavailable')}</Text>
            ) : (
              <View>
                {lang === 'fr' && !arabic && (
                  <Text style={[styles.note, { color: T.muted }]}>{t('tafsir_fr_note')}</Text>
                )}
                <Text
                  style={[
                    styles.insight,
                    { color: T.ink },
                    arabic && { textAlign: 'right', writingDirection: 'rtl', fontSize: 20, lineHeight: 36, fontStyle: 'normal', fontFamily: FONTS.arabic },
                  ]}
                >
                  {insight.insight}
                </Text>
                <Ornament color={T.accent} width={60} style={{ alignSelf: 'center', marginTop: 30, opacity: 0.5 }} />
                <Text style={[styles.disclaimer, { color: T.muted }]}>
                  {fmt(t('tafsir_source'), { s: insight.source || 'Quran.com' })}
                </Text>
              </View>
            )}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  // overflow + a shrinking scroll: a long commentary scrolls inside the card.
  content: { width: '100%', maxHeight: '80%', borderRadius: 30, padding: 24, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 20, fontWeight: '800' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)', paddingBottom: 10 },
  meta: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  insight: { fontSize: 16, lineHeight: 26 },
  note: { fontSize: 12, fontStyle: 'italic', paddingHorizontal: 3, marginBottom: 12 },
  loadingBox: { padding: 40, alignItems: 'center' },
  loadingText: { marginTop: 16, fontSize: 14, textAlign: 'center' },
  disclaimer: { marginTop: 30, fontSize: 11, textAlign: 'center', fontStyle: 'italic', paddingHorizontal: 3 }
});
