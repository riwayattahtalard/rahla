import * as SecureStore from 'expo-secure-store';
import { BASE_URL, BACKEND_BASE } from './config';
import { readThrough } from './offline';
import { offlineStore } from './offlineStore';
import { deviceTimezone } from './utils/intl';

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
      const res = await timedFetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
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
const PUBLIC_AUTH = /\/auth\/(login|register|refresh|forgot-password|reset-password)$/;

const apiFetch = async (url, options = {}) => {
  const response = await timedFetch(url, options);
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
  return timedFetch(url, { ...options, headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` } });
};

const handleResponse = async (response) => {
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    return { error: 'Session Expired', authError: true };
  }
  if (!response.ok) {
    return { error: data.message || data.error || 'Request failed' };
  }
  return data;
};

// ── Guest mode ───────────────────────────────────────────────────────────────
// Without an account (AuthContext), personal calls are not sent: the reading
// position is kept on the phone and handed to the account once one exists.
let guest = false;
export const setGuestMode = (on) => { guest = !!on; };
// Streaks and daily goals count days in the user's time zone: the server
// learns it from the phone once per session (it used to only when the Path
// was opened, so others had their days counted in UTC).
let tzSynced = false;
const GUEST_PROGRESS = 'guestQuranProgress';

// ── Request helpers ──────────────────────────────────────────────────────────
// Three shapes cover every call, so each API method is one line of intent:
//   get(path, fallback)   reads; never throws, returns `fallback` on any failure
//                         (network or HTTP error) so screens can render safely.
//   send(method, path, body)  writes; throws an Error carrying the server message.
//   fire(method, path, body)  background writes (progress, analytics); never throws.

const request = async (method, path, body) => {
  const response = await apiFetch(`${BASE_URL}${path}`, {
    method,
    headers: await getHeaders(),
    body: body === undefined ? undefined : JSON.stringify(body),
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
    const { data } = await readThrough(path, () => request('GET', path), offlineStore);
    // A list endpoint must give a list: never hand a screen an error object to .map().
    if (Array.isArray(fallback) && !Array.isArray(data)) return fallback;
    return data ?? fallback;
  } catch (error) {
    console.warn(`GET ${path} failed:`, error.message);
    return fallback;
  }
};

const send = (method, path, body) => request(method, path, body);

const fire = async (method, path, body) => {
  try {
    await request(method, path, body);
  } catch (error) {
    console.log(`${method} ${path} failed:`, error.message);
  }
};

export const api = {
  // ── Azkar ──
  getAzkar: async () => {
    const data = await get('/azkar');
    return data || { categories: [], streak: { current_streak: 0 } };
  },
  // Closes a session of adhkar; the server records it for goals, badges and circles.
  completeAzkar: async (categoryId) => {
    if (guest) return; // no account: nothing to count
    await send('POST', '/azkar/complete', { category_id: categoryId ? String(categoryId) : '' });
  },
  toggleFavorite: (azkarId) => send('POST', '/azkar/favorite', { azkar_id: azkarId }),
  getFavorites: () => get('/azkar/favorites', []),
  updateProgress: async (azkarId, index) => {
    if (!guest) await fire('POST', '/azkar/progress', { azkar_id: azkarId, index });
  },

  // ── Profile ──
  getProfile: () => get('/auth/profile'),
  // Returns { error } instead of throwing: the settings form shows it inline.
  updateLocation: (city, country) =>
    send('POST', '/auth/location', { city, country }).catch((e) => ({ error: e.message })),

  // ── Quran ──
  getSurahs: () => get('/quran/surahs', []),
  getAyahs: (number, lang = 'en', reciterId = 1) => get(`/quran/surahs/${number}?lang=${lang}&reciter_id=${reciterId}`, []),
  getJuzList: () => get('/quran/juz', []),
  getJuzContent: (number, lang = 'en', reciterId = 1) => get(`/quran/juz/${number}?lang=${lang}&reciter_id=${reciterId}`, []),
  toggleBookmark: (type, id) => send('POST', '/quran/bookmark', { type, id }),
  getBookmarks: async () => (guest ? [] : get('/quran/bookmarks', [])),
  getQuranProgress: async () => (guest
    ? JSON.parse((await SecureStore.getItemAsync(GUEST_PROGRESS).catch(() => null)) || 'null')
    : get('/quran/progress')),
  updateQuranProgress: (surahNum, ayahNum, juzNum = 0, audioPos = 0) => {
    const body = { surah_number: surahNum, ayah_number: ayahNum, juz_number: juzNum, audio_position: Math.round(audioPos) };
    return guest
      ? SecureStore.setItemAsync(GUEST_PROGRESS, JSON.stringify(body)).catch(() => {})
      : fire('POST', '/quran/progress', body);
  },
  /** After signing in from guest mode: the account takes over the reading position. */
  adoptGuestProgress: async () => {
    const saved = JSON.parse((await SecureStore.getItemAsync(GUEST_PROGRESS).catch(() => null)) || 'null');
    if (!saved) return;
    await fire('POST', '/quran/progress', saved);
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

  // ── Auth ── (these throw: the forms display the server message)
  login: (email, password) => send('POST', '/auth/login', { email: email.trim(), password }),
  register: (email, password, fullName) => send('POST', '/auth/register', { email: email.trim(), password, full_name: fullName }),
  socialAuth: (provider, idToken) => send('POST', '/auth/social', { provider, id_token: idToken }),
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
    await fire('POST', '/analytics/log', { event_type: eventType, entity_type: entityType, entity_id: entityID, metadata });
  },
  getUserJourney: () => get('/analytics/journey'),
  getPublicJourney: (userID) => get(`/analytics/journey/${userID}`),
  updatePrivacy: (isPublic) => fire('POST', '/analytics/privacy', { public: isPublic }),
  getMonthlyRecap: (month) => get(`/analytics/recap/${month}`),
  getAudioStats: () => get('/analytics/audio'),

  // ── Goals ──
  getGoals: () => get('/goals', []),
  setGoal: (type, target, freq) => fire('POST', '/goals', { goal_type: type, target_value: target, frequency: freq }),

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
  logHabit: (habitId, value = 1) => fire('POST', '/transcendence/habits/log', { habit_id: habitId, value }),
  getTafsir: async (surah, ayah, lang = 'en') =>
    (await get(`/transcendence/tafsir/${surah}/${ayah}?lang=${lang}`)) || { error: true },
  getPulseStats: async () => (await get('/transcendence/pulse')) || {},

  // ── Alphabet ──
  getAlphabetLessons: () => get('/alphabet/lessons', []),
  getAlphabetExercises: (lessonId) => get(`/alphabet/lessons/${lessonId}/exercises`, []),
  submitAlphabetAttempt: (exerciseId, isCorrect, timeSpentMs, score = 0) =>
    fire('POST', `/alphabet/exercises/${exerciseId}/attempt`, { is_correct: isCorrect, score, time_spent_ms: timeSpentMs }),

  // ── Server speech recognition (self-hosted Quran ASR) ───────────
  getRecitationStatus: async () => {
    const response = await apiFetch(`${BASE_URL}/recitation/status`, { headers: await getHeaders() });
    return handleResponse(response);
  },

  transcribeRecitation: async (uri) => {
    const form = new FormData();
    form.append('file', { uri, name: 'recitation.m4a', type: 'audio/m4a' });
    const headers = await getHeaders();
    delete headers['Content-Type']; // fetch sets the multipart boundary itself
    const response = await apiFetch(`${BASE_URL}/recitation/transcribe`, { method: 'POST', headers, body: form });
    return handleResponse(response);
  },

  getWords: async (surah, ayah) => {
    const response = await apiFetch(`${BASE_URL}/quran/words/${surah}/${ayah}`, { headers: await getHeaders() });
    const data = await handleResponse(response);
    return Array.isArray(data) ? data : [];
  },

  // ── Circle assignments (teacher mode) ───────────────────────────
  getAssignments: async (circleId) => {
    const response = await apiFetch(`${BASE_URL}/circles/${circleId}/assignments`, { headers: await getHeaders() });
    return handleResponse(response);
  },

  assignLesson: async (circleId, lessonId, dueDate, note) => {
    const response = await apiFetch(`${BASE_URL}/circles/${circleId}/assignments`, {
      method: 'POST', headers: await getHeaders(),
      body: JSON.stringify({ lesson_id: lessonId, due_date: dueDate || '', note: note || '' }),
    });
    return handleResponse(response);
  },

  removeAssignment: async (circleId, id) => {
    const response = await apiFetch(`${BASE_URL}/circles/${circleId}/assignments/${id}`, { method: 'DELETE', headers: await getHeaders() });
    return response.status === 204 ? { ok: true } : handleResponse(response);
  },

  getAssignmentReport: async (circleId, id) => {
    const response = await apiFetch(`${BASE_URL}/circles/${circleId}/assignments/${id}/report`, { headers: await getHeaders() });
    return handleResponse(response);
  },

  // ── Mushaf pages & khatm ────────────────────────────────────────
  getPage: async (page, lang = 'en', reciterId = 1) => {
    const response = await apiFetch(`${BASE_URL}/quran/pages/${page}?lang=${lang}&reciter_id=${reciterId}`, { headers: await getHeaders() });
    const data = await handleResponse(response);
    return Array.isArray(data) ? data : [];
  },

  getKhatm: async () => {
    const response = await apiFetch(`${BASE_URL}/khatm`, { headers: await getHeaders() });
    return handleResponse(response);
  },

  startKhatm: async (days) => {
    const response = await apiFetch(`${BASE_URL}/khatm`, { method: 'POST', headers: await getHeaders(), body: JSON.stringify({ days }) });
    return handleResponse(response);
  },

  markKhatmDay: async (day, done = true) => {
    const response = await apiFetch(`${BASE_URL}/khatm/days/${day}`, { method: done ? 'POST' : 'DELETE', headers: await getHeaders() });
    return handleResponse(response);
  },

  abandonKhatm: async () => {
    const response = await apiFetch(`${BASE_URL}/khatm`, { method: 'DELETE', headers: await getHeaders() });
    return response.status === 204 ? { ok: true } : handleResponse(response);
  },

  // ── Quran learning ──────────────────────────────────────────────
  getLearnCourses: async () => {
    const response = await apiFetch(`${BASE_URL}/learn/courses`, { headers: await getHeaders() });
    const data = await handleResponse(response);
    return Array.isArray(data) ? data : [];
  },

  getLearnLessons: async (courseId) => {
    const response = await apiFetch(`${BASE_URL}/learn/courses/${courseId}/lessons`, { headers: await getHeaders() });
    const data = await handleResponse(response);
    return Array.isArray(data) ? data : [];
  },

  getReviewQueue: async (limit = 20) => {
    const response = await apiFetch(`${BASE_URL}/learn/review?limit=${limit}`, { headers: await getHeaders() });
    return handleResponse(response);
  },

  // session: { lesson_id?, mode, ayahs: [{ surah_number, ayah_number, score, word_results, transcript }] }
  submitLearnSession: async (session) => {
    const response = await apiFetch(`${BASE_URL}/learn/sessions`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify(session),
    });
    return handleResponse(response);
  },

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
  completeKidLesson: (id, lessonKey, mistakes) => send('POST', `/kids/${id}/lessons/${lessonKey}`, { mistakes }),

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
