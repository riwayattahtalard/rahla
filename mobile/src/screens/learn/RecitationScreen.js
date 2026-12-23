import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Page } from '../../theme';
import { IslamicPattern } from '../../components/IslamicDesign';
import { Touchable, ProgressBar, Pulse, CountUp, Burst, Feedback } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { useAudio } from '../../context/AudioContext';
import { api } from '../../api';
import LiveListening, { METER_BARS } from '../../learn/LiveListening';
import { NotificationService } from '../../notificationService';
import { updateStreakWidget } from '../../widgets';
import { alignRecitation } from '../../learn/alignment';
import { getRecitationEngine, resolveRecitationEngine } from '../../learn/engine';
import { resolveSurahAudioUrl, reciterOffset, playSegment } from '../../learn/audio';
import { fmt, formatDue, WORD_COLORS } from '../../learn/format';
import { syncReviewReminder } from '../../learn/reminders';
import { FONTS } from '../../fonts';
import { useLatest, useMount } from '../../utils/hooks';
import { maybeAskForReview } from '../../review';
import { offlineSessionResult } from '../../learn/offlineResult';

const MAX_RECORDING_MS = 90000;

// Words revealed with a hint are shown (`hintshow`) and, once recited, count as
// `hinted` rather than correct — they weren't recited from memory.
function applyHints(alignment, hinted) {
  if (!hinted.size) return alignment;
  const words = alignment.words.map(w => {
    if (!hinted.has(w.index)) return w;
    if (w.status === 'correct') return { ...w, status: 'hinted' };
    if (w.status === 'pending') return { ...w, status: 'hintshow' };
    return w;
  });
  const correct = words.filter(w => w.status === 'correct').length;
  return { ...alignment, words, correct, score: alignment.total ? correct / alignment.total : 0 };
}

