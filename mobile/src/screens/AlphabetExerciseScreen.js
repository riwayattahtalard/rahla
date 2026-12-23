import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import Animated, { FadeInDown, FadeInRight, ZoomIn } from 'react-native-reanimated';
import { Touchable, ProgressBar, Feedback, Burst, Pulse, CountUp } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '../api';
import { evaluatePronunciation } from '../utils/arabicSimilarity';
import { useLanguage } from '../context/LanguageContext';
import { devLog } from '../utils/devLog';

// Conditional loading for Expo Go compatibility
let ExpoSpeechRecognitionModule = null;
let useSpeechRecognitionEvent = () => {};

try {
  // Use require instead of import to prevent immediate crash at startup
  const SpeechLib = require("expo-speech-recognition");
  ExpoSpeechRecognitionModule = SpeechLib.ExpoSpeechRecognitionModule;
  useSpeechRecognitionEvent = SpeechLib.useSpeechRecognitionEvent;
} catch (e) {
  // Fallback for Expo Go
  devLog("Speech recognition native module not found, using mock mode.");
}

const isNativeSpeechAvailable = !!ExpoSpeechRecognitionModule;


export default function AlphabetExerciseScreen({ T, navigation, route }) {
  const { t } = useLanguage();
  const { lesson } = route.params;
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [totalScore, setTotalScore] = useState(0);
  const [done, setDone] = useState(false);

  // Speaking state (Mocked for Expo Go)
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [speakingResult, setSpeakingResult] = useState(null);
  const [hasPermission, setHasPermission] = useState(null);

  const startTime = useRef(Date.now());

  // ── Load exercises ────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const data = await api.getAlphabetExercises(lesson.id);
        setExercises(data);
      } catch (e) {
        console.error("Failed to load exercises:", e);
      } finally {
        setLoading(false);
      }
    })();
  }, [lesson.id]);

  const exercise = exercises[currentIdx];
  const progress = exercises.length > 0 ? (currentIdx + 1) / exercises.length : 0;

  // Each exercise slides in via its `key`; state changes apply immediately.
  const fadeTransition = (cb) => cb();

  function advanceOrFinish(earnedPoints) {
    const newScore = totalScore + (earnedPoints || 0);
    if (currentIdx + 1 >= exercises.length) {
      fadeTransition(() => { setDone(true); setTotalScore(newScore); });
    } else {
      fadeTransition(() => {
        setCurrentIdx((i) => i + 1);
        setSelected(null);
        setConfirmed(false);
        setSpeakingResult(null);
        setTranscript('');
        setTotalScore(newScore);
        startTime.current = Date.now();
      });
    }
  }

  // ── Matching ─────────────────────────────────────────────────
  async function handleMatchingComplete(isCorrect, score) {
    if (confirmed) return;
    setConfirmed(true);
    const timeMs = Date.now() - startTime.current;
    Haptics.impactAsync(isCorrect ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy);
    await api.submitAlphabetAttempt(exercise.id, isCorrect, timeMs, score);
    setTimeout(() => advanceOrFinish(isCorrect ? exercise.points : 0), 1500);
  }

  // ── Multiple choice ──────────────────────────────────────────
  async function handleCheck() {
    if (!selected || confirmed) return;
    setConfirmed(true);
    const isCorrect = selected.is_correct;
    const timeMs = Date.now() - startTime.current;
    Haptics.impactAsync(isCorrect ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy);
    await api.submitAlphabetAttempt(exercise.id, isCorrect, timeMs, isCorrect ? 100 : 0);
    setTimeout(() => advanceOrFinish(isCorrect ? exercise.points : 0), 900);
  }

  // ── Speaking (Real Implementation) ──────────────────────────
  useSpeechRecognitionEvent("start", () => isNativeSpeechAvailable && setIsListening(true));
  useSpeechRecognitionEvent("stop", () => isNativeSpeechAvailable && setIsListening(false));
  useSpeechRecognitionEvent("error", (event) => {
    if (!isNativeSpeechAvailable) return;
    setIsListening(false);
    setSpeakingResult({ error: event.error, message: event.message || event.error });
  });
  useSpeechRecognitionEvent("result", (event) => {
    if (!isNativeSpeechAvailable) return;
    const transcriptText = event.results[0]?.transcript;
    setTranscript(transcriptText);
    if (event.isFinal) {
      handleSpeakingComplete(transcriptText);
    }
  });

  async function handleSpeakingComplete(text) {
    // evaluatePronunciation returns { score, isCorrect, feedback } — using the
    // object itself as a boolean marked every attempt (even silence) correct.
    const evaluation = evaluatePronunciation(exercise.expected_text, text);
    const isCorrect = evaluation.isCorrect;
    const score = Math.round(evaluation.score * 100);
    setConfirmed(true);
    setSpeakingResult({ isCorrect, transcript: text });
    
    const timeMs = Date.now() - startTime.current;
    Haptics.impactAsync(isCorrect ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy);
    await api.submitAlphabetAttempt(exercise.id, isCorrect, timeMs, score);
    setTimeout(() => advanceOrFinish(isCorrect ? exercise.points : 0), 2000);
  }

  async function startListening() {
    if (!isNativeSpeechAvailable) {
      setSpeakingResult({ 
        error: 'unavailable', 
        message: 'Speech recognition is not available in Expo Go. Please use a development build (npx expo run:ios/android) to use this feature.' 
      });
      return;
    }
    try {
      const result = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!result.granted) {
        setHasPermission(false);
        return;
      }
      setHasPermission(true);
      setSpeakingResult(null);
      setTranscript('');
      
      ExpoSpeechRecognitionModule.start({
        lang: "ar-SA",
        interimResults: true,
      });
    } catch (e) {
      setSpeakingResult({ error: 'failed', message: e.message });
    }
  }

  function stopListening() {
    if (isNativeSpeechAvailable) {
      ExpoSpeechRecognitionModule.stop();
    }
    setIsListening(false);
  }

  function handleSkip() {
    advanceOrFinish(0);
  }

  if (loading) {
    return (
      <Page T={T} pad={false}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={T.accent} />
        </View>
      </Page>
    );
  }

  if (!exercises || exercises.length === 0) {
    return (
      <Page T={T} pad={false}>
        <View style={styles.header}>
          <Touchable onPress={() => navigation.goBack()} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel={t('close')}>
            <Ionicons name="close" size={28} color={T.ink} />
          </Touchable>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <Text style={{ fontSize: 16, color: T.muted, textAlign: 'center' }}>
            {t('no_exercises')}
          </Text>
        </View>
      </Page>
    );
  }

  if (done) {
    const maxScore = exercises.reduce((sum, ex) => sum + ex.points, 0);
    const pct = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
    return (
      <Page T={T} pad={false} scroll={false}>
        <View style={styles.doneContainer}>
          <View>
            <Animated.Text entering={ZoomIn.springify().damping(8).delay(100)} style={{ fontSize: 64 }}>{pct >= 70 ? '🎉' : '💪'}</Animated.Text>
            <Celebrate color={T.accent} />
          </View>
          <Animated.Text entering={FadeInDown.delay(250).springify()} style={[styles.doneTitle, { color: T.ink }]}>Lesson Complete!</Animated.Text>
          <Animated.View entering={FadeInDown.delay(400).springify()} style={styles.donePointsRow}>
            <Text style={[styles.donePoints, { color: T.muted }]}>{t('you_earned')}</Text>
            <CountUp value={totalScore} duration={1200} style={[styles.donePoints, { color: T.accent, fontWeight: '800' }]} />
            <Text style={[styles.donePoints, { color: T.muted }]}>{t('points_pct', { p: pct })}</Text>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(550).springify()}>
            <Touchable haptic style={[styles.doneBtn, { backgroundColor: T.accent }]} onPress={() => navigation.goBack()}>
              <Text style={styles.doneBtnText}>{t('back_to_lessons_caps')}</Text>
            </Touchable>
          </Animated.View>
        </View>
      </Page>
    );
  }

  return (
    <Page T={T} pad={false} scroll={false}>
      <View style={styles.header}>
        <Touchable onPress={() => navigation.goBack()} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel={t('close')}>
          <Ionicons name="close" size={28} color={T.ink} />
        </Touchable>
        <ProgressBar progress={progress} color={T.accent} track="rgba(128,128,128,0.15)" height={10} style={{ flex: 1 }} />
        <Animated.Text key={totalScore} entering={ZoomIn.springify().damping(10)} style={[styles.scoreText, { color: T.accent }]}>{totalScore} pts</Animated.Text>
      </View>

      <Animated.View key={currentIdx} entering={FadeInRight.springify().damping(18)} style={styles.content}>
        <Text style={[styles.question, { color: T.ink }]}>{exercise.question}</Text>

        {exercise.type === 'multiple_choice' && (
          <MultipleChoice
            options={exercise.options}
            selected={selected}
            confirmed={confirmed}
            onSelect={setSelected}
            T={T}
          />
        )}
        {exercise.type === 'speaking' && (
          <SpeakingExercise
            exercise={exercise}
            isListening={isListening}
            transcript={transcript}
            result={speakingResult}
            onStart={startListening}
            onStop={stopListening}
            onSkip={handleSkip}
            hasPermission={hasPermission}
            T={T}
          />
        )}
        {exercise.type === 'matching' && (
          <MatchingExercise
            options={exercise.options}
            confirmed={confirmed}
            onComplete={(isCorrect, score) => handleMatchingComplete(isCorrect, score)}
            T={T}
          />
        )}
      </Animated.View>

      {exercise.type === 'multiple_choice' && (
        <View style={styles.footer}>
          <Touchable
            disabled={!selected || confirmed}
            onPress={handleCheck}
            style={[styles.checkBtn, { backgroundColor: selected ? T.accent : T.subtle, opacity: (selected && !confirmed) ? 1 : 0.6 }]}
          >
            <Text style={styles.checkBtnText}>{confirmed ? t('continuing') : t('check_answer')}</Text>
          </Touchable>
        </View>
      )}
    </Page>
  );
}

