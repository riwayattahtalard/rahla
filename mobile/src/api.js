import * as SecureStore from 'expo-secure-store';
import { BASE_URL, BACKEND_BASE } from './config';
import { readThrough, cacheKey, tafsirFromSurah, isPersonal, storageKey } from './offline';
import { offlineStore } from './offlineStore';
import { deviceTimezone } from './utils/intl';
import { devLog } from './utils/devLog';
import { deviceName } from './utils/deviceName';
import { noteServer, isOffline } from './offline/status';
import { createOutbox, verdictFor, isUnreachable, newRequestId } from './offline/outbox';
import { withPending } from './offline/overlay';
import { readLocal, writeLocal } from './localStore';

// No request waits forever on a bad network: a call that hasn't answered in
// REQUEST_TIMEOUT_MS fails like an offline one (uploads get longer).
const REQUEST_TIMEOUT_MS = 20000;
const UPLOAD_TIMEOUT_MS = 90000;

export const timedFetch = (url, options = {}, ms = options.body instanceof FormData ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
};

const getHeaders = async () => {
  const headers = { 'Content-Type': 'application/json' };
  // Only the development tunnel (ngrok) needs this, to skip its warning page.
  if (BASE_URL.includes('ngrok')) headers['ngrok-skip-browser-warning'] = 'true';
  const token = await SecureStore.getItemAsync('userToken');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

// ── Session renewal ──────────────────────────────────────────────────────────
// Access tokens last 1h. On a 401 we exchange the stored refresh token for a
// new pair once (concurrent 401s share the same refresh) and replay the call.
// Only a refusal from the server (401/403: refresh token expired or revoked)
// ends the session; a network error, a 429 or a 5xx keeps it, and the call
// simply fails like any other offline call.

let onSessionExpired = null;
export const setOnSessionExpired = (cb) => { onSessionExpired = cb; };

export const saveTokens = async (access, refresh) => {
  tzSynced = false; // a (new) account: tell it the phone's time zone again
  await SecureStore.setItemAsync('userToken', access);
  if (refresh) await SecureStore.setItemAsync('refreshToken', refresh);
};

export const clearTokens = async () => {
  await SecureStore.deleteItemAsync('userToken');
  await SecureStore.deleteItemAsync('refreshToken');
};

const SESSION_OVER = 'session-over';

// Resolves to the new access token, or SESSION_OVER; rejects when the server
// couldn't be asked (the session is kept).
let refreshing = null;
const refreshSession = () => {
  if (!refreshing) {
    refreshing = (async () => {
      const refreshToken = await SecureStore.getItemAsync('refreshToken');
      if (!refreshToken) return SESSION_OVER;
      const renew = (token) => timedFetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: token, device_name: deviceName() }),
      });
      let res = await renew(refreshToken);
      if (res.status === 401) {
        // The refresh token changes at each renewal. If another part of the
        // app (a widget, a background task) renewed meanwhile, ours is stale:
        // try theirs before ending the session.
        const latest = await SecureStore.getItemAsync('refreshToken');
        if (latest && latest !== refreshToken) res = await renew(latest);
      }
      if (res.status === 401 || res.status === 403) return SESSION_OVER;
      if (!res.ok) throw new Error(`refresh failed (${res.status})`);
      const data = await res.json();
      await saveTokens(data.access_token, data.refresh_token);
      return data.access_token;
    })().finally(() => { setTimeout(() => { refreshing = null; }, 0); });
  }
  return refreshing;
};

// Public auth calls answer 401 for a wrong password: that is not an expired session.
const PUBLIC_AUTH = /\/auth\/(login|register|refresh|logout|forgot-password|reset-password)$/;

// Every call tells the offline banner whether our server answered.
const reach = async (url, options) => {
  try {
    const response = await timedFetch(url, options);
    noteServer(response.status < 500);
    return response;
  } catch (e) {
    noteServer(false);
    throw e;
  }
};