export default function RecitationScreen({ T, navigation, route }) {
  // practice: { surah_number, ayah_number, title } — free practice of one verse
  // from the Quran reader; scored on-device but not saved as course progress.
  // challenge: { courseId, title } — end-of-section challenge over reviewItems, from memory.
  const { lesson, steps = ['read'], reviewItems, practice, challenge } = route.params || {};
  const isPractice = !!practice;
  const isChallenge = !!challenge;
  // Review and challenge sessions recite a list of ayahs rather than a lesson.
  const isReview = !lesson && !isPractice;
  const { t, lang } = useLanguage();
  const { selectedReciter, isPlaying: globalPlaying, stopPlayback } = useAudio();
  const [engine, setEngine] = useState(getRecitationEngine());
  useEffect(() => { resolveRecitationEngine().then(setEngine).catch(() => {}); }, []);

  const [stepIdx, setStepIdx] = useState(0);
  const mode = isChallenge ? 'challenge' : isReview ? 'review' : steps[stepIdx];
  const hideText = mode === 'memory' || mode === 'review' || mode === 'challenge';

  // XP before the session, to show what it earned (the server awards it).
  const progressBefore = useRef(null);
  const [earned, setEarned] = useState(null);
  useEffect(() => { api.getProgress().then((p) => { progressBefore.current = p; }); }, []);

  const [ayahs, setAyahs] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState('idle'); // idle | recording | result
  const [transcript, setTranscript] = useState('');
  // Live feedback while recording: recogniser state and microphone levels.
  const [micStatus, setMicStatus] = useState('starting');
  const [levels, setLevels] = useState([]);
  const [results, setResults] = useState({}); // ayah index → final alignment + transcript
  const [hinted, setHinted] = useState(new Set());
  const [refPlaying, setRefPlaying] = useState(false);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);
  const [saving, setSaving] = useState(false);

  const sessionRef = useRef(null);
  const audioRef = useRef(null);
  const timerRef = useRef(null);
  const audioUrls = useRef({});
  const hintedRef = useRef(hinted);
  hintedRef.current = hinted;

  // ── Load the ayahs of the lesson (or of the review queue) ─────────────
  useMount(() => {
    let cancelled = false;
    (async () => {
      try {
        const reciterId = selectedReciter?.id || 1;
        const wanted = isPractice
          ? [[practice.surah_number, practice.ayah_number]]
          : isReview
          ? reviewItems.map(r => [r.surah_number, r.ayah_number])
          : Array.from({ length: lesson.ayah_end - lesson.ayah_start + 1 }, (_, k) => [lesson.surah_number, lesson.ayah_start + k]);
        const surahs = [...new Set(wanted.map(([s]) => s))];
        const bySurah = {};
        await Promise.all(surahs.map(async s => { bySurah[s] = await api.getAyahs(s, lang, reciterId); }));
        const list = wanted
          .map(([s, a]) => {
            const v = bySurah[s]?.find(x => x.number_in_surah === a);
            return v && { ...v, surah_number: s };
          })
          .filter(Boolean);
        if (!cancelled) {
          if (!list.length) setLoadError(true);
          setAyahs(list);
        }
      } catch (e) {
        if (!cancelled) { setLoadError(true); setAyahs([]); }
      }
    })();
    return () => { cancelled = true; };
  });

  // Stop everything when leaving the screen.
  useEffect(() => () => {
    sessionRef.current?.abort();
    audioRef.current?.stop();
    clearTimeout(timerRef.current);
  }, []);

  const ayah = ayahs?.[idx];
  const result = results[idx];

  // Live alignment while the student recites.
  const live = useMemo(() => {
    if (!ayah) return null;
    if (phase === 'result' && result) return result.alignment;
    return applyHints(alignRecitation(ayah.text_ar, transcript, { partial: true }), hinted);
  }, [ayah, transcript, phase, result, hinted]);

  // ── Reference audio ────────────────────────────────────────────────────
  const surahUrl = async (surah) => {
    if (!audioUrls.current[surah]) audioUrls.current[surah] = await resolveSurahAudioUrl(surah, selectedReciter);
    return audioUrls.current[surah];
  };

  const playRange = async (startMs, endMs) => {
    audioRef.current?.stop();
    if (globalPlaying) stopPlayback();
    try {
      const offset = reciterOffset(ayah.surah_number, selectedReciter);
      setRefPlaying(true);
      audioRef.current = await playSegment(await surahUrl(ayah.surah_number), startMs + offset, endMs + offset, {
        onDone: () => setRefPlaying(false),
      });
    } catch (e) {
      setRefPlaying(false);
      setError(t('learn_no_audio'));
    }
  };

  const playAyah = () => {
    if (refPlaying) { audioRef.current?.stop(); return; }
    if (ayah?.audio_timestamp_start == null || ayah?.audio_timestamp_end == null) {
      setError(t('learn_no_audio'));
      return;
    }
    playRange(ayah.audio_timestamp_start, ayah.audio_timestamp_end);
  };

  const playWord = (displayIndex) => {
    const seg = (ayah?.word_timings || []).find(s => s[0] === displayIndex + 1);
    if (seg) playRange(seg[1], seg[2]);
  };

  // Listen & repeat: play the verse automatically when it appears.
  const autoListen = useLatest(() => {
    if (phase === 'idle' && !results[idx]) playAyah();
  });
  const ayahId = ayah?.id;
  useEffect(() => {
    if (mode !== 'listen' || ayahId == null) return;
    const id = setTimeout(() => autoListen.current(), 450);
    return () => clearTimeout(id);
  }, [mode, idx, ayahId, autoListen]);

  // ── Recording ─────────────────────────────────────────────────────────
  const finish = (text) => {
    clearTimeout(timerRef.current);
    sessionRef.current = null;
    // Nothing heard (microphone muted, recogniser error, stopped at once):
    // back to the start with a message rather than a 0% score.
    if (!text || !text.trim()) {
      setPhase('idle');
      setError((current) => current || t('learn_nothing_heard'));
      return;
    }
    const alignment = applyHints(alignRecitation(ayah.text_ar, text), hintedRef.current);
    setResults(r => ({ ...r, [idx]: { alignment, transcript: text } }));
    setPhase('result');
    Haptics.notificationAsync(
      alignment.score >= 0.8 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    ).catch(() => {});
  };

  const startRecording = async () => {
    setError(null);
    if (!engine.isAvailable) { setError(t('learn_engine_unavailable')); return; }
    if (!(await engine.requestPermission())) { setError(t('learn_mic_denied')); return; }
    audioRef.current?.stop();
    if (globalPlaying) stopPlayback(); // the microphone would hear it
    setTranscript('');
    setMicStatus('starting');
    setLevels([]);
    setPhase('recording');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    sessionRef.current = engine.start({
      expectedText: ayah.text_ar,
      onTranscript: (text) => setTranscript(text),
      onError: (e) => {
        // The most common device problem gets an actionable message.
        setError(e.code === 'language-not-supported' || e.code === 'language-unavailable' ? t('learn_arabic_missing') : e.message);
      },
      onProcessing: () => setPhase('processing'),
      onStatus: setMicStatus,
      onVolume: (v) => setLevels((l) => [...l.slice(-(METER_BARS - 1)), v]),
      onEnd: (text) => finish(text),
    });
    timerRef.current = setTimeout(() => sessionRef.current?.stop(), MAX_RECORDING_MS);
  };

  const stopRecording = () => sessionRef.current?.stop();

  const retry = () => {
    setResults(r => { const c = { ...r }; delete c[idx]; return c; });
    setHinted(new Set());
    setTranscript('');
    setPhase('idle');
  };

  const giveHint = () => {
    const next = live?.words.find(w => w.status === 'pending' && !hinted.has(w.index));
    if (next) {
      setHinted(h => new Set(h).add(next.index));
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const goTo = (i) => {
    audioRef.current?.stop();
    setIdx(i);
    setHinted(new Set());
    setTranscript('');
    setError(null);
    setPhase(results[i] ? 'result' : 'idle');
  };

  // ── Submit the session ────────────────────────────────────────────────
  const submit = async () => {
    if (isPractice) {
      const score = ayahs.reduce((acc, _, i) => acc + results[i].alignment.score, 0) / ayahs.length;
      setSummary({ score, passed: score >= 0.8, lesson_completed: false, next_reviews: [] });
      return;
    }
    const payload = {
      lesson_id: lesson?.id,
      course_id: challenge?.courseId,
      mode,
      ayahs: ayahs.map((a, i) => ({
        surah_number: a.surah_number,
        ayah_number: a.number_in_surah,
        score: results[i].alignment.score,
        transcript: results[i].transcript,
        word_results: results[i].alignment.words
          .filter(w => w.status !== 'mark')
          .map(w => ({ word: w.display, status: w.status === 'hinted' ? 'wrong' : w.status, heard: w.heard })),
      })),
    };
    setSaving(true);
    try {
      const res = await api.submitLearnSession(payload);
      if (!res || res.error) throw new Error(res?.error);
      if (res.queued) {
        // Saved on the phone: scored here, XP and reviews once it is sent.
        setSummary(offlineSessionResult(payload, lesson));
        setEarned({ queued: true });
        return;
      }
      setSummary(res);
      const before = progressBefore.current;
      api.getProgress().then((after) => {
        if (!after) return;
        setEarned({
          xp: before ? after.total_xp - before.total_xp : 0,
          goalReached: !!before && before.today_xp < before.daily_goal && after.today_xp >= after.daily_goal,
          streak: after.streak.current,
        });
        progressBefore.current = after;
        NotificationService.scheduleStreakGuard(after, lang).catch(() => {});
        updateStreakWidget(after, lang);
      });
      if (res.next_reviews?.length) syncReviewReminder(lang);
      Haptics.notificationAsync(res.passed ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    } catch (e) {
      setError(t('learn_save_failed'));
    } finally {
      setSaving(false);
    }
  };

  // Start the session over from the first verse (next path step or retry).
  const restart = () => {
    audioRef.current?.stop();
    setResults({});
    setSummary(null);
    setIdx(0);
    setHinted(new Set());
    setTranscript('');
    setError(null);
    setPhase('idle');
  };

  const nextStep = () => {
    setStepIdx(s => s + 1);
    restart();
  };

  // ── Render ────────────────────────────────────────────────────────────
  if (ayahs === null) {
    return (
      <Page T={T} scroll={false}>
        <View style={styles.center}><ActivityIndicator color={T.accent} /></View>
      </Page>
    );
  }
  if (loadError) {
    return (
      <Page T={T} scroll={false}>
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={40} color={T.muted} />
          <Text style={[styles.errorText, { color: T.muted }]}>{t('learn_load_failed')}</Text>
          <Touchable onPress={() => navigation.goBack()} style={[styles.secondaryBtn, { borderColor: T.hairlineStrong }]}>
            <Text style={[styles.secondaryText, { color: T.ink }]}>{t('learn_back_course')}</Text>
          </Touchable>
        </View>
      </Page>
    );
  }

  if (summary) {
    return (
      <SessionSummary
        T={T} t={t} summary={summary} mode={mode} lesson={lesson} earned={earned}
        hasNextStep={!isReview && stepIdx < steps.length - 1}
        onNextStep={nextStep}
        onRetry={restart}
        onBack={() => navigation.goBack()}
      />
    );
  }

  const allDone = ayahs.every((_, i) => results[i]);
  const isLast = idx === ayahs.length - 1;
  const title = isPractice ? practice.title : isChallenge ? t('path_challenge') : isReview ? t('mode_review') : lesson.title;

  return (
    <Page T={T} pad={false} scroll={false}>
      {/* Header */}
      <View style={styles.header}>
        <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('close')}>
          <Ionicons name="close" size={20} color={T.ink} />
        </Touchable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: T.ink }]} numberOfLines={1}>{title}</Text>
          <Text style={[styles.headerSub, { color: T.muted }]}>
            {t(`mode_${mode}`)}
            {!isReview && steps.length > 1 ? `  ·  ${fmt(t('learn_step'), { i: stepIdx + 1, n: steps.length })}` : ''}
          </Text>
        </View>
      </View>
      <View style={styles.progressWrap}>
        <ProgressBar
          progress={Object.keys(results).length / ayahs.length}
          color={T.accent}
          track={T.hairline}
          height={5}
        />
        <Text style={[styles.verseOf, { color: T.muted }]}>
          {fmt(t('learn_verse_of'), { i: idx + 1, n: ayahs.length })}
          {isReview ? `  ·  ${ayah.surah_number}:${ayah.number_in_surah}` : ''}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Verse card */}
        <Animated.View key={`${stepIdx}-${idx}`} entering={FadeInRight.springify().damping(18)}>
          <View style={[styles.verseCard, { backgroundColor: T.surface, borderColor: phase === 'recording' ? T.accent : T.hairline }]}>
            <IslamicPattern color={T.accent} opacity={0.05} size={40} />
            <View style={styles.words}>
              {live.words.map(w => (
                <Word
                  key={w.index}
                  w={w}
                  T={T}
                  hidden={hideText && phase !== 'result'}
                  phase={phase}
                  onPress={phase === 'result' && w.status !== 'mark' ? () => playWord(w.index) : undefined}
                />
              ))}
            </View>
            {!hideText && !!(ayah.translation || ayah.text_en) && (
              <Text style={[styles.translation, { color: T.muted }]}>{ayah.translation || ayah.text_en}</Text>
            )}
            {phase === 'result' && hideText && !!(ayah.translation || ayah.text_en) && (
              <Animated.Text entering={FadeIn.delay(200)} style={[styles.translation, { color: T.muted }]}>
                {ayah.translation || ayah.text_en}
              </Animated.Text>
            )}
          </View>
        </Animated.View>

        {/* Live: microphone level, recogniser state, words heard so far */}
        {phase === 'recording' && (
          <LiveListening T={T} t={t} status={micStatus} levels={levels} transcript={transcript} />
        )}

        {/* Result */}
        {phase === 'result' && result && <ResultCard T={T} t={t} result={result} />}

        {!!error && (
          <Animated.View entering={FadeInDown} style={[styles.errorBox, { borderColor: '#E65100' }]}>
            <Ionicons name="warning-outline" size={16} color="#E65100" />
            <Text style={styles.errorBoxText}>{error}</Text>
          </Animated.View>
        )}
      </ScrollView>

      {/* Controls */}
      <View style={styles.controls}>
        <Touchable onPress={playAyah} style={[styles.sideBtn, { borderColor: T.hairlineStrong }]}>
          <Ionicons name={refPlaying ? 'stop' : 'volume-high'} size={20} color={T.ink} />
          <Text style={[styles.sideText, { color: T.muted }]}>{t('learn_play_reference')}</Text>
        </Touchable>

        {phase === 'result' ? (
          <Touchable
            haptic
            disabled={saving}
            onPress={() => (isLast ? (allDone ? submit() : setError(t('learn_recite_first'))) : goTo(idx + 1))}
            style={[styles.mainBtn, { backgroundColor: T.accent }]}
          >
            {saving
              ? <ActivityIndicator color="#fff" />
              : <>
                  <Text style={styles.mainText}>{isLast ? t('learn_finish') : t('learn_next')}</Text>
                  <Ionicons name={isLast ? 'checkmark' : 'arrow-forward'} size={18} color="#fff" />
                </>}
          </Touchable>
        ) : (
          <View style={styles.micWrap}>
            {phase === 'recording' && (
              <Pulse to={1.35} duration={700} style={[styles.micHalo, { backgroundColor: T.accent }]} />
            )}
            <Touchable
              scaleTo={0.9}
              disabled={phase === 'processing'}
              onPress={phase === 'recording' ? stopRecording : startRecording}
              style={[styles.micBtn, { backgroundColor: phase === 'recording' ? '#D64545' : T.accent, opacity: phase === 'processing' ? 0.6 : 1 }]}
            >
              {phase === 'processing'
                ? <ActivityIndicator color="#fff" />
                : <Ionicons name={phase === 'recording' ? 'stop' : 'mic'} size={30} color="#fff" />}
            </Touchable>
            <Text style={[styles.micLabel, { color: T.muted }]}>
              {phase === 'processing' ? t('learn_analysing') : phase === 'recording' ? t('learn_listening') : t('learn_tap_to_recite')}
            </Text>
          </View>
        )}

        {phase === 'result' ? (
          <Touchable onPress={retry} style={[styles.sideBtn, { borderColor: T.hairlineStrong }]}>
            <Ionicons name="refresh" size={20} color={T.ink} />
            <Text style={[styles.sideText, { color: T.muted }]}>{t('learn_retry')}</Text>
          </Touchable>
        ) : hideText ? (
          <Touchable onPress={giveHint} disabled={phase !== 'recording' && phase !== 'idle'} style={[styles.sideBtn, { borderColor: T.hairlineStrong }]}>
            <Ionicons name="bulb-outline" size={20} color={T.ink} />
            <Text style={[styles.sideText, { color: T.muted }]}>{t('learn_hint')}</Text>
          </Touchable>
        ) : (
          <Touchable
            disabled={idx === 0 || phase === 'recording'}
            onPress={() => goTo(idx - 1)}
            style={[styles.sideBtn, { borderColor: T.hairlineStrong, opacity: idx === 0 || phase === 'recording' ? 0.35 : 1 }]}
           accessibilityRole="button" accessibilityLabel={t('back')}>
            <Ionicons name="arrow-back" size={20} color={T.ink} />
          </Touchable>
        )}
      </View>
    </Page>
  );
}