function MultipleChoice({ options, selected, confirmed, onSelect, T }) {
  const opts = Array.isArray(options) ? options : [];
  return (
    <View style={styles.optionsGrid}>
      {opts.map((opt) => {
        const isSelected = selected?.id === opt.id;
        let bg = T.surface, border = T.hairline;
        if (confirmed && isSelected) {
          bg = opt.is_correct ? '#E8F5E9' : '#FFEBEE';
          border = opt.is_correct ? '#4CAF50' : '#F44336';
        } else if (isSelected) {
          border = T.accent; bg = T.accent + '18';
        } else if (confirmed && opt.is_correct) {
          border = '#4CAF50'; bg = '#E8F5E9';
        }
        const feedback = confirmed && isSelected ? (opt.is_correct ? 'correct' : 'wrong')
          : confirmed && opt.is_correct ? 'correct' : null;
        return (
          <Feedback key={opt.id} state={feedback}>
          <Touchable
            onPress={() => onSelect(opt)}
            haptic
            style={[styles.optionCard, { backgroundColor: bg, borderColor: border }]}
            activeOpacity={0.75}
          >
            <Text style={[styles.optionText, { color: T.ink }]}>{opt.text}</Text>
            {confirmed && opt.is_correct && (
              <Ionicons name="checkmark-circle" size={20} color="#4CAF50" style={styles.optionIcon} />
            )}
            {confirmed && isSelected && !opt.is_correct && (
              <Ionicons name="close-circle" size={20} color="#F44336" style={styles.optionIcon} />
            )}
          </Touchable>
          </Feedback>
        );
      })}
    </View>
  );
}

