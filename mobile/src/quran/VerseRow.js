// One verse of the reader (QuranReaderScreen): the Arabic text with a span per
// word, the translation, the reader's note and the verse's actions.
import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { Touchable, Skeleton, Reveal } from '../components/motion';
import { Ornament } from '../components/IslamicDesign';
import { FONTS } from '../fonts';
import { needsBasmala } from './reader';
import { wordsWithOffsets, tajweedPieces, tajweedColor } from './tajweed';

export const BASMALA = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';

// One verse. Memoised: while a recitation plays, only the recited verse (and
// the one whose actions open) re-render, not the whole list.
const VerseRow = React.memo(function VerseRow({
  v, index, T, t, isRTL, sizes, isActive, activeWord, isShown, isBookmarked, note, divider, tajweed,
  onSelect, onWord, onTafsir, onPractice, onBookmark, onPlayFrom, onRepeat, onNote, onCopy, onShare,
}) {
  const wordList = useMemo(() => wordsWithOffsets(v.text_ar), [v.text_ar]);
  const words = useMemo(() => wordList.map((w) => w.text), [wordList]);
  // Tajweed on: each word cut into coloured pieces (same text, same layout).
  const pieces = useMemo(
    () => (tajweed ? wordList.map((w) => tajweedPieces(w.text, w.start, tajweed)) : null),
    [wordList, tajweed],
  );
  return (
    <>
      {divider && (
        <View style={styles.surahDivider}>
          <Ornament color={T.accent} width={60} style={{ alignSelf: 'center', opacity: 0.5 }} />
          {!!divider.ar && <Text style={[styles.dividerAr, { color: T.ink }]}>{divider.ar}</Text>}
          <Text style={[styles.dividerEn, { color: T.muted }]}>{divider.en}</Text>
          {needsBasmala(v.surah_number) && (
            <Text style={[styles.basmalaText, { color: T.ink, marginTop: 14 }]}>{BASMALA}</Text>
          )}
        </View>
      )}
      <VerseCard active={isActive} T={T} index={index}>
        <View style={styles.verseRow}>
          <Touchable
            onPress={() => onSelect(index)}
            style={[styles.verseNumBox, isActive && { transform: [{ scale: 1.1 }] }]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('verse_actions_a11y', { n: v.number_in_surah })}
          >
            <Svg width="24" height="24" viewBox="0 0 24 24" style={styles.svgAbs}>
              <Path
                d="M12 2 L17 5 L22 12 L17 19 L12 22 L7 19 L2 12 L7 5 Z"
                fill={isActive || isShown ? T.accent + '50' : T.accent + '15'}
                stroke={isActive || isShown ? T.accentDeep : T.accent}
                strokeWidth={isActive || isShown ? "2" : "0.8"}
              />
            </Svg>
            <Text style={[styles.verseNum, { color: isActive ? T.accentDeep : T.muted }]}>{v.number_in_surah}</Text>
            {isBookmarked && (
              <Ionicons name="bookmark" size={11} color={T.accentDeep} style={styles.bookmarkMark} />
            )}
          </Touchable>
          {/* One text per verse, a span per word: Arabic shapes and wraps
              naturally, and the recited word only changes colour, so lines
              never reflow (and thousands of words stay cheap to render). */}
          <Text style={[styles.arabicVerse, { color: isActive ? T.accentDeep : T.ink, fontSize: sizes.arabic, lineHeight: sizes.arabic * 2 }]}>
            {words.map((word, wIdx) => (
              // word_timings use 1-based indexing for words
              <Text
                key={wIdx}
                suppressHighlighting
                onPress={() => onWord(v, words, wIdx)}
                style={activeWord === wIdx + 1 ? { color: T.accent, backgroundColor: T.accent + '26' } : null}
              >
                {pieces
                  ? pieces[wIdx].map((p, i) => (p.rule
                    ? <Text key={i} style={{ color: tajweedColor(p.rule, T.dark) }}>{p.text}</Text>
                    : p.text))
                  : word}
                {wIdx < words.length - 1 ? ' ' : ''}
              </Text>
            ))}
          </Text>
        </View>
        <Text
          onPress={() => onSelect(index)}
          suppressHighlighting
          style={[
            styles.englishVerse,
            {
              fontSize: sizes.translation,
              lineHeight: Math.round(sizes.translation * 1.5),
              color: isActive ? (T.dark ? '#fff' : '#000') : T.muted,
              opacity: isActive ? 1 : 0.7,
              fontWeight: isActive ? '500' : '400',
              textAlign: isRTL ? 'right' : 'left',
              paddingLeft: isRTL ? 0 : 40,
              paddingRight: isRTL ? 40 : 0,
              fontFamily: isRTL ? FONTS.arabic : FONTS.serifItalic,
            },
            isActive && T.dark && { textShadowColor: T.accent, textShadowRadius: 8 }
          ]}
        >
          {v.translation || v.text_en}
        </Text>

        {!!note && (
          <Touchable onPress={() => onNote(v)} style={[styles.noteBox, { backgroundColor: T.accent + '14', borderColor: T.accent + '40' }]} accessibilityRole="button" accessibilityLabel={t('edit_note')}>
            <Ionicons name="create-outline" size={14} color={T.accentDeep} style={{ marginTop: 2 }} />
            <Text style={[styles.noteText, { color: T.ink }]}>{note}</Text>
          </Touchable>
        )}

        {isShown && (
          <Animated.View entering={FadeInDown.duration(260)} style={styles.verseActions}>
            <ActionChip T={T} icon="sparkles" label={t('tafsir_caps')} onPress={() => onTafsir(v)} />
            <ActionChip T={T} icon={isBookmarked ? 'bookmark' : 'bookmark-outline'} label={isBookmarked ? t('bookmarked_caps') : t('bookmark_caps')} onPress={() => onBookmark(v)} />
            <ActionChip T={T} icon="play" label={t('play_from_here_caps')} onPress={() => onPlayFrom(v)} />
            <ActionChip T={T} icon="repeat" label={t('repeat_caps')} onPress={() => onRepeat(index)} />
            <ActionChip T={T} icon="mic" label={t('practice_caps')} onPress={() => onPractice(v)} />
            <ActionChip T={T} icon="create-outline" label={note ? t('edit_note_caps') : t('note_caps')} onPress={() => onNote(v)} />
            <ActionChip T={T} icon="copy-outline" label={t('copy_caps')} onPress={() => onCopy(v)} muted />
            <ActionChip T={T} icon="share-outline" label={t('share_caps')} onPress={() => onShare(v)} muted />
          </Animated.View>
        )}
      </VerseCard>
    </>
  );
});

