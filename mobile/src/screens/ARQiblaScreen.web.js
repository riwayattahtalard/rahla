// Web twin of ARQiblaScreen.js: the AR view needs a phone's camera and compass.
// The browser gets a note and the way to the Qibla screen (direction in
// degrees from north). Keeps expo-camera out of the web bundle.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../theme';
import { Touchable } from '../components/motion';
import AppOnlyNote from '../components/AppOnlyNote';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';

export default function ARQiblaScreen({ T, navigation }) {
  const { t } = useLanguage();
  return (
    <Page T={T} pad={false} scroll={false}>
      <View style={styles.topBar}>
        <Touchable onPress={() => navigation.goBack()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        <Text style={[styles.topTitle, { color: T.ink }]}>{t('ar_qibla')}</Text>
      </View>
      <View style={styles.body}>
        <AppOnlyNote T={T} icon="camera-outline" />
        <Touchable onPress={() => navigation.replace('Qibla')} style={[styles.btn, { backgroundColor: T.accent }]} accessibilityRole="button">
          <Ionicons name="compass-outline" size={18} color="#fff" />
          <Text style={styles.btnText}>{t('qibla_compass')}</Text>
        </Touchable>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 22, paddingTop: 56, flexDirection: 'row', alignItems: 'center', gap: 14 },
  topTitle: { fontSize: 28, fontFamily: FONTS.serifItalic },
  body: { padding: 22, gap: 16 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