const apiFetch = async (url, options = {}) => {
  const response = await reach(url, options);
  if (response.status !== 401 || PUBLIC_AUTH.test(url)) return response;

  let token;
  try {
    token = await refreshSession();
  } catch (_e) {
    return response; // the server couldn't be reached to renew: keep the session
  }
  if (token === SESSION_OVER) {
    await clearTokens();
    onSessionExpired?.();
    return response;
  }
  return reach(url, { ...options, headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` } });
};

// ── Guest mode ───────────────────────────────────────────────────────────────
// Without an account (AuthContext), personal calls are not sent: the reading
// position is kept on the phone and handed to the account once one exists.
let guest = false;
export const setGuestMode = (on) => { guest = !!on; };
const GUEST_PROGRESS = 'guestQuranProgress';
// Streaks and daily goals count days in the user's time zone: the server
// learns it from the phone once per session (it used to only when the Path
// was opened, so others had their days counted in UTC).
let tzSynced = false;

// ── Request helpers ──────────────────────────────────────────────────────────
// Three shapes cover every call, so each API method is one line of intent:
//   get(path, fallback)   reads; never throws, returns `fallback` on any failure
//                         (network or HTTP error) so screens can render safely.
//   send(method, path, body)  writes; throws an Error carrying the server message.
//   fire(method, path, body)  background writes (progress, analytics); never throws.

const request = async (method, path, body, extraHeaders) => {
  const isForm = body instanceof FormData;
  const headers = { ...(await getHeaders()), ...extraHeaders };
  if (isForm) delete headers['Content-Type']; // fetch sets the multipart boundary itself
  const response = await apiFetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : (isForm ? body : JSON.stringify(body)),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error(data?.message || data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }
  return data;
};

const get = async (path, fallback = null) => {
  try {
    // Read-only content is served from the offline copy when the network is down.
    const owner = isPersonal(path) ? await currentUserId() : null;
    let { data } = await readThrough(path, () => request('GET', path), offlineStore, owner);
    // What waits in the outbox, the server doesn't know yet: shown anyway.
    if (owner) data = withPending(path, data, (await outbox())?.pending());
    // A list endpoint must give a list: never hand a screen an error object to .map().
    if (Array.isArray(fallback) && !Array.isArray(data)) return fallback;
    return data ?? fallback;
  } catch (error) {
    console.warn(`GET ${path} failed:`, error.message);
    return fallback;
  }
};

const send = (method, path, body) => request(method, path, body);

// For screens that show the message inline: { error } instead of a throw.
const sendOrError = (method, path, body) =>
  request(method, path, body).then((data) => data ?? { ok: true }, (e) => ({ error: e.message }));

const fire = async (method, path, body) => {
  try {
    await request(method, path, body);
  } catch (error) {
    devLog(`${method} ${path} failed:`, error.message);
  }
};

// Fetches a read-only answer and keeps it for offline use (Settings →
// Offline). Throws when the server can't be reached. Resolves to { data, size }.
/** A GET answer as is (no offline copy): throws with .status on failure. */
export const requestJSON = (path) => request('GET', path);

export async function fetchAndKeep(path) {
  const data = await request('GET', path);
  await offlineStore.write(await keyFor(path), data);
  return { data, size: JSON.stringify(data ?? null).length };
}

// ── Outbox ───────────────────────────────────────────────────────────────────
// What the user does while our server can't be reached is kept on the phone
// (offline/outbox.js) and sent in order when it answers again, once each
// (Idempotency-Key) and dated when it was done (X-Occurred-At). One queue
// per account: another account signing in on the phone never sends it.

/** Where the offline copy of path is kept (under the account for its own state). */
export const keyFor = async (path) => storageKey(path, isPersonal(path) ? await currentUserId() : null);

/** The signed-in account's id, read from the access token; null for none. */
export async function currentUserId() {
  const token = await SecureStore.getItemAsync('userToken').catch(() => null);
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(globalThis.atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '='))).user_id || null;
  } catch (_e) {
    return null;
  }
}

const sendQueued = async (item) => {
  try {
    await request(item.method, item.path, item.body ?? undefined, { 'Idempotency-Key': item.id, 'X-Occurred-At': item.at });
    return 'done';
  } catch (e) {
    const verdict = verdictFor(e.status);
    if (verdict === 'drop') devLog(`outbox: ${item.method} ${item.path} refused (${e.status}), dropped`);
    return verdict;
  }
};

let box = null;
let boxUser = null;
const boxListeners = new Set();
let unsubscribeBox = null;
async function outbox() {
  const uid = await currentUserId();
  if (!uid) return null;
  if (uid !== boxUser) {
    boxUser = uid;
    box = createOutbox({
      store: { load: () => readLocal(`outbox-${uid}`, []), save: (items) => writeLocal(`outbox-${uid}`, items) },
      send: sendQueued,
    });
    unsubscribeBox?.();
    unsubscribeBox = box.onChange((n) => boxListeners.forEach((l) => l(n)));
    await box.load();
    boxListeners.forEach((l) => l(box.size()));
  }
  return box;
}

/** Asks /health whether our server answers (the offline banner follows). */
export async function checkServer() {
  await reach(`${BACKEND_BASE}/health`, {}).catch(() => {});
}

/** Sends what is waiting (on reconnection, when the app comes back…). Resolves to what is left. */
export async function flushOutbox() {
  const b = await outbox();
  return b ? b.flush() : 0;
}
/** How many actions wait to be sent. */
export async function pendingCount() {
  const b = await outbox();
  return b ? b.size() : 0;
}
/** listener(n) whenever the number of waiting actions changes. */
export function onPendingChange(listener) {
  boxListeners.add(listener);
  return () => boxListeners.delete(listener);
}
/** Signing out: this account's queue is dropped from the phone. */
export async function clearOutbox() {
  const b = await outbox();
  await b?.clear();
}

/**
 * A personal write (practice, bookmarks, notes…): sent at once when the
 * server answers, queued otherwise — and queued anyway while older actions
 * wait, to keep their order. Resolves to the server's answer, or to
 * { ...whenQueued, queued: true }.
 */
async function queueable(method, path, body, whenQueued = {}, coalesce) {
  const b = await outbox();
  if (!b) return request(method, path, body); // no account: nothing to keep
  if (b.size() > 0 || isOffline()) {
    await b.add({ method, path, body, coalesce });
    b.flush().catch(() => {});
    return { ...whenQueued, queued: true };
  }
  const id = newRequestId();
  try {
    return await request(method, path, body, { 'Idempotency-Key': id });
  } catch (e) {
    if (!isUnreachable(e)) throw e;
    await b.add({ id, method, path, body, coalesce }); // it may have arrived: the id keeps it single
    return { ...whenQueued, queued: true };
  }
}

// Background writes: queued like the others, never throw.
const quietly = (method, path, body, coalesce) =>
  queueable(method, path, body, {}, coalesce).catch((e) => devLog(`${method} ${path} failed:`, e.message));

export const api = {
  // ── Azkar ──
  getAzkar: async () => {
    const data = await get('/azkar');
    return data || { categories: [], streak: { current_streak: 0 } };
  },
  // Closes a session of adhkar; the server records it for goals, badges and circles.
  completeAzkar: async (categoryId) => {
    if (guest) return; // no account: nothing to count
    await queueable('POST', '/azkar/complete', { category_id: categoryId ? String(categoryId) : '' });
  },
  // Queued offline: { queued: true } (the screen keeps what it shows).
  toggleFavorite: (azkarId) => queueable('POST', '/azkar/favorite', { azkar_id: azkarId }),
  getFavorites: () => get('/azkar/favorites', []),
  updateProgress: async (azkarId, index) => {
    if (!guest) await quietly('POST', '/azkar/progress', { azkar_id: azkarId, index }, `azkar-progress:${azkarId}`);
  },

  // ── Stories of the prophets (public, kept offline) ──
  getStories: (lang = 'en') => get(`/stories?lang=${lang}`, []),
  getStory: (slug, lang = 'en', reciterId = 1) => get(`/stories/${encodeURIComponent(slug)}?lang=${lang}&reciter_id=${reciterId}`, null),

  // ── Profile ──
  getProfile: () => get('/auth/profile'),
  // Email confirmation: a new code by email, then the code entered.
  sendVerificationCode: () => send('POST', '/auth/email/send-code'),
  verifyEmail: (code) => send('POST', '/auth/email/verify', { code }),
  // Returns { error } instead of throwing: the settings form shows it inline.
  updateLocation: (city, country) =>
    send('POST', '/auth/location', { city, country }).catch((e) => ({ error: e.message })),

  // ── Quran ──
  getSurahs: () => get('/quran/surahs', []),
  getAyahs: (number, lang = 'en', reciterId = 1) => get(`/quran/surahs/${number}?lang=${lang}&reciter_id=${reciterId}`, []),
  getJuzList: () => get('/quran/juz', []),
  getJuzContent: (number, lang = 'en', reciterId = 1) => get(`/quran/juz/${number}?lang=${lang}&reciter_id=${reciterId}`, []),
  toggleBookmark: (type, id) => queueable('POST', '/quran/bookmark', { type, id }),
  getBookmarks: async () => (guest ? [] : get('/quran/bookmarks', [])),
  // Personal notes on verses; an empty note deletes it.
  getNotes: async () => (guest ? [] : get('/quran/notes', [])),
  setNote: (surah, ayah, note) => queueable('PUT', `/quran/notes/${surah}/${ayah}`, { note }, {}, `note:${surah}:${ayah}`),
  getQuranProgress: async () => (guest
    ? JSON.parse((await SecureStore.getItemAsync(GUEST_PROGRESS).catch(() => null)) || 'null')
    : get('/quran/progress')),
  updateQuranProgress: (surahNum, ayahNum, juzNum = 0, audioPos = 0) => {
    const body = { surah_number: surahNum, ayah_number: ayahNum, juz_number: juzNum, audio_position: Math.round(audioPos) };
    return guest
      ? SecureStore.setItemAsync(GUEST_PROGRESS, JSON.stringify(body)).catch(() => {})
      : quietly('POST', '/quran/progress', body, 'quran-progress');
  },
  /** After signing in from guest mode: the account takes over the reading position. */
  adoptGuestProgress: async () => {
    const saved = JSON.parse((await SecureStore.getItemAsync(GUEST_PROGRESS).catch(() => null)) || 'null');
    if (!saved) return;
    await quietly('POST', '/quran/progress', saved, 'quran-progress');
    await SecureStore.deleteItemAsync(GUEST_PROGRESS).catch(() => {});
  },

  // ── Audio ──
  getAudioMetadata: async (type, id, reciterId = 0) => {
    const data = await get(`/audio/${type}/${id}${reciterId > 0 ? `?reciter_id=${reciterId}` : ''}`);
    // Uploaded files are served by the backend under a relative path.
    if (data?.file_url?.startsWith('/')) data.file_url = `${BACKEND_BASE}${data.file_url}`;
    return data;
  },
  getReciters: () => get('/audio/reciters', []),
  // Hadiths (published collections only; none until a source is chosen and reviewed).
  getHadithCollections: () => get('/hadiths/collections', []),
  getHadithCollection: (slug, lang, page = 1) => get(`/hadiths/collections/${encodeURIComponent(slug)}?lang=${lang}&page=${page}`, null),
  getHadithToday: (lang) => get(`/hadiths/today?lang=${lang}`, null),
  searchHadiths: (q, lang) => get(`/hadiths/search?q=${encodeURIComponent(q)}&lang=${lang}`, []),
  // Tajweed colours of a surah: { "<ayah>": [[rule, start, end], ...] }.
  getTajweed: (surah) => get(`/quran/tajweed/${surah}`, null),

  // ── Auth ── (these throw: the forms display the server message)
  login: (email, password) => send('POST', '/auth/login', { email: email.trim(), password, device_name: deviceName() }),
  register: (email, password, fullName) =>
    send('POST', '/auth/register', { email: email.trim(), password, full_name: fullName, device_name: deviceName() }),
  socialAuth: (provider, idToken) => send('POST', '/auth/social', { provider, id_token: idToken, device_name: deviceName() }),
  // Closes this device's session on the server. Never throws: signing out
  // on the phone doesn't wait for the network.
  logout: async () => {
    const refreshToken = await SecureStore.getItemAsync('refreshToken').catch(() => null);
    if (!refreshToken) return;
    await timedFetch(`${BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    }, 5000).catch(() => {});
  },
  // Signed-in devices: [{ id, device_name, created_at, last_used_at, current }].
  getSessions: () => send('GET', '/auth/sessions'),
  revokeSession: (id) => send('DELETE', `/auth/sessions/${id}`),
  forgotPassword: (email) => send('POST', '/auth/forgot-password', { email: email.trim() }).then(() => true),
  resetPassword: (email, token, newPassword) =>
    send('POST', '/auth/reset-password', { email: email.trim(), token: token.trim(), new_password: newPassword }),
  // Signs the account out on every device, this one included.
  revokeSessions: () => send('POST', '/auth/sessions/revoke'),
  deleteAccount: (password) =>
    send('DELETE', '/auth/account', { password }).then(() => ({ ok: true }), (e) => ({ error: e.message })),

  // ── Analytics ── (failures must never block the user)
  logEvent: async (eventType, entityType, entityID, metadata = {}) => {
    if (guest) return; // no account, no activity history
    await quietly('POST', '/analytics/log', { event_type: eventType, entity_type: entityType, entity_id: entityID, metadata });
  },
  getUserJourney: () => get('/analytics/journey'),
  getPublicJourney: (userID) => get(`/analytics/journey/${userID}`),
  updatePrivacy: (isPublic) => fire('POST', '/analytics/privacy', { public: isPublic }),
  getMonthlyRecap: (month) => get(`/analytics/recap/${month}`),
  getAudioStats: () => get('/analytics/audio'),

  // ── Goals ──
  getGoals: () => get('/goals', []),
  setGoal: (type, target, freq) => quietly('POST', '/goals', { goal_type: type, target_value: target, frequency: freq }),

  // lang: the translation searched and shown for verses.
  globalSearch: (query, lang = 'en') => get(`/search?q=${encodeURIComponent(query)}&lang=${lang}`, []),

  // ── Circles ──
  getCircles: () => get('/circles', []),
  createCircle: (name, description) => send('POST', '/circles', { name, description }),
  joinCircle: (inviteCode) => send('POST', '/circles/join', { invite_code: inviteCode }).then(() => true),
  getCircleDetails: (id) => get(`/circles/${id}`),
  getCircleAnalytics: (id) => get(`/circles/${id}/analytics`),
  getCircleActivities: (id) => get(`/circles/${id}/activities`, []),
  leaveCircle: (id) => send('DELETE', `/circles/${id}/leave`).then(() => true),
  getCircleGoals: (id) => get(`/circles/${id}/goals`, []),
  setCircleGoal: (circleID, goalType, target, frequency) =>
    send('POST', `/circles/${circleID}/goals`, { goal_type: goalType, target_value: target, frequency }).then(() => true),
  getCircleReflections: (id) => get(`/circles/${id}/reflections`, []),
  addCircleReflection: (id, content) => send('POST', `/circles/${id}/reflections`, { content }).then(() => true),
  setCircleTheme: (id, theme) => send('PUT', `/circles/${id}/theme`, { theme }).then(() => true),
  // Moderation: what members write can be reported, deleted (author / owner)
  // and its author blocked; the owner can remove a member.
  reportReflection: (circleId, reflectionId, reason = '') =>
    send('POST', `/circles/${circleId}/reflections/${reflectionId}/report`, { reason }),
  deleteReflection: (circleId, reflectionId) => send('DELETE', `/circles/${circleId}/reflections/${reflectionId}`),
  removeCircleMember: (circleId, userId) => send('DELETE', `/circles/${circleId}/members/${userId}`),
  getBlockedUsers: () => get('/blocks', []),
  blockUser: (userId) => send('POST', '/blocks', { user_id: userId }),
  unblockUser: (userId) => send('DELETE', `/blocks/${userId}`),

  // ── Garden & compass ──
  getGardenState: () => get('/garden'),
  getCompassGuidance: (mood) => send('POST', '/compass', { mood }).catch(() => []),

  // ── Transcendence ── (the Ummah pulse is fed by the server from recorded activity)
  getHabits: () => get('/transcendence/habits', []),
  addHabit: (habit) => send('POST', '/transcendence/habits', habit),
  logHabit: (habitId, value = 1) => quietly('POST', '/transcendence/habits/log', { habit_id: habitId, value }),
  getTafsir: async (surah, ayah, lang = 'en') => {
    const one = await get(`/transcendence/tafsir/${surah}/${ayah}?lang=${lang}`);
    if (one) return one;
    // Offline: the surah downloaded in Settings → Offline.
    const whole = await offlineStore.read(cacheKey(`/quran/tafsir/${surah}?lang=${lang}`));
    const fromPack = tafsirFromSurah(whole, ayah);
    return fromPack ? { ...fromPack, surah_number: surah } : { error: true };
  },
  getPulseStats: async () => (await get('/transcendence/pulse')) || {},

  // ── Alphabet ──
  getAlphabetLessons: () => get('/alphabet/lessons', []),
  getAlphabetExercises: (lessonId) => get(`/alphabet/lessons/${lessonId}/exercises`, []),
  submitAlphabetAttempt: (exerciseId, isCorrect, timeSpentMs, score = 0) =>
    quietly('POST', `/alphabet/exercises/${exerciseId}/attempt`, { is_correct: isCorrect, score, time_spent_ms: timeSpentMs }),

  // ── Server speech recognition (self-hosted Quran ASR) ───────────
  getRecitationStatus: () => get('/recitation/status'),
  transcribeRecitation: (uri) => {
    const form = new FormData();
    form.append('file', { uri, name: 'recitation.m4a', type: 'audio/m4a' });
    return sendOrError('POST', '/recitation/transcribe', form);
  },

  getWords: async (surah, ayah) => {
    const words = await get(`/quran/words/${surah}/${ayah}`, []);
    if (words.length) return words;
    // Offline: the surah downloaded in Settings → Offline.
    const whole = await offlineStore.read(cacheKey(`/quran/words/${surah}`));
    return (Array.isArray(whole) && whole[ayah - 1]) || [];
  },

  // ── Circle assignments (teacher mode) ───────────────────────────
  getAssignments: (circleId) => get(`/circles/${circleId}/assignments`),
  assignLesson: (circleId, lessonId, dueDate, note) =>
    sendOrError('POST', `/circles/${circleId}/assignments`, { lesson_id: lessonId, due_date: dueDate || '', note: note || '' }),
  removeAssignment: (circleId, id) => sendOrError('DELETE', `/circles/${circleId}/assignments/${id}`),
  getAssignmentReport: (circleId, id) => get(`/circles/${circleId}/assignments/${id}/report`),

  // ── Shared khatm in a circle (30 juz split between members) ────
  getCircleKhatms: (circleId) => get(`/circles/${circleId}/khatms`, []),
  createCircleKhatm: (circleId, title) => sendOrError('POST', `/circles/${circleId}/khatms`, { title: title || '' }),
  deleteCircleKhatm: (circleId, id) => sendOrError('DELETE', `/circles/${circleId}/khatms/${id}`),
  claimJuz: (circleId, id, juz, take = true) => sendOrError(take ? 'POST' : 'DELETE', `/circles/${circleId}/khatms/${id}/juz/${juz}/claim`),
  markJuzRead: (circleId, id, juz, done = true) => sendOrError(done ? 'POST' : 'DELETE', `/circles/${circleId}/khatms/${id}/juz/${juz}/done`),

  // ── Ramadan season (public): the country's month starts and zakat
  // al-fitr, and the team's announcements (shown as notifications).
  getSeasonCalendar: (country) => get(`/season/calendar?country=${encodeURIComponent(country || '')}`, null),
  getAnnouncements: (country, lang, after) =>
    get(`/announcements?country=${encodeURIComponent(country || '')}&lang=${lang || ''}&after=${after || 0}`, []),

  // ── Mushaf pages & khatm ────────────────────────────────────────
  getPage: (page, lang = 'en', reciterId = 1) => get(`/quran/pages/${page}?lang=${lang}&reciter_id=${reciterId}`, []),
  getKhatm: () => get('/khatm'),
  // startDate: 'YYYY-MM-DD' to begin later (the 1st of Ramadan), else today.
  startKhatm: (days, startDate) => sendOrError('POST', '/khatm', startDate ? { days, start_date: startDate } : { days }),
  // Queued offline: { queued: true } (the screen ticks the day itself).
  markKhatmDay: (day, done = true) =>
    queueable(done ? 'POST' : 'DELETE', `/khatm/days/${day}`).then((d) => d ?? { ok: true }, (e) => ({ error: e.message })),
  abandonKhatm: () => sendOrError('DELETE', '/khatm'),

  // ── Quran learning ──────────────────────────────────────────────
  getLearnCourses: () => get('/learn/courses', []),
  getLearnLessons: (courseId) => get(`/learn/courses/${courseId}/lessons`, []),
  getReviewQueue: (limit = 20) => get(`/learn/review?limit=${limit}`),
  // session: { lesson_id?, mode, ayahs: [{ surah_number, ayah_number, score, word_results, transcript }] }
  // Queued offline: { queued: true } (the screen scores it on the phone).
  submitLearnSession: (session) =>
    queueable('POST', '/learn/sessions', session).then((d) => d ?? { ok: true }, (e) => ({ error: e.message })),

  // ── Kids mode (Noorani Qaida) ── the signed-in user is the parent
  // Country / city lists for the location pickers (our own API, public).
  getCountries: () => get('/geo/countries', null),
  getCities: (country) => get(`/geo/cities?country=${encodeURIComponent(country)}`, null),
  getKidsCurriculum: () => get('/kids/curriculum', []),
  getKids: () => get('/kids', []),
  createKid: (name, avatar) => send('POST', '/kids', { name, avatar }),
  updateKid: (id, name, avatar) => send('PUT', `/kids/${id}`, { name, avatar }),
  deleteKid: (id) => send('DELETE', `/kids/${id}`),
  getKidProgress: (id) => get(`/kids/${id}/progress`, []),
  // Queued offline: the stars are those the server gives (domain.StarsFor).
  completeKidLesson: (id, lessonKey, mistakes) =>
    queueable('POST', `/kids/${id}/lessons/${lessonKey}`, { mistakes }, { progress: { stars: mistakes <= 0 ? 3 : mistakes <= 2 ? 2 : 1 } }),

  // ── The Path (gamification) ──
  getLearnPath: () => get('/learn/path'),
  getMistakes: (limit = 10) => get(`/learn/mistakes?limit=${limit}`, []),
  getProgress: () => get('/progress'),
  updateProgressSettings: (settings) => send('PUT', '/progress/settings', settings),
  syncTimezone: async () => {
    if (guest || tzSynced) return;
    const tz = deviceTimezone();
    if (!tz) return;
    try {
      await send('PUT', '/progress/settings', { timezone: tz });
      tzSynced = true;
    } catch (_e) { /* retried next time */ }
  },
  claimQuest: (key) => send('POST', `/progress/quests/${key}/claim`),
  getLeagues: () => get('/progress/leagues', []),

  // ── Account ──
  // Everything the server stores about the user (GDPR access / portability).
  exportMyData: () => send('GET', '/account/export'),
  // Teacher view of a circle; null for non-owners (403).
  getClassProgress: (circleId) => get(`/circles/${circleId}/class`, null),
};
