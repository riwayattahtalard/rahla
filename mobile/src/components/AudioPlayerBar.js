import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudio } from '../context/AudioContext';

/**
 * Reusable Audio Bar that connects to the Global Audio Context.
 * Can be dropped into any screen.
 */
export default function AudioPlayerBar({ T }) {
  const { isPlaying, isMuted, currentTrack, isLoading, togglePlayback, toggleMute, stopPlayback } = useAudio();

  // Don't show anything if no track has been interaction with yet
  if (!currentTrack && !isLoading) return null;

  return (
    <View style={styles.audioBarWrapper}>
      <View style={[styles.audioBar, { backgroundColor: T.ink }]}>
        <TouchableOpacity 
          onPress={togglePlayback} 
          disabled={isLoading}
          style={[styles.playBtn, { backgroundColor: T.accent }]}
        >
           {isLoading ? (
             <ActivityIndicator size="small" color="#fff" />
           ) : (
             <Ionicons name={isPlaying ? "pause" : "play"} size={16} color="#fff" />
           )}
        </TouchableOpacity>
        
        <View style={{ flex: 1 }}>
           <Text style={[styles.reciter, { color: T.page, opacity: 0.6 }]} numberOfLines={1}>
             {currentTrack?.subtitle || 'Mishary Alafasy'}
           </Text>
           <Text style={[styles.playSurah, { color: T.page }]} numberOfLines={1}>
             {currentTrack?.title || 'Loading track...'}
           </Text>
        </View>

        <TouchableOpacity onPress={toggleMute} style={styles.muteBtn}>
          <Ionicons 
            name={isMuted ? "volume-mute" : "volume-medium"} 
            size={18} 
            color={T.page} 
          />
        </TouchableOpacity>

        <View style={[styles.divider, { backgroundColor: T.page, opacity: 0.2 }]} />

        <TouchableOpacity onPress={stopPlayback} style={styles.closeBtn}>
          <Ionicons name="close" size={20} color={T.page} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  audioBarWrapper: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 105 : 95, // Above TabBar
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    zIndex: 9991,
  },
  audioBar: {
    borderRadius: 22,
    padding: 12,
    paddingRight: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 15,
    elevation: 10,
  },
  playBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  muteBtn: {
    padding: 6,
  },
  closeBtn: {
    padding: 6,
  },
  divider: {
    width: 1,
    height: 20,
  },
  reciter: {
    fontSize: 11,
    letterSpacing: 0.5,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  playSurah: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 1,
  }
});
