// Recitation engines. Screens only talk to this interface, so a Quran-trained
// server model (e.g. a Whisper fine-tuned on recitation) can replace on-device
// recognition later without touching the UI:
//
//   engine.isAvailable            → boolean
//   engine.requestPermission()    → Promise<boolean>
//   engine.start({ expectedText, onTranscript(text, { final }), onError(err), onEnd(text) })
//                                 → { stop(), abort() }
import { Audio } from 'expo-av';
import * as SecureStore from 'expo-secure-store';
import { contextualWords } from './alignment';
import { api } from '../api';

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

// Records on the phone, then our own API transcribes it with the self-hosted
// Quran model (asr/). More accurate on recitation; no live partial results.
const serverEngine = {
  id: 'server',
  isAvailable: true,

  async requestPermission() {
    const res = await Audio.requestPermissionsAsync();
    return !!res?.granted;
  },

  start({ onTranscript, onError, onEnd, onProcessing }) {
    let recording = null;
    let stopRequested = false;
    let done = false;
    const end = (text) => { if (!done) { done = true; onEnd?.(text); } };

    const finish = async () => {
      try {
        await recording.stopAndUnloadAsync();
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
        onProcessing?.();
        const res = await api.transcribeRecitation(recording.getURI());
        if (!res || res.error) throw new Error(res?.error || 'transcription failed');
        onTranscript?.(res.text || '', { final: true });
        end(res.text || '');
      } catch (e) {
        onError?.({ code: 'server', message: e.message });
        end('');
      }
    };

    (async () => {
      try {
        await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
        const created = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
        recording = created.recording;
        if (stopRequested) finish();
      } catch (e) {
        onError?.({ code: 'record', message: e.message });
        end('');
      }
    })();

    return {
      stop() { stopRequested = true; if (recording) finish(); },
      abort() { done = true; stopRequested = true; recording?.stopAndUnloadAsync().catch(() => {}); },
    };
  },
};

export const ENGINE_PREF_KEY = 'recitationEngine'; // 'auto' | 'device' | 'server'
let serverUp = null; // cached per app session

export async function serverAvailable({ refresh = false } = {}) {
  if (serverUp === null || refresh) {
    const res = await api.getRecitationStatus().catch(() => null);
    serverUp = !!res?.server_asr;
  }
  return serverUp;
}

export async function getEnginePreference() {
  return (await SecureStore.getItemAsync(ENGINE_PREF_KEY).catch(() => null)) || 'auto';
}

export const setEnginePreference = (pref) => SecureStore.setItemAsync(ENGINE_PREF_KEY, pref);

/** Engine to use now, following the preference ('auto' = server when it answers). */
export async function resolveRecitationEngine() {
  const pref = await getEnginePreference();
  if (pref === 'device') return deviceEngine;
  if (await serverAvailable()) return serverEngine;
  return deviceEngine;
}

export function getRecitationEngine() {
  return deviceEngine;
}
