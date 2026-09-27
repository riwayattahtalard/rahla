// One on-device speech recognition session (expo-speech-recognition), made
// robust: some phones never send the final "end" event (recogniser error,
// continuous mode unsupported, service stopped on its own), which left the
// screen stuck on "Listening… tap to stop". Pure: the Speech module and the
// timers are injected, so it is unit-tested with a fake recogniser.

export const STOP_TIMEOUT_MS = 1500;

// Silence or our own abort: not worth an error message.
const QUIET_ERRORS = new Set(['no-speech', 'nomatch', 'aborted']);

// Recogniser lifecycle, reported to the screen so the user sees what happens.
export const STATUS = {
  starting: 'starting',   // asked the phone to listen
  listening: 'listening', // the microphone is open
  speech: 'speech',       // the recogniser hears speech
  silence: 'silence',     // speech stopped
};

// Android: "continuous" recognition runs Google's offline recogniser, which
// returns EMPTY text when the Arabic language pack isn't downloaded (seen on
// a device: "Failed to get language pack … error 12", transcript ""). So on
// Android we use normal (online) recognition and restart it after each pause
// until the user taps stop: `restartOnEnd`.
export function startDeviceSession(Speech, {
  contextualStrings = [], continuous = true, restartOnEnd = false, onTranscript, onError, onEnd, onStatus, onVolume,
} = {}, {
  stopTimeoutMs = STOP_TIMEOUT_MS, setTimer = setTimeout, clearTimer = clearTimeout,
} = {}) {
  // Android (continuous mode) delivers one final result per spoken segment;
  // iOS delivers a growing transcript. Committing finals and appending the
  // current interim text handles both.
  let committed = '';
  let latest = '';
  let finished = false;
  let stopRequested = false;
  let watchdog = null;
  const subs = [];

  const release = () => {
    clearTimer(watchdog);
    subs.forEach((s) => s.remove());
    subs.length = 0;
  };
  // Ends the session exactly once, with what was heard so far.
  const done = () => {
    if (finished) return;
    finished = true;
    release();
    onEnd?.(latest);
  };
  const abortRecogniser = () => { try { Speech.abort(); } catch (_e) { /* already stopped */ } };

  subs.push(Speech.addListener('result', (ev) => {
    const text = ev?.results?.[0]?.transcript || '';
    if (ev?.isFinal) {
      committed = `${committed} ${text}`.trim();
      latest = committed;
    } else {
      latest = `${committed} ${text}`.trim();
    }
    onTranscript?.(latest, { final: !!ev?.isFinal });
  }));
  subs.push(Speech.addListener('error', (ev) => {
    if (QUIET_ERRORS.has(ev?.error)) return;
    onError?.({ code: ev?.error || 'error', message: ev?.message || String(ev?.error) });
    // Don't wait for an "end" that may never come.
    abortRecogniser();
    done();
  }));
  subs.push(Speech.addListener('end', () => {
    // A pause ended this recognition round: keep what was heard, listen again.
    if (restartOnEnd && !stopRequested && !finished) {
      committed = latest;
      onStatus?.(STATUS.listening);
      if (!begin()) done();
      return;
    }
    done();
  }));
  // Live feedback: the microphone level, and where the recogniser is.
  const on = (event, fn) => { try { subs.push(Speech.addListener(event, fn)); } catch (_e) { /* event unsupported */ } };
  on('volumechange', (ev) => onVolume?.(typeof ev?.value === 'number' ? ev.value : -2));
  on('audiostart', () => onStatus?.(STATUS.listening));
  on('start', () => onStatus?.(STATUS.listening));
  on('speechstart', () => onStatus?.(STATUS.speech));
  on('speechend', () => onStatus?.(STATUS.silence));
  onStatus?.(STATUS.starting);

  const begin = () => {
    try {
      Speech.start({
        lang: 'ar-SA',
        interimResults: true,
        continuous,
        maxAlternatives: 1,
        addsPunctuation: false,
        contextualStrings, // bias the recogniser towards the words of this ayah
        volumeChangeEventOptions: { enabled: true, intervalMillis: 120 },
      });
      return true;
    } catch (e) {
      onError?.({ code: 'start', message: e?.message || 'speech recognition failed to start' });
      return false;
    }
  };
  if (!begin()) done();

  return {
    stop() {
      if (finished) return;
      stopRequested = true;
      try { Speech.stop(); } catch (_e) { /* handled by the watchdog */ }
      // If the phone never confirms, close the session ourselves.
      clearTimer(watchdog);
      watchdog = setTimer(() => { abortRecogniser(); done(); }, stopTimeoutMs);
    },
    abort() {
      finished = true;
      release();
      abortRecogniser();
    },
  };
}
