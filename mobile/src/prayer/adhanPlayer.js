// The full adhan played inside the app: to preview the reminder sound, and
// when a prayer notification is opened (iOS only plays its first phrase).
// Same recording as the Android notification (assets/sounds, CC0).
import { createAudioPlayer } from 'expo-audio';
import { setPlaybackMode, whenLoaded } from '../audio/player';

const ADHAN = require('../../assets/sounds/adhan.mp3');

/** Plays the adhan once. onEnd fires once (end or stop). Returns { stop() }. */
export async function playAdhan({ onEnd } = {}) {
  await setPlaybackMode();
  const player = createAudioPlayer(ADHAN, { updateInterval: 500 });
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    sub.remove();
    try { player.pause(); player.remove(); } catch (_e) { /* already released */ }
    onEnd?.();
  };
  const sub = whenLoaded(player, () => { if (!done) player.play(); }, (s) => { if (s.didJustFinish) finish(); });
  return { stop: finish };
}
