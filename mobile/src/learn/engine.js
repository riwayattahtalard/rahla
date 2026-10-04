// Recitation engines. Screens only talk to this interface, so a Quran-trained
// server model (e.g. a Whisper fine-tuned on recitation) can replace on-device
// recognition later without touching the UI:
//
//   engine.isAvailable            → boolean
//   engine.requestPermission()    → Promise<boolean>
//   engine.start({ expectedText, onTranscript(text, { final }), onError(err), onEnd(text) })
//                                 → { stop(), abort() }
import { Platform } from 'react-native';
import { requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { createRecorder, setPlaybackMode, RECORDING_MODE } from '../audio/player';
import * as SecureStore from 'expo-secure-store';
import { contextualWords } from './alignment';
import { startDeviceSession } from './deviceSession';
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

  start({ expectedText, onTranscript, onError, onEnd, onStatus, onVolume }) {
    if (!Speech) {
      onError?.({ code: 'unavailable', message: 'Speech recognition needs a development build (not Expo Go).' });
      onEnd?.('');
      return { stop() {}, abort() {} };
    }
    // Robust session: ends even when the phone never confirms (see deviceSession.js).
    return startDeviceSession(Speech, {
      contextualStrings: contextualWords(expectedText).slice(0, 100),
      // iOS: continuous listening. Android: online recognition restarted after
      // each pause (continuous mode needs the offline Arabic pack, else it
      // silently returns nothing — see deviceSession.js).
      continuous: Platform.OS === 'ios',
      restartOnEnd: Platform.OS !== 'ios',
      onTranscript, onError, onEnd, onStatus, onVolume,
    });
  },
};

// Records on the phone, then our own API transcribes it with the self-hosted
// Quran model (asr/). More accurate on recitation; no live partial results.
const serverEngine = {
  id: 'server',
  isAvailable: true,

  async requestPermission() {
    const res = await requestRecordingPermissionsAsync();
    return !!res?.granted;
  },

  start({ onTranscript, onError, onEnd, onProcessing, onStatus, onVolume }) {
    let recording = null; // the expo-audio recorder, once recording
    let meter = null;
    let stopRequested = false;
    let done = false;
    let finishing = false;
    const end = (text) => { if (!done) { done = true; onEnd?.(text); } };
    const release = () => { clearInterval(meter); meter = null; };

    const finish = async () => {
      if (finishing) return;
      finishing = true;
      release();
      try {
        await recording.stop();
        await setPlaybackMode();
        onProcessing?.();
        const res = await api.transcribeRecitation(recording.uri);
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
        await setAudioModeAsync(RECORDING_MODE);
        onStatus?.('starting');
        // Metering feeds the live level meter (dBFS → the recogniser's -2..10 scale).
        const recorder = createRecorder({ metering: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
        recording = recorder;
        meter = setInterval(() => {
          const st = recorder.getStatus();
          // -60 dBFS (room noise) … -10 dBFS (loud voice) spans the whole meter.
          if (st.isRecording && typeof st.metering === 'number') onVolume?.(((st.metering + 60) / 50) * 12 - 2);
        }, 120);
        onStatus?.('listening');
        if (stopRequested) finish();
      } catch (e) {
        release();
        onError?.({ code: 'record', message: e.message });
        end('');
      }
    })();

    return {
      stop() { stopRequested = true; if (recording) finish(); },
      abort() {
        done = true;
        stopRequested = true;
        release();
        recording?.stop().catch(() => {}).finally(() => setPlaybackMode());
      },
    };
  },
};

export const ENGINE_PREF_KEY = 'recitationEngine'; // 'auto' | 'device' | 'server'
// Whether our own Quran model answers. Cached briefly: it used to be cached for
// the whole app session, so one check while the server was down (or the phone
// offline) kept the app on the phone's recogniser for good.
const SERVER_CHECK_TTL_MS = 30000;
let serverUp = null;
let checkedAt = 0;

export async function serverAvailable({ refresh = false } = {}) {
  if (serverUp === null || refresh || Date.now() - checkedAt > SERVER_CHECK_TTL_MS) {
    const res = await api.getRecitationStatus().catch(() => null);
    serverUp = !!res?.server_asr;
    checkedAt = Date.now();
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
