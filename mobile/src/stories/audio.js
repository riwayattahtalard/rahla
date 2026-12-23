// The two sounds of a story chapter: its narration (a recording when the
// admin uploaded one, otherwise the phone's own voice, like kids mode) and
// the recitation of its Quran passage by the user's reciter. Each returns a
// controller with stop(); the screen keeps at most one playing.
import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { playClip, setPlaybackMode, whenLoaded } from '../audio/player';
import { BACKEND_BASE } from '../config';
import { speechLanguage, hasVoiceFor, readingWasReal } from './speech';
import { CacheManager } from '../utils/CacheManager';

/** The server URL of an uploaded file (relative paths are on our API). */
export const remoteMediaUrl = (u) => (!u ? null : u.startsWith('/') ? `${BACKEND_BASE}${u}` : u);
/** What to load: the downloaded copy when there is one (offline packs), else the server URL. */
export const mediaUrl = (u) => CacheManager.resolve(remoteMediaUrl(u));

// The phone has no voice for a language: asked once per language and run.
const voiceChecks = {};
const checkVoice = (lang) => {
  voiceChecks[lang] ||= Speech.getAvailableVoicesAsync().then((v) => hasVoiceFor(v, lang), () => null);
  return voiceChecks[lang];
};

/**
 * Reads text with the phone's voice. onEnd(result): true (read to the end),
 * false (stopped), 'no-voice' (nothing to read this language with), 'error'.
 */
async function speak(text, lang, onEnd) {
  let ended = false;
  let timer = null;
  const end = (result) => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    onEnd?.(result);
  };
  const ctl = { stop: () => { end(false); Speech.stop(); } };
  if ((await checkVoice(lang)) === false) { end('no-voice'); return ctl; }
  if (ended) return ctl;
  let startedAt = 0;
  const askedAt = Date.now();
  // Nothing at all after a while: the engine is missing or stuck.
  timer = setTimeout(() => { if (!startedAt) { Speech.stop(); end('error'); } }, 10000);
  Speech.stop();
  Speech.speak(text, {
    language: speechLanguage(lang),
    rate: lang === 'ar' ? 0.85 : 0.95,
    onStart: () => { startedAt = Date.now(); },
    // "Done" at once means the voice skipped the text (wrong language, see speech.js).
    onDone: () => end(readingWasReal(Date.now() - (startedAt || askedAt), text.length) ? true : 'no-voice'),
    onStopped: () => end(false),
    onError: () => end('error'),
  });
  return ctl;
}

/**
 * Reads the chapter aloud. onEnd(result) fires once, as for speak(): true,
 * false (stopped), 'no-voice' or 'error'. A recording that can't load falls
 * back to the phone's voice.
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
    onEnd: async (ok) => {
      if (stopped) return;
      if (ok) { end(true); return; }
      current = await speak(text, lang, end); // offline or missing file
      if (stopped) current.stop();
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
  const player = createAudioPlayer({ uri: CacheManager.resolve(url) }, { updateInterval: 200 });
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
