import React, { createContext, useState, useContext, useRef, useEffect, useCallback } from 'react';
import { createAudioPlayer } from 'expo-audio';
import * as SecureStore from 'expo-secure-store';
import { CacheManager } from '../utils/CacheManager';
import { api } from '../api';
import { BACKEND_BASE } from '../config';
import { setPlaybackMode, whenLoaded } from '../audio/player';
import { nextRepeatStep, segmentAt, startCursor } from '../quran/repeat';

const AudioContext = createContext();

// Status updates drive the verse highlighting: 4 per second is enough for
// verses and smooth enough for the word-by-word highlight.
const UPDATE_INTERVAL_MS = 250;
const RATE_KEY = 'playbackRate';
// After our own seek the player may report the old position for a moment
// (longer while a streamed file buffers): the repeat waits for the new one.
const SEEK_SETTLE_MS = 3000;
const SEEK_NEAR_MS = 1200;

export const AudioProvider = ({ children }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [selectedReciter, setSelectedReciter] = useState(null); // { id, name, slug }
  // Memorisation repeat ({ plan, cursor }, see quran/repeat.js) and sleep
  // timer ({ minutes, endsAt } or { endOfTrack: true }), shown by the reader.
  const [repeat, setRepeat] = useState(null);
  const [sleep, setSleep] = useState(null);
  // The expo-audio player and its status subscription.
  const playerRef = useRef(null);
  const subRef = useRef(null);
  // The playing track and its end callback, read by the status listener.
  const trackRef = useRef(null);
  const onFinishRef = useRef(null);
  // Each playTrack call gets a number: a newer one cancels an older one still loading.
  const loadSeq = useRef(0);
  const rateRef = useRef(1);
  const repeatRef = useRef(null); // { plan, cursor, seekTarget, settleUntil }
  const boundaryTimer = useRef(null);
  const sleepRef = useRef(null);

  useEffect(() => {
    SecureStore.getItemAsync('selectedReciter')
      .then((saved) => { if (saved) setSelectedReciter(JSON.parse(saved)); })
      .catch(() => {});
    // The speed chosen last time (memorising often goes slower).
    SecureStore.getItemAsync(RATE_KEY)
      .then((saved) => {
        const rate = Number(saved);
        if (rate >= 0.5 && rate <= 2) { rateRef.current = rate; setPlaybackRateState(rate); }
      })
      .catch(() => {});
    // Keeps playing with the screen off; other apps' audio pauses.
    setPlaybackMode();
    return () => { clearTimeout(boundaryTimer.current); release(); };
  }, []);

  const changeReciter = async (reciter) => {
    setSelectedReciter(reciter);
    await SecureStore.setItemAsync('selectedReciter', JSON.stringify(reciter));
  };

  /** Frees the current player (and its lock-screen notification). */
  const release = () => {
    subRef.current?.remove();
    subRef.current = null;
    const player = playerRef.current;
    playerRef.current = null;
    if (player) {
      try {
        player.pause();
        player.clearLockScreenControls();
        player.remove();
      } catch (_e) { /* already released */ }
    }
  };

  const pauseNow = () => {
    try { playerRef.current?.pause(); } catch (_e) { /* released */ }
    setIsPlaying(false);
  };

  // ── Sleep timer ──────────────────────────────────────────────────────────
  /** minutes (stop after), 'end' (stop at the end of the track or of the repeat round), or null. */
  const setSleepTimer = useCallback((minutes) => {
    const next = !minutes ? null : minutes === 'end' ? { endOfTrack: true } : { minutes, endsAt: Date.now() + minutes * 60000 };
    sleepRef.current = next;
    setSleep(next);
  }, []);
  const sleepDue = () => {
    if (!sleepRef.current) return false;
    sleepRef.current = null;
    setSleep(null);
    return true;
  };

  // ── Memorisation repeat ──────────────────────────────────────────────────
  const clearBoundary = () => { clearTimeout(boundaryTimer.current); boundaryTimer.current = null; };

  const stopRepeat = useCallback(() => {
    repeatRef.current = null;
    clearBoundary();
    setRepeat(null);
  }, []);

  /** Next step of the plan at the end of the current verse. Returns false when the repeat is over. */
  const onSegmentEnd = () => {
    const r = repeatRef.current;
    const player = playerRef.current;
    if (!r || !player) return false;
    clearBoundary();
    let step = nextRepeatStep(r.plan, r.cursor);
    // "Stop at the end": the end of this round.
    if (step.action !== 'stop' && step.cursor.round > r.cursor.round && sleepRef.current?.endOfTrack) {
      sleepDue();
      step = { action: 'stop' };
    }
    if (step.action === 'stop') {
      stopRepeat();
      pauseNow();
      return false;
    }
    r.cursor = step.cursor;
    setRepeat({ plan: r.plan, cursor: step.cursor });
    if (step.action === 'seek') {
      r.seekTarget = step.toMs;
      r.settleUntil = Date.now() + SEEK_SETTLE_MS;
      player.seekTo(step.toMs / 1000).catch(() => {});
    }
    return true;
  };

  // Status updates come every 250 ms: a timer catches the exact end of the
  // verse so the next one isn't heard before the seek back.
  const armBoundary = () => {
    const r = repeatRef.current;
    const player = playerRef.current;
    if (!r || !player || boundaryTimer.current || r.seekTarget != null) return;
    const seg = r.plan.segments[r.cursor.seg];
    const left = (seg.endMs - player.currentTime * 1000) / (rateRef.current || 1);
    if (left <= 40) { onSegmentEnd(); return; }
    if (left > UPDATE_INTERVAL_MS + 150) return; // the next status update will be closer
    boundaryTimer.current = setTimeout(() => {
      boundaryTimer.current = null;
      if (playerRef.current?.playing) armBoundary();
    }, left);
  };

  const followRepeat = (status) => {
    const r = repeatRef.current;
    if (!r) return;
    if (!status.playing) { clearBoundary(); return; }
    const pos = status.currentTime * 1000;
    if (r.seekTarget != null) {
      if (Math.abs(pos - r.seekTarget) > SEEK_NEAR_MS && Date.now() < r.settleUntil) return;
      r.seekTarget = null;
    }
    // Moved by the listener (lock-screen seek…): follow inside the passage, end outside it.
    const at = segmentAt(r.plan, pos);
    if (at === -1) { stopRepeat(); return; }
    if (at !== r.cursor.seg) {
      r.cursor = { ...r.cursor, seg: at, count: 0 };
      setRepeat({ plan: r.plan, cursor: r.cursor });
      clearBoundary();
    }
    armBoundary();
  };

  /**
   * Repeats a passage (see quran/repeat.js) of the track just started at its
   * first verse; followed once the player is there (it may still be loading).
   */
  const startRepeat = useCallback((plan) => {
    if (!plan) return;
    clearBoundary();
    repeatRef.current = { plan, cursor: startCursor(), seekTarget: plan.segments[0].startMs, settleUntil: Date.now() + 20000 };
    setRepeat({ plan, cursor: startCursor() });
  }, []);

  const onStatus = useCallback((status) => {
    setPosition(Math.round((status.currentTime || 0) * 1000));
    setDuration(Math.round((status.duration || 0) * 1000));
    if (sleepRef.current?.endsAt && Date.now() >= sleepRef.current.endsAt && status.playing) {
      sleepDue();
      pauseNow();
      return;
    }
    if (status.didJustFinish) {
      // The passage ends with the file: go on with the repeat.
      const wasRepeating = !!repeatRef.current;
      if (wasRepeating && onSegmentEnd()) {
        playerRef.current?.play();
        return;
      }
      setIsPlaying(false);
      setPosition(0);
      // expo-audio stays at the end: rewind so play starts the track again
      // (paused first: on Android a seek after the end resumes playing).
      const player = playerRef.current;
      if (player) {
        try { player.pause(); } catch (_e) { /* released */ }
        player.seekTo(0).catch(() => {});
      }
      const track = trackRef.current;
      // Feeds listening goals and audio badges (surahs only).
      if (track?.id) api.logEvent('complete_audio', 'surah', track.id);
      const onFinish = onFinishRef.current;
      onFinishRef.current = null;
      // "Stop at the end of the track", or a finished repeat: no next surah.
      if (sleepRef.current?.endOfTrack) { sleepDue(); return; }
      if (wasRepeating) return;
      onFinish?.(track);
      return;
    }
    followRepeat(status);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads refs only
  }, []);

  /**
   * Plays url (a backend path or a full URL). `id` is the surah number for
   * Quran recitation ('' for other audio). `onFinish(track)` runs when the
   * track plays to its end (e.g. to continue with the next surah).
   * Starting another place or track ends a memorisation repeat.
   */
  const playTrack = async (url, title, subtitle, startPositionMillis = 0, id = '', { onFinish } = {}) => {
    const fullUrl = url && url.startsWith('/') ? `${BACKEND_BASE}${url}` : url;

    if (trackRef.current?.url === fullUrl && playerRef.current) {
      if (onFinish) onFinishRef.current = onFinish;
      if (!startPositionMillis) {
        togglePlayback();
        return;
      }
      // Same file, another place in it ("play from this verse"): just seek.
      stopRepeat();
      onFinishRef.current = onFinish || null;
      await playerRef.current.seekTo(startPositionMillis / 1000).catch(() => {});
      playerRef.current.play();
      setIsPlaying(true);
      return;
    }

    stopRepeat();
    const seq = ++loadSeq.current;
    release();
    const cachedUri = await CacheManager.isCached(fullUrl).catch(() => false);
    if (seq !== loadSeq.current) return; // a newer track was asked for meanwhile
    const audioUri = cachedUri ? CacheManager.getLocalPath(fullUrl) : fullUrl;

    const track = { id: String(id || ''), url: fullUrl, localUri: cachedUri ? audioUri : null, title, subtitle };
    trackRef.current = track;
    onFinishRef.current = onFinish || null;
    setIsLoading(true);
    setCurrentTrack(track);
    setPosition(startPositionMillis || 0);

    await setPlaybackMode();
    const player = createAudioPlayer({ uri: audioUri }, { updateInterval: UPDATE_INTERVAL_MS });
    player.muted = isMuted;
    playerRef.current = player;
    // A file that never loads (offline, missing): give up instead of spinning forever.
    const loadTimer = setTimeout(() => {
      if (seq === loadSeq.current && !player.isLoaded) stopPlayback();
    }, 20000);
    subRef.current = whenLoaded(player, async () => {
      clearTimeout(loadTimer);
      if (seq !== loadSeq.current) return;
      if (startPositionMillis) await player.seekTo(startPositionMillis / 1000).catch(() => {});
      player.setPlaybackRate(rateRef.current);
      player.play();
      setIsLoading(false);
      setIsPlaying(true);
      // Lock screen / notification: title, reciter, play-pause and seek.
      try {
        player.setActiveForLockScreen(true, { title, artist: subtitle, albumTitle: 'Rahla — رحلة' },
          { showSeekForward: true, showSeekBackward: true });
      } catch (_e) { /* not supported on this platform */ }
    }, (status, loaded) => {
      if (seq !== loadSeq.current || !loaded) return;
      onStatus(status);
      // Paused or resumed from the lock screen / headphones.
      setIsPlaying(!!status.playing);
    });
  };

  const togglePlayback = async () => {
    const player = playerRef.current;
    if (!player) return;
    if (player.playing) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  };

  const toggleMute = async () => {
    const newState = !isMuted;
    setIsMuted(newState);
    if (playerRef.current) playerRef.current.muted = newState;
  };

  /** Playback speed (0.5–2): for memorising, a slower recitation. Remembered. */
  const setPlaybackRate = (rate) => {
    rateRef.current = rate;
    setPlaybackRateState(rate);
    clearBoundary(); // the time left to the end of the verse changed
    SecureStore.setItemAsync(RATE_KEY, String(rate)).catch(() => {});
    try { playerRef.current?.setPlaybackRate(rate); } catch (_e) { /* not loaded yet: applied on load */ }
  };

  /** Moves within the current track (ms). */
  const seekTo = async (ms) => {
    await playerRef.current?.seekTo(Math.max(0, ms) / 1000).catch(() => {});
  };

  const stopPlayback = async () => {
    loadSeq.current++; // cancels a track still loading
    onFinishRef.current = null;
    trackRef.current = null;
    stopRepeat();
    release();
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentTrack(null);
    setPosition(0);
    setDuration(0);
  };

  return (
    <AudioContext.Provider value={{
      isPlaying,
      isMuted,
      currentTrack,
      isLoading,
      position,
      duration,
      playbackRate,
      selectedReciter,
      repeat,
      sleep,
      playTrack,
      togglePlayback,
      toggleMute,
      setPlaybackRate,
      seekTo,
      stopPlayback,
      startRepeat,
      stopRepeat,
      setSleepTimer,
      changeReciter
    }}>
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = () => useContext(AudioContext);