function MatchingExercise({ options, confirmed, onComplete, T }) {
  const [leftSelected, setLeftSelected] = useState(null);
  const [rightSelected, setRightSelected] = useState(null);
  const [matches, setMatches] = useState([]);
  const [wrongMatch, setWrongMatch] = useState(null);

  const pairs = React.useMemo(() => options?.pairs || [], [options]);
  const leftItems = React.useMemo(() => [...pairs].sort(() => Math.random() - 0.5), [pairs]);
  const rightItems = React.useMemo(() => [...pairs].sort(() => Math.random() - 0.5), [pairs]);

  // A pair is checked as soon as one card of each column is picked.
  const pick = (side, item) => {
    if (wrongMatch) return; // the wrong pair is still shown
    const left = side === 'left' ? item : leftSelected;
    const right = side === 'right' ? item : rightSelected;
    if (!left || !right) {
      if (side === 'left') setLeftSelected(item); else setRightSelected(item);
      return;
    }
    if (left.id === right.id) {
      const newMatches = [...matches, { leftId: left.id, rightId: right.id }];
      setMatches(newMatches);
      setLeftSelected(null);
      setRightSelected(null);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (newMatches.length === pairs.length) onComplete(true, 100);
    } else {
      setLeftSelected(left);
      setRightSelected(right);
      setWrongMatch({ leftId: left.id, rightId: right.id });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTimeout(() => { setWrongMatch(null); setLeftSelected(null); setRightSelected(null); }, 600);
    }
  };

  return (
    <View style={styles.matchingGrid}>
      <View style={styles.matchingCol}>
        {leftItems.map((item) => {
          const isMatched = matches.some(m => m.leftId === item.id);
          const isSelected = leftSelected?.id === item.id;
          const isWrong = wrongMatch?.leftId === item.id;
          return (
            <Feedback key={item.id} state={isWrong ? 'wrong' : isMatched ? 'correct' : null}>
            <Touchable
              disabled={isMatched || confirmed}
              onPress={() => pick('left', item)}
              style={[
                styles.matchCard,
                { backgroundColor: T.surface, borderColor: T.hairline },
                isSelected && { borderColor: T.accent, backgroundColor: T.accent + '10' },
                isMatched && { opacity: 0.4, borderColor: '#4CAF50' },
                isWrong && { borderColor: '#F44336', backgroundColor: '#FFEBEE' }
              ]}
            >
              <Text style={[styles.matchText, { color: T.ink, fontSize: 24 }]}>{item.left}</Text>
            </Touchable>
            </Feedback>
          );
        })}
      </View>
      <View style={styles.matchingCol}>
        {rightItems.map((item) => {
          const isMatched = matches.some(m => m.rightId === item.id);
          const isSelected = rightSelected?.id === item.id;
          const isWrong = wrongMatch?.rightId === item.id;
          return (
            <Feedback key={item.id} state={isWrong ? 'wrong' : isMatched ? 'correct' : null}>
            <Touchable
              disabled={isMatched || confirmed}
              onPress={() => pick('right', item)}
              style={[
                styles.matchCard,
                { backgroundColor: T.surface, borderColor: T.hairline },
                isSelected && { borderColor: T.accent, backgroundColor: T.accent + '10' },
                isMatched && { opacity: 0.4, borderColor: '#4CAF50' },
                isWrong && { borderColor: '#F44336', backgroundColor: '#FFEBEE' }
              ]}
            >
              <Text style={[styles.matchText, { color: T.ink, fontSize: 16 }]}>{item.right}</Text>
            </Touchable>
            </Feedback>
          );
        })}
      </View>
    </View>
  );
}

