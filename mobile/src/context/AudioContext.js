import React, { createContext, useState, useContext, useRef, useEffect, useCallback } from 'react';
import { createAudioPlayer } from 'expo-audio';
import * as SecureStore from 'expo-secure-store';
import { CacheManager } from '../utils/CacheManager';
import { api } from '../api';
import { BACKEND_BASE } from '../config';
import { setPlaybackMode, whenLoaded } from '../audio/player';

const AudioContext = createContext();

// Status updates drive the verse highlighting: 4 per second is enough for
// verses and smooth enough for the word-by-word highlight.
const UPDATE_INTERVAL_MS = 250;

export const AudioProvider = ({ children }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [selectedReciter, setSelectedReciter] = useState(null); // { id, name, slug }
  // The expo-audio player and its status subscription.
  const playerRef = useRef(null);
  const subRef = useRef(null);
  // The playing track and its end callback, read by the status listener.
  const trackRef = useRef(null);
  const onFinishRef = useRef(null);
  // Each playTrack call gets a number: a newer one cancels an older one still loading.
  const loadSeq = useRef(0);

  useEffect(() => {
    SecureStore.getItemAsync('selectedReciter')
      .then((saved) => { if (saved) setSelectedReciter(JSON.parse(saved)); })
      .catch(() => {});
    // Keeps playing with the screen off; other apps' audio pauses.
    setPlaybackMode();
    return () => release();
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

  const onStatus = useCallback((status) => {
    setPosition(Math.round((status.currentTime || 0) * 1000));
    setDuration(Math.round((status.duration || 0) * 1000));
    if (status.didJustFinish) {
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
      onFinish?.(track);
    }
  }, []);

  /**
   * Plays url (a backend path or a full URL). `id` is the surah number for
   * Quran recitation ('' for other audio). `onFinish(track)` runs when the
   * track plays to its end (e.g. to continue with the next surah of a juz).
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
      onFinishRef.current = onFinish || null;
      await playerRef.current.seekTo(startPositionMillis / 1000).catch(() => {});
      playerRef.current.play();
      setIsPlaying(true);
      return;
    }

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
      player.setPlaybackRate(playbackRate);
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

  /** Playback speed (0.5–2): for memorising, a slower recitation. */
  const setPlaybackRate = (rate) => {
    setPlaybackRateState(rate);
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
      playTrack,
      togglePlayback,
      toggleMute,
      setPlaybackRate,
      seekTo,
      stopPlayback,
      changeReciter
    }}>
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = () => useContext(AudioContext);
