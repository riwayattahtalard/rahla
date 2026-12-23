// What each tajweed colour of the reader means, and where the data comes
// from (its CC BY licence asks for the credit).
import React from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Touchable } from './motion';
import { FONTS } from '../fonts';
import { TAJWEED_GROUPS } from '../quran/tajweed';

const SOURCE_URL = 'https://github.com/cpfair/quran-tajweed';

export default function TajweedLegend({ visible, onClose, T, t }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Touchable activeOpacity={1} style={styles.overlay} onPress={onClose}>
        <Touchable activeOpacity={1} onPress={() => {}} style={[styles.sheet, { backgroundColor: T.page, paddingBottom: 40 + insets.bottom }]}>
          <Text style={[styles.title, { color: T.ink }]}>{t('tajweed_legend')}</Text>
          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 12 }}>
            {TAJWEED_GROUPS.map((g) => (
              <View key={g.key} style={styles.row}>
                <View style={[styles.swatch, { backgroundColor: T.dark ? g.dark : g.light }]} />
                <Text style={[styles.label, { color: T.ink }]}>{t(`tajweed_${g.key}`)}</Text>
              </View>
            ))}
          </ScrollView>
          <Text style={[styles.note, { color: T.muted }]}>{t('tajweed_note')}</Text>
          <Touchable onPress={() => Linking.openURL(SOURCE_URL).catch(() => {})} accessibilityRole="link">
            <Text style={[styles.credit, { color: T.muted }]}>{t('tajweed_credit')}</Text>
          </Touchable>
        </Touchable>
      </Touchable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 40, gap: 14 },
  title: { fontSize: 20, fontFamily: FONTS.serifItalic },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  swatch: { width: 18, height: 18, borderRadius: 5 },
  label: { flex: 1, fontSize: 14, lineHeight: 19 },
  note: { fontSize: 12, lineHeight: 17 },
  credit: { fontSize: 11, lineHeight: 16, textDecorationLine: 'underline' },
});
