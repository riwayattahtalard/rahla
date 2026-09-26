// Recitation engines. Screens only talk to this interface, so a Quran-trained
// server model (e.g. a Whisper fine-tuned on recitation) can replace on-device
// recognition later without touching the UI:
//
//   engine.isAvailable            → boolean
//   engine.requestPermission()    → Promise<boolean>
//   engine.start({ expectedText, onTranscript(text, { final }), onError(err), onEnd(text) })
//                                 → { stop(), abort() }
import { contextualWords } from './alignment';

let Speech = null;
try {
  // Native module is absent in Expo Go; require lazily so the app still starts.
  Speech = require('expo-speech-recognition').ExpoSpeechRecognitionModule;
} catch (e) {
  Speech = null;
}

const deviceEngine = {
  id: 'device',
  isAvailable: !!Speech,

  async requestPermission() {
    if (!Speech) return false;
    const res = await Speech.requestPermissionsAsync();
    return !!res?.granted;
  },

  start({ expectedText, onTranscript, onError, onEnd }) {
    if (!Speech) {
      onError?.({ code: 'unavailable', message: 'Speech recognition needs a development build (not Expo Go).' });
      return { stop() {}, abort() {} };
    }

    // Android (continuous mode) delivers one final result per spoken segment;
    // iOS delivers a growing transcript. Committing finals and appending the
    // current interim text handles both.
    let committed = '';
    let latest = '';
    let finished = false;
    const subs = [];
    const cleanup = () => { subs.forEach(s => s.remove()); subs.length = 0; };

    subs.push(Speech.addListener('result', (ev) => {
      const text = ev?.results?.[0]?.transcript || '';
      if (ev.isFinal) {
        committed = `${committed} ${text}`.trim();
        latest = committed;
      } else {
        latest = `${committed} ${text}`.trim();
      }
      onTranscript?.(latest, { final: ev.isFinal });
    }));
    subs.push(Speech.addListener('error', (ev) => {
      // "no-speech"/"nomatch" just mean silence; report them as an empty result.
      if (ev?.error === 'no-speech' || ev?.error === 'nomatch' || ev?.error === 'aborted') return;
      onError?.({ code: ev?.error || 'error', message: ev?.message || String(ev?.error) });
    }));
    subs.push(Speech.addListener('end', () => {
      if (finished) return;
      finished = true;
      cleanup();
      onEnd?.(latest);
    }));

    Speech.start({
      lang: 'ar-SA',
      interimResults: true,
      continuous: true,
      maxAlternatives: 1,
      addsPunctuation: false,
      // Bias the recogniser towards the words of this ayah.
      contextualStrings: contextualWords(expectedText).slice(0, 100),
    });

    return {
      stop() { Speech.stop(); },
      abort() { finished = true; cleanup(); Speech.abort(); },
    };
  },
};

export function getRecitationEngine() {
  return deviceEngine;
}