// One word of the verse. Hidden words (memory mode) show as a soft placeholder
// until they are recited correctly or revealed with a hint.
function Word({ w, T, hidden, phase, onPress }) {
  if (w.status === 'mark') {
    return hidden ? null : <Text style={[styles.word, { color: T.subtle }]}>{w.display} </Text>;
  }
  const revealed = !hidden || ['correct', 'hinted', 'hintshow', 'wrong'].includes(w.status);
  let color = T.ink;
  if (w.status === 'hintshow') color = T.accentDeep;
  else if (w.status === 'correct') color = WORD_COLORS.correct;
  else if (w.status === 'wrong' || w.status === 'hinted') color = w.status === 'hinted' ? T.accentDeep : WORD_COLORS.wrong;
  else if (w.status === 'missing') color = WORD_COLORS.missing;
  else if (phase === 'recording') color = T.ink + 'AA';

  if (!revealed) {
    return (
      <View style={[styles.placeholder, { width: Math.max(28, w.display.length * 9), backgroundColor: T.hairlineStrong }]} />
    );
  }
  const body = (
    <Feedback state={w.status === 'wrong' ? 'wrong' : w.status === 'correct' ? 'correct' : null}>
      <Animated.Text
        entering={hidden ? ZoomIn.duration(220) : undefined}
        key={w.status === 'hintshow' ? 'hint' : 'word'}
        style={[
          styles.word,
          { color },
          w.status === 'missing' && styles.missingWord,
          w.status === 'missing' && { textDecorationColor: WORD_COLORS.missing },
        ]}
      >
        {w.display}{' '}
      </Animated.Text>
    </Feedback>
  );
  return onPress ? <Touchable onPress={onPress} activeOpacity={0.6}>{body}</Touchable> : body;
}