function SpeakingExercise({ exercise, isListening, transcript, result, onStart, onStop, onSkip, hasPermission, T }) {
  const { t } = useLanguage();
  return (
    <View style={styles.speakingArea}>
      <View style={[styles.expectedBox, { backgroundColor: T.surface, borderColor: T.hairline }]}>
        <Text style={[styles.expectedLabel, { color: T.muted }]}>{t('say_letter')}</Text>
        <Text style={[styles.expectedText, { color: T.ink }]}>{exercise.expected_text}</Text>
      </View>

      <View style={styles.speakingStatus}>
        {isListening ? (
          <Text style={{ color: T.accent, fontWeight: '600' }}>{t('listening')}</Text>
        ) : transcript ? (
          <Text style={{ color: T.ink }}>“{transcript}”</Text>
        ) : null}
      </View>

      {result?.error ? (
        <View style={[styles.resultBox, { backgroundColor: '#FFF3E0', borderColor: '#FFE0B2' }]}>
          <Ionicons name="warning" size={20} color="#E65100" />
          <Text style={{ color: '#E65100', flex: 1, fontSize: 13 }}>{result.message || result.error}</Text>
        </View>
      ) : result?.isCorrect !== undefined ? (
        <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.resultBox, { backgroundColor: result.isCorrect ? '#E8F5E9' : '#FFEBEE', borderColor: result.isCorrect ? '#4CAF50' : '#F44336' }]}>
          <Ionicons name={result.isCorrect ? "checkmark-circle" : "close-circle"} size={24} color={result.isCorrect ? "#4CAF50" : "#F44336"} />
          <Text style={{ color: result.isCorrect ? "#2E7D32" : "#C62828", fontWeight: '700' }}>
            {result.isCorrect ? t('perfect_pronunciation') : t('try_next_time')}
          </Text>
        </Animated.View>
      ) : null}

      <View style={styles.speakingControls}>
        {isListening && (
          <Pulse to={1.35} duration={700} style={[styles.micHalo, { backgroundColor: '#F44336' }]} />
        )}
        <Touchable 
          style={[styles.micBtn, { backgroundColor: isListening ? '#F44336' : T.accent }]} 
          onPress={isListening ? onStop : onStart}
        >
          <Ionicons name={isListening ? "stop" : "mic"} size={32} color="#fff" />
        </Touchable>

        {(hasPermission === false || result?.error) && (
          <Touchable style={styles.skipBtn} onPress={onSkip}>
            <Text style={[styles.skipBtnText, { color: T.muted }]}>{t('skip_for_now')}</Text>
            <Ionicons name="arrow-forward" size={16} color={T.muted} />
          </Touchable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { height: 110, paddingHorizontal: 20, paddingTop: 60, flexDirection: 'row', alignItems: 'center', gap: 15 },
  closeBtn: { padding: 4 },
  progressBar: { flex: 1, height: 10, backgroundColor: 'rgba(0,0,0,0.05)', borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5 },
  scoreText: { fontWeight: '700', fontSize: 14, minWidth: 60, textAlign: 'right' },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 20 },
  question: { fontSize: 24, fontWeight: '700', marginBottom: 30 },
  optionsGrid: { gap: 12 },
  optionCard: { height: 72, borderRadius: 18, borderWidth: 2, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionText: { fontSize: 20, fontWeight: '600' },
  footer: { padding: 24, paddingBottom: 40 },
  checkBtn: { height: 62, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  checkBtnText: { color: '#fff', fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
  speakingArea: { flex: 1, alignItems: 'center', paddingTop: 20 },
  expectedBox: { width: '100%', padding: 30, borderRadius: 24, borderWidth: 1, alignItems: 'center', marginBottom: 40 },
  expectedLabel: { fontSize: 14, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 1 },
  expectedText: { fontSize: 80, fontWeight: '700' },
  micHalo: { position: 'absolute', top: 0, width: 80, height: 80, borderRadius: 40, opacity: 0.25 },
  micBtn: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 },
  resultBox: { marginTop: 20, padding: 15, borderRadius: 12, borderWidth: 1, flexDirection: 'row', gap: 10, alignItems: 'center' },
  doneContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  doneTitle: { fontSize: 32, fontWeight: '700', marginTop: 20 },
  donePointsRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 6, marginBottom: 40 },
  donePoints: { fontSize: 16 },
  doneBtn: { height: 56, paddingHorizontal: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  doneBtnText: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 1 },
  matchingGrid: { flexDirection: 'row', gap: 20, paddingTop: 10 },
  matchingCol: { flex: 1, gap: 12 },
  matchCard: { height: 60, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  matchText: { fontWeight: '700' },
  speakingStatus: { height: 30, marginBottom: 10, alignItems: 'center' },
  speakingControls: { marginTop: 30, alignItems: 'center', gap: 20 },
  skipBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10 },
  skipBtnText: { fontSize: 14, fontWeight: '600' },
});

// Fires two bursts shortly after mount for the lesson-complete screen.
function Celebrate({ color }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const a = setTimeout(() => setN(1), 150);
    const b = setTimeout(() => setN(2), 700);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return <Burst trigger={n} color={color} radius={130} count={18} />;
}
