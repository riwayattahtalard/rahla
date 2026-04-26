import React, { createContext, useState, useContext, useRef, useEffect } from 'react';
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


  const onPlaybackStatusUpdate = (status) => {
    if (status.isLoaded) {
      setPosition(status.positionMillis || 0);
      setDuration(status.durationMillis || 0);
      if (status.didJustFinish) {
        setIsPlaying(false);
        setPosition(0);
        // Log completion for badges
        if (currentTrack?.id) {
           api.logEvent('complete_audio', 'surah', currentTrack.id);
        }
      }
    }
  };


  const playTrack = async (url, title, subtitle, startPositionMillis = 0, id = '') => {
    try {

      let fullUrl = url;
      if (url && url.startsWith('/')) {
        fullUrl = `${BACKEND_BASE}${url}`;
      }

      // Check Cache
      const cachedUri = await CacheManager.isCached(fullUrl);
      const audioUri = cachedUri ? CacheManager.getLocalPath(fullUrl) : fullUrl;

      if (currentTrack?.url === fullUrl && soundRef.current) {
        togglePlayback();
        return;
      }

      if (soundRef.current) {
        await soundRef.current.unloadAsync();
      }

      setIsLoading(true);
      setCurrentTrack({ id, url: fullUrl, localUri: cachedUri ? audioUri : null, title, subtitle });
      
      const { sound } = await Audio.Sound.createAsync(

        { uri: audioUri },
        { shouldPlay: true, isMuted, positionMillis: startPositionMillis },
        onPlaybackStatusUpdate
      );

      
      soundRef.current = sound;
      setIsPlaying(true);
      setIsLoading(false);
    } catch (e) {
      console.log("Global Audio Error:", e);
      setIsLoading(false);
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
    if (soundRef.current) {
      try {
        await soundRef.current.unloadAsync();
      } catch (e) {
        console.log('Error unloading sound:', e);
      }
      soundRef.current = null;
    }
    setIsPlaying(false);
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
