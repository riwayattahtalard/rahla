import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, ActivityIndicator } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Touchable } from './motion';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { api } from '../api';
import { normalizeWord, similarity } from '../learn/alignment';

// Words of an ayah, fetched once per ayah per session.
const cache = new Map();

// Positions match our text for 99.8% of ayahs; in the few where the two
// sources split a word differently, the neighbour that reads most like the
// tapped word wins.
function pickWord(words, target) {
  const near = words.filter(w => Math.abs(w.position - target.position) <= 1);
  if (!target.text || !near.length) return words.find(w => w.position === target.position) || null;
  const tapped = normalizeWord(target.text);
  let best = null, bestScore = -1;
  for (const w of near) {
    const score = similarity(tapped, normalizeWord(w.text)) + (w.position === target.position ? 0.01 : 0);
    if (score > bestScore) { best = w; bestScore = score; }
  }
  return best;
}

/**
 * Meaning of one tapped word. `target` = { surah, ayah, position (1-based,
 * counting real words only), onPlay?: () => void } or null.
 */
export default function WordSheet({ target, T, onClose }) {
  const { t, lang } = useLanguage();
  const [word, setWord] = useState(undefined);

  useEffect(() => {
    if (!target) return;
    setWord(undefined);
    const key = `${target.surah}:${target.ayah}`;
    const from = cache.has(key) ? Promise.resolve(cache.get(key)) : api.getWords(target.surah, target.ayah).then(w => { if (w.length) cache.set(key, w); return w; });
    let alive = true; // a word tapped meanwhile wins
    from.then(ws => alive && setWord(pickWord(ws, target))).catch(() => alive && setWord(null));
    return () => { alive = false; };
  }, [target]);

  if (!target) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Touchable activeOpacity={1} style={styles.overlay} onPress={onClose}>
        <Animated.View entering={SlideInDown.springify().damping(20)} style={[styles.sheet, { backgroundColor: T.page }]}>
          {word === undefined ? <ActivityIndicator color={T.accent} /> : word === null ? (
            <Text style={{ color: T.muted, textAlign: 'center' }}>{t('word_unavailable')}</Text>
          ) : (
            <>
              <Text style={[styles.arabic, { color: T.ink }]}>{word.text}</Text>
              <Text style={[styles.translit, { color: T.accentDeep }]}>{word.transliteration}</Text>
              <Text style={[styles.meaning, { color: T.ink }]}>{word.translation}</Text>
              {lang !== 'en' && <Text style={[styles.note, { color: T.muted }]}>{t('meaning_in_english')}</Text>}
              <View style={styles.row}>
                {target.onPlay && (
                  <Touchable haptic onPress={target.onPlay} style={[styles.play, { backgroundColor: T.accent }]}>
                    <Ionicons name="volume-high" size={18} color="#fff" />
                    <Text style={styles.playText}>{t('learn_play_reference')}</Text>
                  </Touchable>
                )}
              </View>
              <Text style={[styles.source, { color: T.subtle }]}>{t('wbw_source')}</Text>
            </>
          )}
        </Animated.View>
      </Touchable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 24, paddingBottom: 40, alignItems: 'center' },
  arabic: { fontSize: 44, lineHeight: 80, fontFamily: FONTS.quran },
  translit: { fontSize: 16, fontStyle: 'italic', paddingHorizontal: 3, marginTop: 2 },
  meaning: { fontSize: 20, fontWeight: '700', marginTop: 10, textAlign: 'center' },
  note: { fontSize: 11, marginTop: 6 },
  row: { flexDirection: 'row', marginTop: 18 },
  play: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 10 },
  playText: { color: '#fff', fontWeight: '800' },
  source: { fontSize: 10, marginTop: 18 },
});