function ResultCard({ T, t, result }) {
  const { alignment } = result;
  const pct = Math.round(alignment.score * 100);
  const good = alignment.score >= 0.8;
  const counts = alignment.words.reduce((acc, w) => {
    if (w.status === 'correct') acc.correct++;
    else if (w.status === 'wrong' || w.status === 'hinted') acc.wrong++;
    else if (w.status === 'missing') acc.missing++;
    return acc;
  }, { correct: 0, wrong: 0, missing: 0 });
  const mistakes = alignment.words.filter(w => w.status === 'wrong' && w.heard);

  return (
    <Animated.View entering={FadeInDown.springify().damping(16)} style={[styles.resultCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
      <View style={styles.resultTop}>
        <View style={[styles.scoreRing, { borderColor: good ? WORD_COLORS.correct : '#E6A23C' }]}>
          <CountUp value={pct} suffix="%" duration={700} style={[styles.scoreText, { color: T.ink }]} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Stat color={WORD_COLORS.correct} label={t('learn_correct')} n={counts.correct} T={T} />
          <Stat color={WORD_COLORS.wrong} label={t('learn_wrong')} n={counts.wrong} T={T} />
          <Stat color={T.muted} label={t('learn_missing')} n={counts.missing} T={T} />
        </View>
      </View>
      {mistakes.slice(0, 4).map(w => (
        <Text key={w.index} style={[styles.heardLine, { color: T.muted }]}>
          <Text style={{ color: WORD_COLORS.wrong, fontWeight: '700' }}>{w.display}</Text>
          {'  ←  '}{fmt(t('learn_heard'), { w: w.heard })}
        </Text>
      ))}
      <Text style={[styles.tapHint, { color: T.subtle }]}>{t('learn_tap_word')}</Text>
    </Animated.View>
  );
}

function Stat({ color, label, n, T }) {
  return (
    <View style={styles.statRow}>
      <View style={[styles.statDot, { backgroundColor: color }]} />
      <Text style={[styles.statLabel, { color: T.muted }]}>{label}</Text>
      <Text style={[styles.statNum, { color: T.ink }]}>{n}</Text>
    </View>
  );
}

function SessionSummary({ T, t, summary, mode, lesson, earned, hasNextStep, onNextStep, onRetry, onBack }) {
  const pct = Math.round(summary.score * 100);
  const [burst, setBurst] = useState(0);
  const passed = summary.passed;
  useEffect(() => {
    if (passed) {
      maybeAskForReview(); // a good moment: a lesson passed
      const a = setTimeout(() => setBurst(1), 250);
      const b = setTimeout(() => setBurst(2), 800);
      return () => { clearTimeout(a); clearTimeout(b); };
    }
  }, [passed]);
  const mastered = summary.lesson_completed && mode === 'memory';
  const headline = mode === 'challenge'
    ? (summary.passed ? t('path_challenge_passed') : t('path_challenge_failed'))
    : mastered ? t('learn_mastered') : summary.passed ? t('learn_passed') : t('learn_session_done');

  return (
    <Page T={T} scroll={false}>
      <ScrollView contentContainerStyle={styles.summary}>
        <View>
          <Animated.View entering={ZoomIn.springify().damping(10)} style={[styles.summaryRing, { borderColor: summary.passed ? T.accent : T.hairlineStrong }]}>
            <CountUp value={pct} suffix="%" duration={1100} style={[styles.summaryPct, { color: T.ink }]} />
          </Animated.View>
          <Burst trigger={burst} color={T.accent} radius={130} count={18} />
        </View>
        <Animated.Text entering={FadeInDown.delay(200)} style={[styles.summaryTitle, { color: T.ink }]}>{headline}</Animated.Text>
        {!summary.passed && lesson && (
          <Animated.Text entering={FadeInDown.delay(300)} style={[styles.summarySub, { color: T.muted }]}>
            {fmt(t('learn_keep_practicing'), { p: Math.round((lesson.pass_score || 0.8) * 100) })}
          </Animated.Text>
        )}

        {earned?.queued && (
          <Text style={[styles.queuedNote, { color: T.muted }]}>{t('learn_saved_offline')}</Text>
        )}
        {earned?.xp > 0 && (
          <Animated.View entering={ZoomIn.delay(450).springify()} style={styles.earnedRow}>
            <View style={[styles.earnedChip, { backgroundColor: '#FFF1D6' }]}>
              <Ionicons name="flash" size={16} color="#E0A019" />
              <Text style={[styles.earnedText, { color: '#B07A06' }]}>+{earned.xp} XP</Text>
            </View>
            {earned.goalReached && (
              <View style={[styles.earnedChip, { backgroundColor: '#FFE7D1' }]}>
                <Ionicons name="flame" size={16} color="#FF8A1F" />
                <Text style={[styles.earnedText, { color: '#C45F07' }]}>{t('path_goal_reached', { n: earned.streak })}</Text>
              </View>
            )}
          </Animated.View>
        )}

        {summary.next_reviews?.length > 0 && (
          <Animated.View entering={FadeInDown.delay(400)} style={[styles.reviewList, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            {summary.next_reviews.slice(0, 8).map(r => (
              <View key={`${r.surah_number}:${r.ayah_number}`} style={styles.reviewRow}>
                <Text style={[styles.reviewRef, { color: T.ink }]}>{r.surah_number}:{r.ayah_number}</Text>
                <Text style={[styles.reviewDue, { color: T.muted }]}>{fmt(t('learn_next_review'), { d: formatDue(r.due_at, t) })}</Text>
              </View>
            ))}
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(500)} style={styles.summaryBtns}>
          {hasNextStep && (
            <Touchable haptic onPress={onNextStep} style={[styles.mainBtnWide, { backgroundColor: T.accent }]}>
              <Text style={styles.mainText}>{t('learn_next_step')}</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </Touchable>
          )}
          {!summary.passed && (
            <Touchable onPress={onRetry} style={[styles.mainBtnWide, { backgroundColor: hasNextStep ? 'transparent' : T.accent, borderWidth: hasNextStep ? 1 : 0, borderColor: T.hairlineStrong }]}>
              <Text style={[styles.mainText, hasNextStep && { color: T.ink }]}>{t('learn_retry')}</Text>
            </Touchable>
          )}
          <Touchable onPress={onBack} style={[styles.secondaryBtn, { borderColor: T.hairlineStrong }]}>
            <Text style={[styles.secondaryText, { color: T.ink }]}>{t('learn_back_course')}</Text>
          </Touchable>
        </Animated.View>
      </ScrollView>
    </Page>
  );
}

const arabic = FONTS.quran;

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 30 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  headerSub: { fontSize: 12, marginTop: 2 },
  progressWrap: { paddingHorizontal: 20, marginTop: 14 },
  verseOf: { fontSize: 11, fontWeight: '700', marginTop: 8, letterSpacing: 0.5 },
  body: { padding: 20, paddingBottom: 40 },
  verseCard: { borderRadius: 22, borderWidth: 1.5, padding: 22, overflow: 'hidden', minHeight: 160 },
  words: { flexDirection: 'row-reverse', direction: 'ltr', flexWrap: 'wrap', alignItems: 'center', rowGap: 6 },
  word: { fontSize: 28, lineHeight: 54, fontFamily: arabic },
  missingWord: { textDecorationLine: 'underline', textDecorationStyle: 'dotted', opacity: 0.55 },
  placeholder: { height: 14, borderRadius: 7, marginHorizontal: 4, marginVertical: 20, opacity: 0.6 },
  translation: { fontSize: 14, fontStyle: 'italic', paddingHorizontal: 3, marginTop: 14, lineHeight: 20 },
  transcript: { fontSize: 18, textAlign: 'right', marginTop: 14, fontFamily: arabic },
  resultCard: { borderRadius: 20, borderWidth: 1, padding: 16, marginTop: 16 },
  resultTop: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  scoreRing: { width: 78, height: 78, borderRadius: 39, borderWidth: 5, alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontSize: 20, fontWeight: '800' },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statDot: { width: 8, height: 8, borderRadius: 4 },
  statLabel: { fontSize: 13, flex: 1 },
  statNum: { fontSize: 14, fontWeight: '700' },
  heardLine: { fontSize: 14, marginTop: 10, textAlign: 'right', fontFamily: arabic },
  tapHint: { fontSize: 11, marginTop: 12, textAlign: 'center' },
  errorBox: { flexDirection: 'row', gap: 8, alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 14, backgroundColor: '#FFF3E0' },
  errorBoxText: { color: '#E65100', fontSize: 13, flex: 1 },
  errorText: { fontSize: 15, textAlign: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 30, paddingTop: 10 },
  sideBtn: { width: 64, height: 64, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  sideText: { fontSize: 9, fontWeight: '700' },
  micWrap: { alignItems: 'center', justifyContent: 'center' },
  micHalo: { position: 'absolute', top: 0, width: 84, height: 84, borderRadius: 42, opacity: 0.25 },
  micBtn: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  micLabel: { fontSize: 11, fontWeight: '600', marginTop: 8 },
  mainBtn: { height: 64, minWidth: 150, paddingHorizontal: 24, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  mainText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  summary: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  summaryRing: { width: 150, height: 150, borderRadius: 75, borderWidth: 8, alignItems: 'center', justifyContent: 'center' },
  summaryPct: { fontSize: 38, fontWeight: '800' },
  summaryTitle: { fontSize: 26, fontWeight: '800', marginTop: 24, textAlign: 'center' },
  summarySub: { fontSize: 14, marginTop: 8, textAlign: 'center' },
  reviewList: { alignSelf: 'stretch', borderRadius: 18, borderWidth: 1, padding: 14, marginTop: 24, gap: 8 },
  reviewRow: { flexDirection: 'row', justifyContent: 'space-between' },
  reviewRef: { fontSize: 14, fontWeight: '700' },
  reviewDue: { fontSize: 13 },
  queuedNote: { fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 14 },
  earnedRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 16 },
  earnedChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 },
  earnedText: { fontSize: 14, fontWeight: '900' },
  summaryBtns: { alignSelf: 'stretch', marginTop: 28, gap: 12 },
  mainBtnWide: { height: 56, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  secondaryBtn: { height: 52, paddingHorizontal: 24, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 15, fontWeight: '700' },
});
