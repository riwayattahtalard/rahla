import React, { createContext, useState, useContext, useRef, useEffect, useCallback } from 'react';
import { Audio } from 'expo-av';
import * as SecureStore from 'expo-secure-store';
import { CacheManager } from '../utils/CacheManager';
import { api } from '../api';
import { BACKEND_BASE } from '../config';

const AudioContext = createContext();

export const AudioProvider = ({ children }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [selectedReciter, setSelectedReciter] = useState(null); // { id, name, slug }
  const soundRef = useRef(null);
  // The playing track and its end callback, read by the status listener. They
  // live in refs: the listener is created once per sound, and state captured
  // at that moment would be the *previous* track.
  const trackRef = useRef(null);
  const onFinishRef = useRef(null);
  // Each playTrack call gets a number; a slower, older call that finishes
  // loading after a newer one unloads its sound instead of playing over it.
  const loadSeq = useRef(0);

  useEffect(() => {
    // Load saved reciter
    const loadReciter = async () => {
      try {
        const saved = await SecureStore.getItemAsync('selectedReciter');
        if (saved) setSelectedReciter(JSON.parse(saved));
      } catch (e) {}
    };
    loadReciter();

    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    return () => {
      // Await the async unload to prevent memory leaks
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  const changeReciter = async (reciter) => {
    setSelectedReciter(reciter);
    await SecureStore.setItemAsync('selectedReciter', JSON.stringify(reciter));
  };

  const onPlaybackStatusUpdate = useCallback((status) => {
    if (!status.isLoaded) return;
    setPosition(status.positionMillis || 0);
    setDuration(status.durationMillis || 0);
    if (status.didJustFinish) {
      setIsPlaying(false);
      setPosition(0);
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

    if (currentTrack?.url === fullUrl && soundRef.current) {
      if (!startPositionMillis) {
        togglePlayback();
        return;
      }
      // Same file, another place in it ("play from this verse"): just seek.
      onFinishRef.current = onFinish || null;
      await soundRef.current.setPositionAsync(startPositionMillis).catch(() => {});
      await soundRef.current.playAsync().catch(() => {});
      setIsPlaying(true);
      return;
    }

    const seq = ++loadSeq.current;
    try {
      const cachedUri = await CacheManager.isCached(fullUrl);
      const audioUri = cachedUri ? CacheManager.getLocalPath(fullUrl) : fullUrl;

      const previous = soundRef.current;
      soundRef.current = null;
      if (previous) await previous.unloadAsync().catch(() => {});

      const track = { id: String(id || ''), url: fullUrl, localUri: cachedUri ? audioUri : null, title, subtitle };
      trackRef.current = track;
      onFinishRef.current = onFinish || null;
      setIsLoading(true);
      setCurrentTrack(track);

      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUri },
        { shouldPlay: true, isMuted, positionMillis: startPositionMillis },
        onPlaybackStatusUpdate
      );
      if (seq !== loadSeq.current) { // a newer track was asked for meanwhile
        sound.unloadAsync().catch(() => {});
        return;
      }
      soundRef.current = sound;
      setIsPlaying(true);
    } catch (e) {
      console.log('Global Audio Error:', e);
    } finally {
      if (seq === loadSeq.current) setIsLoading(false);
    }
  };

  const togglePlayback = async () => {
    if (!soundRef.current) return;
    if (isPlaying) {
      await soundRef.current.pauseAsync();
      setIsPlaying(false);
    } else {
      await soundRef.current.playAsync();
      setIsPlaying(true);
    }
  };

  const toggleMute = async () => {
    const newState = !isMuted;
    setIsMuted(newState);
    if (soundRef.current) {
      await soundRef.current.setIsMutedAsync(newState);
    }
  };

  const stopPlayback = async () => {
    loadSeq.current++; // cancels a track still loading
    onFinishRef.current = null;
    trackRef.current = null;
    if (soundRef.current) {
      try {
        await soundRef.current.unloadAsync();
      } catch (e) {
        console.log('Error unloading sound:', e);
      }
      soundRef.current = null;
    }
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
      selectedReciter,
      playTrack,
      togglePlayback,
      toggleMute,
      stopPlayback,
      changeReciter
    }}>
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = () => useContext(AudioContext);