function ActionChip({ T, icon, label, onPress, muted }) {
  return (
    <Touchable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.actionChip, { backgroundColor: muted ? 'rgba(0,0,0,0.05)' : T.accent + '20' }]}
    >
      <Ionicons name={icon} size={14} color={muted ? T.muted : T.accentDeep} />
      <Text style={[styles.actionChipText, { color: muted ? T.muted : T.accentDeep }]}>{label}</Text>
    </Touchable>
  );
}

export default VerseRow;

// Verse container: layout is identical active or not, only colors fade, so the
// list never jumps while recitation advances. First verses slide in on open.
function VerseCard({ active, T, index, children }) {
  const p = useSharedValue(active ? 1 : 0);
  React.useEffect(() => {
    p.value = withTiming(active ? 1 : 0, { duration: 350 });
  }, [active, p]);
  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], [T.accent + '00', T.accent + '14']),
    borderColor: interpolateColor(p.value, [0, 1], [T.accent + '00', T.accent + '30']),
  }));
  const card = <Animated.View style={[styles.verseItem, style]}>{children}</Animated.View>;
  return index < 8 ? <Reveal index={index} delay={60}>{card}</Reveal> : card;
}

export function VerseSkeleton({ T }) {
  const c = T.dark ? 'rgba(255,255,255,0.07)' : T.surfaceDeep;
  return (
    <View style={{ paddingHorizontal: 22, gap: 26, marginTop: 20 }}>
      {[0, 1, 2, 3].map(i => (
        <View key={i} style={{ alignItems: 'flex-end', gap: 10 }}>
          <Skeleton width="92%" height={22} color={c} />
          <Skeleton width="70%" height={22} color={c} />
          <Skeleton width="80%" height={12} color={c} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  noteBox: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    marginLeft: 40,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  noteText: { flex: 1, fontSize: 14, lineHeight: 20 },
  verseItem: {
    paddingVertical: 22,
    paddingHorizontal: 10,
    marginHorizontal: 12,
    marginVertical: 2,
    borderRadius: 16,
    borderWidth: 1,
  },
  verseRow: {
    flexDirection: 'row-reverse',
    direction: 'ltr', // word order is handled by row-reverse; keep it under RTL layout
    alignItems: 'flex-start',
    gap: 14,
  },
  verseNumBox: {
    width: 26,
    height: 26,
    marginTop: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgAbs: {
    position: 'absolute',
  },
  bookmarkMark: {
    position: 'absolute',
    top: -9,
    right: -6,
  },
  surahDivider: {
    alignItems: 'center',
    marginTop: 26,
    marginBottom: 6,
    paddingHorizontal: 20,
  },
  dividerAr: {
    fontSize: 28,
    fontFamily: FONTS.quran,
    marginTop: 8,
  },
  dividerEn: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  verseNum: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: FONTS.arabic,
  },
  arabicVerse: {
    flex: 1,
    fontSize: 26,
    lineHeight: 52,
    textAlign: 'right',
    writingDirection: 'rtl',
    fontFamily: FONTS.quran,
  },
  englishVerse: {
    marginTop: 12,
    fontSize: 16,
    lineHeight: 24,
    paddingLeft: 40,
    fontFamily: FONTS.serifItalic,
  },
  basmalaText: {
    fontSize: 28,
    fontFamily: FONTS.quran,
    textAlign: 'center',
  },
  verseActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
    paddingLeft: 40,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  actionChipText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
