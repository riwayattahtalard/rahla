// The two sounds of a story chapter: its narration (a recording when the
// admin uploaded one, otherwise the phone's own voice, like kids mode) and
// the recitation of its Quran passage by the user's reciter. Each returns a
// controller with stop(); the screen keeps at most one playing.
import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { playClip, setPlaybackMode, whenLoaded } from '../audio/player';
import { BACKEND_BASE } from '../config';

/** A media path from the API as a full URL (uploads are relative). */
export const mediaUrl = (u) => (!u ? null : u.startsWith('/') ? `${BACKEND_BASE}${u}` : u);

const VOICES = { en: 'en-US', fr: 'fr-FR', ar: 'ar' };

function speak(text, lang, onEnd) {
  let ended = false;
  const end = (ok) => { if (!ended) { ended = true; onEnd?.(ok); } };
  Speech.stop();
  Speech.speak(text, {
    language: VOICES[lang] || 'en-US',
    rate: lang === 'ar' ? 0.85 : 0.95,
    onDone: () => end(true),
    onStopped: () => end(false),
    onError: () => end(false),
  });
  return { stop: () => { end(false); Speech.stop(); } };
}

/**
 * Reads the chapter aloud. onEnd(ok) fires once: at the end, on stop(), or
 * on failure. A recording that can't load falls back to the phone's voice.
 */
export async function narrate({ text, lang, audioUrl, onEnd }) {
  await setPlaybackMode();
  let ended = false;
  const end = (ok) => { if (!ended) { ended = true; onEnd?.(ok); } };
  const url = mediaUrl(audioUrl);
  if (!url) return speak(text, lang, end);
  let stopped = false;
  let current = playClip(url, {
    loadTimeoutMs: 6000,
    onEnd: (ok) => {
      if (stopped) return;
      if (ok) end(true);
      else current = speak(text, lang, end); // offline or missing file
    },
  });
  return {
    stop: () => {
      stopped = true;
      current.stop();
      end(false);
    },
  };
}

/**
 * Recites a chapter's passage in one go from the full-surah file: from the
 * first timed verse to the end of the last. onPosition(ms) follows the
 * playback (to highlight the verse); onEnd(ok) fires once.
 */
export async function recitePassage({ url, timeline, onPosition, onEnd, loadTimeoutMs = 20000 }) {
  if (!url || !timeline.length) {
    onEnd?.(false);
    return { stop: () => {} };
  }
  await setPlaybackMode();
  const startMs = timeline[0].start;
  const endMs = timeline[timeline.length - 1].end;
  const player = createAudioPlayer({ uri: url }, { updateInterval: 200 });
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
      await player.seekTo(startMs / 1000).catch(() => {});
      if (done) return;
      playing = true;
      player.play();
    },
    (s) => {
      if (!playing || done) return;
      const ms = s.currentTime * 1000;
      onPosition?.(ms);
      if (s.didJustFinish || ms >= endMs) finish(true);
    },
  );
  return { stop: () => finish(false) };
}
