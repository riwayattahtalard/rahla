import React, { createContext, useState, useContext, useRef, useEffect } from 'react';
import { Audio } from 'expo-av';

const AudioContext = createContext();

export const AudioProvider = ({ children }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const soundRef = useRef(null);

  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);

  const onPlaybackStatusUpdate = (status) => {
    if (status.isLoaded) {
      setPosition(status.positionMillis || 0);
      setDuration(status.durationMillis || 0);
      if (status.didJustFinish) {
        setIsPlaying(false);
        setPosition(0);
      }
    }
  };

  const playTrack = async (url, title, subtitle) => {
    try {
      let fullUrl = url;
      if (url && url.startsWith('/')) {
        const BASE_IP = 'http://192.168.100.37:8080'; 
        fullUrl = `${BASE_IP}${url}`;
      }

      if (currentTrack?.url === fullUrl && soundRef.current) {
        togglePlayback();
        return;
      }

      if (soundRef.current) {
        await soundRef.current.unloadAsync();
      }

      setIsLoading(true);
      setCurrentTrack({ url: fullUrl, title, subtitle });
      
      const { sound } = await Audio.Sound.createAsync(
        { uri: fullUrl },
        { shouldPlay: true, isMuted },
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
      playTrack, 
      togglePlayback, 
      toggleMute,
      stopPlayback
    }}>
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = () => useContext(AudioContext);
