// How kids mode speaks an item: the recorded letter when there is one,
// otherwise the phone's own Arabic text-to-speech (free, offline, no account).
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import { BACKEND_BASE } from '../config';

let current = null;

export async function stopVoice() {
  Speech.stop();
  const sound = current;
  current = null;
  try {
    await sound?.stopAsync();
    await sound?.unloadAsync();
  } catch (_e) {
    // already unloaded
  }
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
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
      const { sound } = await Audio.Sound.createAsync({ uri: `${BACKEND_BASE}${item.audio}` }, { shouldPlay: true });
      current = sound;
      sound.setOnPlaybackStatusUpdate((s) => {
        if (s.isLoaded && s.didJustFinish) sound.unloadAsync().catch(() => {});
      });
      return;
    } catch (_e) {
      // offline or missing file: fall back to the synthetic voice
    }
  }
  speak(item.say || item.text);
}

// Instructions are spoken too: a young child can't read them.
const HINT_LANGUAGES = { en: 'en-US', fr: 'fr-FR', ar: 'ar' };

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
    language: HINT_LANGUAGES[lang] || 'en-US',
    rate: 0.95,
    onDone: done,
    onStopped: done,
    onError: done,
  });
}
