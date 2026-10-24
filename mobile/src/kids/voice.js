// How kids mode speaks an item: the recorded letter when there is one,
// otherwise the phone's own Arabic text-to-speech (free, offline, no account).
import { playClip, setPlaybackMode } from '../audio/player';
import * as Speech from 'expo-speech';
import { BACKEND_BASE } from '../config';

let current = null;

export async function stopVoice() {
  Speech.stop();
  const clip = current;
  current = null;
  clip?.stop();
}

function speak(text) {
  // Slower than normal speech: children are learning each sound.
  Speech.speak(text, { language: 'ar', rate: 0.7, pitch: 1.05 });
}

/** Plays one curriculum item. Never throws: a silent card is better than a crash. */
export async function playItem(item) {
  if (!item) return;
  await stopVoice();
  if (item.audio) {
    await setPlaybackMode();
    // Offline or missing file (not loaded within a few seconds): the synthetic voice instead.
    const clip = playClip(`${BACKEND_BASE}${item.audio}`, {
      loadTimeoutMs: 4000,
      onEnd: (ok) => { if (!ok && current === clip) { current = null; speak(item.say || item.text); } },
    });
    current = clip;
    return;
  }
  speak(item.say || item.text);
}

// Instructions are spoken too: a young child can't read them.
// Bare codes: Android's `new Locale("en-US")` is not a language and falls
// back to the phone's own (see stories/speech.js).
const HINT_LANGUAGES = { en: 'en', fr: 'fr', ar: 'ar' };

/** Speaks an instruction in the app language, then calls onDone. */
// onDone fires exactly once: when the hint ends, is interrupted (the child
// tapped a card), fails, or after a few seconds on phones without that voice.
export function sayHint(text, lang, onDone) {
  let called = false;
  const done = () => {
    if (called) return;
    called = true;
    clearTimeout(fallback);
    onDone?.();
  };
  const fallback = setTimeout(done, 5000);
  Speech.stop();
  Speech.speak(text, {
    language: HINT_LANGUAGES[lang] || 'en',
    rate: 0.95,
    onDone: done,
    onStopped: done,
    onError: done,
  });
}
