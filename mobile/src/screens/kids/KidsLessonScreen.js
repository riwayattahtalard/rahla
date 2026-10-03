// One Qaida lesson for a child: discover the sounds, then play (listen & pick,
// pop the letter). Everything is heard, nothing needs reading. Mistakes are
// counted gently: the child keeps trying until right, and stars reflect them.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Animated, { ZoomIn, FadeIn, FadeOut } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Touchable, Feedback, Burst, ProgressBar, Pulse } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { useKidsMode } from '../../kids/KidsModeContext';
import { buildListenPick, buildPop, shuffle } from '../../kids/activities';
import { playItem, sayHint, stopVoice } from '../../kids/voice';
import { KID, STICKERS } from '../../kids/theme';
import { api } from '../../api';

const DISCOVER_MAX = 8;
const success = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
const oops = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});

// A lesson is a list of stages; each stage has one or more rounds.
function buildStages(lesson, pool) {
  return lesson.activities.map((type) => {
    if (type === 'listen_pick') return { type, rounds: buildListenPick(lesson, pool) };
    if (type === 'pop') return { type, rounds: buildPop(lesson, pool) };
    const seen = new Set();
    const items = lesson.items.filter((it) => (seen.has(it.text) ? false : seen.add(it.text)));
    return { type: 'discover', rounds: [{ items: shuffle(items).slice(0, DISCOVER_MAX) }] };
  }).filter((s) => s.rounds.length > 0);
}

function Glyph({ text, size = 56, color = KID.ink }) {
  return <Text style={[styles.glyph, { fontSize: size, lineHeight: size * 1.6, color }]}>{text}</Text>;
}

// ── Discover: tap every card to hear it ────────────────────────────────────
function DiscoverStage({ round, color, onDone }) {
  const { t } = useLanguage();
  const [heard, setHeard] = useState(new Set());
  const allHeard = heard.size >= round.items.length;
  return (
    <View style={styles.stage}>
      <View style={styles.grid}>
        {round.items.map((it) => (
          <Touchable key={it.text} haptic scaleTo={0.9} onPress={() => { playItem(it); setHeard((h) => new Set(h).add(it.text)); }}
            style={[styles.card, styles.cardSmall, { borderColor: heard.has(it.text) ? color : KID.line }]}>
            <Glyph text={it.text} size={44} />
            {heard.has(it.text) && <Ionicons name="volume-high" size={16} color={color} style={styles.cardBadge} />}
          </Touchable>
        ))}
      </View>
      {allHeard && (
        <Animated.View entering={ZoomIn}>
          <Pulse to={1.08}>
            <Touchable haptic onPress={() => onDone(0)} style={[styles.nextBtn, { backgroundColor: color }]} accessibilityRole="button" accessibilityLabel={t('next_a11y')}>
              <Ionicons name="arrow-forward" size={34} color="#fff" />
            </Touchable>
          </Pulse>
        </Animated.View>
      )}
    </View>
  );
}

// ── Listen & pick ──────────────────────────────────────────────────────────
function PickRound({ round, color, onDone, autoPlay }) {
  const { t } = useLanguage();
  const [wrong, setWrong] = useState(null);
  const [right, setRight] = useState(false);
  const mistakes = useRef(0);

  useEffect(() => {
    if (!autoPlay) return undefined;
    const id = setTimeout(() => playItem(round.target), 350);
    return () => clearTimeout(id);
  }, [round, autoPlay]);

  const choose = (opt) => {
    if (right) return;
    if (opt.text === round.target.text) {
      setRight(true);
      success();
      playItem(opt);
      setTimeout(() => onDone(mistakes.current), 900);
    } else {
      mistakes.current += 1;
      oops();
      setWrong(opt.text);
      setTimeout(() => { setWrong(null); playItem(round.target); }, 500);
    }
  };

  return (
    <View style={styles.stage}>
      <Touchable haptic onPress={() => playItem(round.target)} style={[styles.speaker, { backgroundColor: color }]} accessibilityRole="button" accessibilityLabel={t('sound')}>
        <Ionicons name="volume-high" size={44} color="#fff" />
      </Touchable>
      <View style={styles.row}>
        {round.options.map((opt) => {
          const isRight = right && opt.text === round.target.text;
          return (
            <Feedback key={opt.text} state={wrong === opt.text ? 'wrong' : isRight ? 'correct' : null}>
              <Touchable scaleTo={0.92} onPress={() => choose(opt)}
                style={[styles.card, { borderColor: isRight ? KID.green : wrong === opt.text ? KID.red : KID.line, backgroundColor: isRight ? '#E6F7EE' : KID.card }]}>
                <Glyph text={opt.text} />
              </Touchable>
            </Feedback>
          );
        })}
      </View>
      <Burst trigger={right ? round.target.text : null} color={KID.sun} radius={160} count={18} size={9} />
    </View>
  );
}

