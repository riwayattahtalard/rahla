import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import Animated, { Easing, SlideInDown, SlideOutDown, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Touchable } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { useAudio } from '../context/AudioContext';
import { useLanguage } from '../context/LanguageContext';
import { COLUMN, RAIL, useWideWeb } from '../web/layout';

/**
 * Reusable Audio Bar that connects to the Global Audio Context.
 * Can be dropped into any screen.
 */
export default function AudioPlayerBar({ T }) {
  const { t } = useLanguage();
  const { isPlaying, isMuted, currentTrack, isLoading, togglePlayback, toggleMute, stopPlayback } = useAudio();
  const wide = useWideWeb();
  // The rail is on the right when the page is right-to-left.
  const railRight = wide && document.documentElement.dir === 'rtl';

  // Don't show anything if no track has been interaction with yet
  if (!currentTrack && !isLoading) return null;

  return (
    <Animated.View entering={SlideInDown.springify().damping(18)} exiting={SlideOutDown.duration(220)} style={[styles.audioBarWrapper, wide && styles.wideWrapper, wide && (railRight ? { right: RAIL } : { left: RAIL })]}>
      <View style={[styles.audioBar, { backgroundColor: T.ink }, wide && styles.wideBar]}>
        <Touchable 
          onPress={togglePlayback} 
          disabled={isLoading}
          style={[styles.playBtn, { backgroundColor: T.accent }]}
        >
           {isLoading ? (
             <ActivityIndicator size="small" color="#fff" />
           ) : (
             <Ionicons name={isPlaying ? "pause" : "play"} size={16} color="#fff" />
           )}
        </Touchable>
        
        <Equalizer playing={isPlaying && !isLoading} color={T.accent} />

        <View style={{ flex: 1 }}>
           <Text style={[styles.reciter, { color: T.page, opacity: 0.6 }]} numberOfLines={1}>
             {currentTrack?.subtitle || 'Mishary Alafasy'}
           </Text>
           <Text style={[styles.playSurah, { color: T.page }]} numberOfLines={1}>
             {currentTrack?.title || t('loading_track')}
           </Text>
        </View>

        <Touchable onPress={toggleMute} style={styles.muteBtn}>
          <Ionicons 
            name={isMuted ? "volume-mute" : "volume-medium"} 
            size={18} 
            color={T.page} 
          />
        </Touchable>

        <View style={[styles.divider, { backgroundColor: T.page, opacity: 0.2 }]} />

        <Touchable onPress={stopPlayback} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel={t('close')}>
          <Ionicons name="close" size={20} color={T.page} />
        </Touchable>
      </View>
    </Animated.View>
  );
}

// Three bars that bounce while audio plays and settle when paused.
function Equalizer({ playing, color }) {
  return (
    <View style={styles.eq}>
      {[0, 1, 2].map(i => <EqBar key={i} i={i} playing={playing} color={color} />)}
    </View>
  );
}

function EqBar({ i, playing, color }) {
  const h = useSharedValue(0.3);
  useEffect(() => {
    if (playing) {
      const d = 260 + i * 90;
      h.value = withDelay(i * 80, withRepeat(withSequence(
        withTiming(1, { duration: d, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.25, { duration: d, easing: Easing.inOut(Easing.quad) }),
      ), -1, true));
    } else {
      cancelAnimation(h);
      h.value = withTiming(0.3, { duration: 200 });
    }
  }, [h, i, playing]);
  const style = useAnimatedStyle(() => ({ height: 4 + h.value * 12 }));
  return <Animated.View style={[styles.eqBar, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  eq: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 16, width: 14 },
  eqBar: { width: 3, borderRadius: 2 },
  audioBarWrapper: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 105 : 95, // Above TabBar
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    zIndex: 9991,
  },
  // Web, wide window: no tab bar below; under the content column, beside the rail.
  wideWrapper: { bottom: 24 },
  wideBar: { width: '100%', maxWidth: COLUMN - 32, alignSelf: 'center' },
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
