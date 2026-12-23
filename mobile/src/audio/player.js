// The app's sounds on top of expo-audio (expo-av is gone in Expo SDK 55):
// the audio mode, and one-off clips (a letter, a word, one verse cut out of a
// surah). The recitation player with its lock-screen controls lives in
// context/AudioContext.js.
import { Platform } from 'react-native';
import { AudioModule, RecordingPresets, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { CacheManager } from '../utils/CacheManager';

// Recitation keeps playing with the screen off, and pauses other apps' audio.
export const PLAYBACK_MODE = {
  playsInSilentMode: true,
  allowsRecording: false,
  shouldPlayInBackground: true,
  interruptionMode: 'doNotMix',
};
export const RECORDING_MODE = { ...PLAYBACK_MODE, allowsRecording: true, shouldPlayInBackground: false };

export const setPlaybackMode = () => setAudioModeAsync(PLAYBACK_MODE).catch(() => {});

/**
 * Calls onLoaded once the player can play (expo-audio has no load promise).
 * Returns the status subscription.
 */
export function whenLoaded(player, onLoaded, onStatus) {
  let loaded = false;
  const check = (s) => {
    if (!loaded && s.isLoaded) { loaded = true; onLoaded(); }
    onStatus?.(s, loaded);
  };
  const sub = player.addListener('playbackStatusUpdate', check);
  // Already loaded (cached file) before the listener was attached.
  setTimeout(() => { if (!loaded && player.isLoaded) check(player.currentStatus); }, 0);
  return sub;
}

/**
 * Plays uri once, or only [startMs, endMs] of it. onEnd(ok) fires exactly
 * once: at the end, on stop(), or when the file can't load in time (Android
 * reports no load error, hence the timeout). Returns { stop() }.
 */
export function playClip(uri, { startMs = 0, endMs = null, onEnd, loadTimeoutMs = 15000 } = {}) {
  // The downloaded copy when there is one (offline packs).
  const player = createAudioPlayer({ uri: CacheManager.resolve(uri) }, { updateInterval: endMs ? 50 : 250 });
  let done = false;
  let playing = false;
  const finish = (ok) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    sub.remove();
    try { player.pause(); player.remove(); } catch (_e) { /* already released */ }
    onEnd?.(ok);
  };
  const timer = setTimeout(() => { if (!playing) finish(false); }, loadTimeoutMs);
  const sub = whenLoaded(
    player,
    async () => {
      if (startMs > 0) await player.seekTo(startMs / 1000).catch(() => {});
      if (done) return;
      playing = true;
      player.play();
    },
    (s) => {
      if (!playing || done) return;
      if (s.didJustFinish || (endMs && s.currentTime * 1000 >= endMs)) finish(true);
    },
  );
  return { stop: () => finish(false) };
}

/**
 * A recorder outside React (expo-audio only offers a hook): the preset's
 * common options plus this platform's, as useAudioRecorder builds them.
 */
export function createRecorder({ metering = false, preset = RecordingPresets.HIGH_QUALITY } = {}) {
  const { ios, android, web, ...common } = preset;
  const platform = Platform.OS === 'ios' ? ios : Platform.OS === 'android' ? android : web;
  // AudioModule is the native module object, not an ES namespace (lint can't tell).
  // eslint-disable-next-line import/namespace
  return new AudioModule.AudioRecorder({ ...common, ...platform, isMeteringEnabled: metering });
}