// ── Pop: tap every card of the target letter ────────────────────────────────
function PopRound({ round, color, onDone, autoPlay }) {
  const [popped, setPopped] = useState(new Set());
  const [wrong, setWrong] = useState(null);
  const mistakes = useRef(0);
  const targets = round.cards.filter((c) => c.isTarget).length;

  useEffect(() => {
    if (!autoPlay) return undefined;
    const id = setTimeout(() => playItem(round.target), 350);
    return () => clearTimeout(id);
  }, [round, autoPlay]);

  const tap = (card) => {
    if (popped.has(card.id)) return;
    if (card.isTarget) {
      const next = new Set(popped).add(card.id);
      setPopped(next);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      if (next.size === targets) {
        success();
        setTimeout(() => onDone(mistakes.current), 800);
      }
    } else {
      mistakes.current += 1;
      oops();
      setWrong(card.id);
      setTimeout(() => setWrong(null), 450);
    }
  };

  return (
    <View style={styles.stage}>
      <Touchable haptic onPress={() => playItem(round.target)} style={[styles.targetPill, { borderColor: color }]}>
        <Ionicons name="volume-high" size={26} color={color} />
        <Glyph text={round.target.text} size={40} color={color} />
      </Touchable>
      <View style={styles.popGrid}>
        {round.cards.map((card) => (
          <Feedback key={card.id} state={wrong === card.id ? 'wrong' : null}>
            {popped.has(card.id) ? (
              <Animated.View entering={ZoomIn} style={[styles.popCard, styles.popDone]}>
                <Text style={styles.popStar}>⭐</Text>
              </Animated.View>
            ) : (
              <Touchable scaleTo={0.9} onPress={() => tap(card)} style={[styles.popCard, { borderColor: wrong === card.id ? KID.red : KID.line }]}>
                <Glyph text={card.item.text} size={34} />
              </Touchable>
            )}
          </Feedback>
        ))}
      </View>
    </View>
  );
}

// ── End of lesson ──────────────────────────────────────────────────────────
function Finish({ result, error, color, onRetry, onAgain, onHome, t }) {
  // Burst ignores its first render: fire it once the stars have popped in.
  const [celebrate, setCelebrate] = useState(0);
  useEffect(() => {
    if (!result) return undefined;
    success();
    const id = setTimeout(() => setCelebrate((c) => c + 1), 800);
    return () => clearTimeout(id);
  }, [result]);

  if (!result && !error) return <ActivityIndicator color={color} size="large" style={{ flex: 1 }} />;
  if (error) {
    return (
      <View style={styles.finish}>
        <Text style={styles.finishEmoji}>📶</Text>
        <Text style={styles.finishText}>{t('kids_not_saved')}</Text>
        <Touchable haptic onPress={onRetry} style={[styles.bigBtn, { backgroundColor: color }]} accessibilityRole="button" accessibilityLabel={t('reset')}>
          <Ionicons name="refresh" size={30} color="#fff" />
        </Touchable>
      </View>
    );
  }
  const stars = result.progress.stars;
  return (
    <View style={styles.finish}>
      <View style={styles.stars}>
        {[1, 2, 3].map((n) => (
          <Animated.Text key={n} entering={ZoomIn.delay(250 * n).springify()} style={[styles.bigStar, n > stars && styles.starEmpty]}>⭐</Animated.Text>
        ))}
      </View>
      <Burst trigger={celebrate} color={KID.sun} radius={200} count={22} size={10} />
      {result.earned_sticker ? (
        <Animated.View entering={ZoomIn.delay(1000).springify()} style={styles.stickerBox}>
          <Text style={styles.stickerEmoji}>{STICKERS[result.earned_sticker] || '🌟'}</Text>
          <Text style={styles.finishText}>{t('kids_new_sticker')}</Text>
        </Animated.View>
      ) : (
        <Text style={styles.finishText}>{t(stars === 3 ? 'kids_perfect' : 'kids_well_done')}</Text>
      )}
      <View style={styles.row}>
        <Touchable haptic onPress={onAgain} style={[styles.bigBtn, { backgroundColor: KID.card, borderWidth: 3, borderColor: color }]} accessibilityRole="button" accessibilityLabel={t('reset')}>
          <Ionicons name="refresh" size={30} color={color} />
        </Touchable>
        <Touchable haptic onPress={onHome} style={[styles.bigBtn, { backgroundColor: color }]} accessibilityRole="button" accessibilityLabel={t('home')}>
          <Ionicons name="home" size={30} color="#fff" />
        </Touchable>
      </View>
    </View>
  );
}

