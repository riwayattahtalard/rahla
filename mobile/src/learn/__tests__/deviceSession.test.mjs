// Run: node --test src/learn/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startDeviceSession } from '../deviceSession.js';

// A fake expo-speech-recognition module. `endsOnStop: false` imitates the
// phones that never send "end" (the bug: stuck on "Listening… tap to stop").
function fakeSpeech({ endsOnStop = true, startThrows = false } = {}) {
  const listeners = {};
  const calls = [];
  return {
    calls,
    emit: (name, ev) => (listeners[name] || []).slice().forEach((f) => f(ev)),
    addListener(name, f) {
      (listeners[name] ||= []).push(f);
      return { remove: () => { listeners[name] = listeners[name].filter((g) => g !== f); } };
    },
    start() { calls.push('start'); if (startThrows) throw new Error('no recogniser'); },
    stop() { calls.push('stop'); if (endsOnStop) this.emit('end'); },
    abort() { calls.push('abort'); },
    listenerCount: () => Object.values(listeners).reduce((n, l) => n + l.length, 0),
  };
}

// Manual timers so the watchdog can be triggered deterministically.
function manualTimers() {
  let pending = null;
  return {
    setTimer: (f) => { pending = f; return 1; },
    clearTimer: () => { pending = null; },
    fire: () => { const f = pending; pending = null; f?.(); },
  };
}

test('normal phone: stop ends the session with the transcript', () => {
  const speech = fakeSpeech();
  const ended = [];
  const s = startDeviceSession(speech, { onEnd: (t) => ended.push(t) });
  speech.emit('result', { isFinal: true, results: [{ transcript: 'قل هو' }] });
  speech.emit('result', { isFinal: false, results: [{ transcript: 'الله أحد' }] });
  s.stop();
  assert.deepEqual(ended, ['قل هو الله أحد']);
  assert.equal(speech.listenerCount(), 0, 'listeners released');
});

test('phone that never sends "end": the watchdog closes the session after stop', () => {
  const speech = fakeSpeech({ endsOnStop: false });
  const timers = manualTimers();
  const ended = [];
  const s = startDeviceSession(speech, { onEnd: (t) => ended.push(t) }, timers);
  speech.emit('result', { isFinal: false, results: [{ transcript: 'بسم الله' }] });
  s.stop();
  assert.deepEqual(ended, [], 'still waiting for the phone');
  timers.fire();
  assert.deepEqual(ended, ['بسم الله']);
  assert.ok(speech.calls.includes('abort'));
  s.stop(); // a second tap does nothing
  assert.equal(ended.length, 1);
});

test('recogniser error: reported and the session ends at once', () => {
  const speech = fakeSpeech({ endsOnStop: false });
  const errors = [];
  const ended = [];
  startDeviceSession(speech, { onError: (e) => errors.push(e.code), onEnd: (t) => ended.push(t) });
  speech.emit('error', { error: 'language-not-supported', message: 'Arabic is not installed' });
  assert.deepEqual(errors, ['language-not-supported']);
  assert.deepEqual(ended, ['']);
  speech.emit('end'); // a late "end" doesn't end it twice
  assert.equal(ended.length, 1);
});

test('silence is not an error', () => {
  const speech = fakeSpeech();
  const errors = [];
  const s = startDeviceSession(speech, { onError: (e) => errors.push(e.code), onEnd: () => {} });
  speech.emit('error', { error: 'no-speech' });
  s.stop();
  assert.deepEqual(errors, []);
});

test('start failure ends the session with an error instead of hanging', () => {
  const speech = fakeSpeech({ startThrows: true });
  const errors = [];
  const ended = [];
  startDeviceSession(speech, { onError: (e) => errors.push(e.code), onEnd: (t) => ended.push(t) });
  assert.deepEqual(errors, ['start']);
  assert.deepEqual(ended, ['']);
});

test('abort (leaving the screen) never calls onEnd', () => {
  const speech = fakeSpeech();
  const ended = [];
  const s = startDeviceSession(speech, { onEnd: (t) => ended.push(t) });
  s.abort();
  speech.emit('end');
  assert.deepEqual(ended, []);
});

test('live feedback: status and microphone level reach the screen', () => {
  const speech = fakeSpeech();
  const statuses = [];
  const levels = [];
  let started = null;
  speech.start = (opts) => { started = opts; };
  startDeviceSession(speech, { continuous: false, onStatus: (s) => statuses.push(s), onVolume: (v) => levels.push(v), onEnd: () => {} });
  assert.equal(started.continuous, false, 'continuous is chosen by the caller (Android 12-)');
  assert.equal(started.volumeChangeEventOptions.enabled, true);
  speech.emit('audiostart', {});
  speech.emit('volumechange', { value: 6.5 });
  speech.emit('speechstart');
  speech.emit('volumechange', {});
  assert.deepEqual(statuses, ['starting', 'listening', 'speech']);
  assert.deepEqual(levels, [6.5, -2]);
});

test('android mode: recognition restarts after each pause until stop, keeping the words', () => {
  const speech = fakeSpeech();
  let starts = 0;
  speech.start = () => { starts++; };
  const ended = [];
  const s = startDeviceSession(speech, { continuous: false, restartOnEnd: true, onEnd: (t) => ended.push(t) });
  speech.emit('result', { isFinal: true, results: [{ transcript: 'الحمد لله' }] });
  speech.emit('end'); // pause: listen again
  assert.equal(starts, 2);
  assert.deepEqual(ended, []);
  speech.emit('result', { isFinal: false, results: [{ transcript: 'رب العالمين' }] });
  s.stop();
  assert.deepEqual(ended, ['الحمد لله رب العالمين'], 'stop ends it with everything heard');
  assert.equal(starts, 2, 'no restart after stop');
});

test('android mode: silence rounds keep listening, a start failure ends cleanly', () => {
  const speech = fakeSpeech();
  let starts = 0;
  speech.start = () => { starts++; if (starts === 3) throw new Error('busy'); };
  const ended = [];
  const errors = [];
  startDeviceSession(speech, { restartOnEnd: true, onEnd: (t) => ended.push(t), onError: (e) => errors.push(e.code) });
  speech.emit('error', { error: 'no-speech' });
  speech.emit('end');
  assert.equal(starts, 2);
  speech.emit('end');
  assert.deepEqual(errors, ['start']);
  assert.deepEqual(ended, ['']);
});