const HINTS = { discover: 'kids_hint_discover', listen_pick: 'kids_hint_pick', pop: 'kids_hint_pop' };

export default function KidsLessonScreen({ navigation, route }) {
  const { lesson, pool, color } = route.params;
  const { t, lang } = useLanguage();
  const { activeKid } = useKidsMode();
  const [attempt, setAttempt] = useState(0);
  const stages = useMemo(() => buildStages(lesson, pool), [lesson, pool, attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  const [stageIdx, setStageIdx] = useState(0);
  const [roundIdx, setRoundIdx] = useState(0);
  const [hintDone, setHintDone] = useState(false);
  const mistakes = useRef(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);

  const totalRounds = stages.reduce((n, s) => n + s.rounds.length, 0);
  const doneRounds = stages.slice(0, stageIdx).reduce((n, s) => n + s.rounds.length, 0) + roundIdx;
  const finished = stageIdx >= stages.length;
  const stage = stages[stageIdx];

  // Each stage starts with its spoken instruction.
  useEffect(() => {
    if (finished) return;
    setHintDone(false);
    sayHint(t(HINTS[stage.type]), lang, () => setHintDone(true));
  }, [stageIdx, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { stopVoice(); }, []);

  const save = () => {
    setError(false);
    api.completeKidLesson(activeKid.id, lesson.key, mistakes.current)
      .then(setResult)
      .catch(() => setError(true));
  };

  useEffect(() => {
    if (finished && !result) save();
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  const roundDone = (m) => {
    mistakes.current += m;
    if (roundIdx + 1 < stage.rounds.length) setRoundIdx(roundIdx + 1);
    else { setRoundIdx(0); setStageIdx(stageIdx + 1); }
  };

  const again = () => {
    mistakes.current = 0;
    setResult(null);
    setError(false);
    setRoundIdx(0);
    setStageIdx(0);
    setAttempt((a) => a + 1);
  };

  const round = stage?.rounds[roundIdx];
  const key = `${attempt}-${stageIdx}-${roundIdx}`;

  return (
    <SafeAreaView style={styles.page}>
      {/* Dark icons: the kids space is light whatever the app theme. */}
      <StatusBar style="dark" />
      <View style={styles.top}>
        <Touchable onPress={() => navigation.goBack()} style={styles.close} accessibilityRole="button" accessibilityLabel={t('close')}>
          <Ionicons name="close" size={28} color={KID.muted} />
        </Touchable>
        <ProgressBar progress={finished ? 1 : doneRounds / Math.max(totalRounds, 1)} color={color} track={KID.line} height={14} style={{ flex: 1, borderRadius: 7 }} />
      </View>

      {finished ? (
        <Finish result={result} error={error} color={color} t={t} onRetry={save} onAgain={again} onHome={() => navigation.goBack()} />
      ) : (
        <Animated.View key={key} entering={FadeIn.duration(250)} exiting={FadeOut.duration(150)} style={{ flex: 1 }}>
          {stage.type === 'discover' && <DiscoverStage round={round} color={color} onDone={roundDone} />}
          {stage.type === 'listen_pick' && <PickRound round={round} color={color} onDone={roundDone} autoPlay={hintDone} />}
          {stage.type === 'pop' && <PopRound round={round} color={color} onDone={roundDone} autoPlay={hintDone} />}
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: KID.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  close: { padding: 4 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 34, paddingHorizontal: 16 },
  glyph: { fontFamily: 'Amiri-Bold', textAlign: 'center', writingDirection: 'rtl' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 14 },
  card: { width: 104, height: 118, borderRadius: 26, backgroundColor: KID.card, borderWidth: 4, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  cardSmall: { width: 92, height: 100 },
  cardBadge: { position: 'absolute', top: 8, right: 8 },
  speaker: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: '#fff', elevation: 4, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  nextBtn: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: '#fff' },
  targetPill: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 26, paddingVertical: 4, borderRadius: 40, borderWidth: 4, backgroundColor: KID.card },
  popGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, width: 3 * 96 + 2 * 12 },
  popCard: { width: 96, height: 96, borderRadius: 48, backgroundColor: KID.card, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  popDone: { backgroundColor: '#FFF1C9', borderColor: KID.sun },
  popStar: { fontSize: 40 },
  finish: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28, paddingHorizontal: 24 },
  finishEmoji: { fontSize: 64 },
  finishText: { fontSize: 24, fontWeight: '900', color: KID.ink, textAlign: 'center' },
  stars: { flexDirection: 'row', gap: 10 },
  bigStar: { fontSize: 64 },
  starEmpty: { opacity: 0.2 },
  stickerBox: { alignItems: 'center', gap: 8 },
  stickerEmoji: { fontSize: 90 },
  bigBtn: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
});
