import * as SecureStore from 'expo-secure-store';
import { BASE_URL, BACKEND_BASE } from './config';

const getHeaders = async () => {
  const headers = { 
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true' // Bypasses the Ngrok warning HTML screen
  };
  const token = await SecureStore.getItemAsync('userToken');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

// ── Session renewal ──────────────────────────────────────────────────────────
// Access tokens last 24h. On a 401 we exchange the stored refresh token for a
// new pair once (concurrent 401s share the same refresh) and replay the call.
// If that fails the session is really over: AuthContext is told to log out.

let onSessionExpired = null;
export const setOnSessionExpired = (cb) => { onSessionExpired = cb; };

export const saveTokens = async (access, refresh) => {
  await SecureStore.setItemAsync('userToken', access);
  if (refresh) await SecureStore.setItemAsync('refreshToken', refresh);
};

export const clearTokens = async () => {
  await SecureStore.deleteItemAsync('userToken');
  await SecureStore.deleteItemAsync('refreshToken');
};

let refreshing = null;
const refreshSession = () => {
  if (!refreshing) {
    refreshing = (async () => {
      const refreshToken = await SecureStore.getItemAsync('refreshToken');
      if (!refreshToken) return null;
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      await saveTokens(data.access_token, data.refresh_token);
      return data.access_token;
    })()
      .catch(() => null)
      .finally(() => { setTimeout(() => { refreshing = null; }, 0); });
  }
  return refreshing;
};

const apiFetch = async (url, options = {}) => {
  const response = await fetch(url, options);
  if (response.status !== 401 || url.includes('/auth/')) return response;

  const token = await refreshSession();
  if (!token) {
    await clearTokens();
    onSessionExpired?.();
    return response;
  }
  return fetch(url, { ...options, headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` } });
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

export const api = {
  getAzkar: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/azkar`, { headers: await getHeaders() });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error fetching azkar:', error);
      return { categories: [], streak: { current_streak: 0 } };
    }
  },

  completeAzkar: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/azkar/complete`, {
        method: 'POST',
        headers: await getHeaders(),
      });
      return await response.json();
    } catch (error) {
      console.error('Error completing azkar:', error);
      throw error;
    }
  },
  toggleFavorite: async (azkarId) => {
    try {
      const response = await apiFetch(`${BASE_URL}/azkar/favorite`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ azkar_id: azkarId }),
      });
      return await response.json();
    } catch (error) {
      console.error('Error toggling favorite:', error);
      throw error;
    }
  },

  getFavorites: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/azkar/favorites`, { headers: await getHeaders() });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error fetching favorites:', error);
      return [];
    }
  },

  updateProgress: async (azkarId, index) => {
    try {
      await apiFetch(`${BASE_URL}/azkar/progress`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ azkar_id: azkarId, index })
      });
    } catch (error) {
      console.error('Error updating progress:', error);
    }
  },

  getProfile: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/auth/profile`, { headers: await getHeaders() });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error fetching profile:', error);
      return null;
    }
  },

  updateLocation: async (city, country) => {
    try {
      const response = await apiFetch(`${BASE_URL}/auth/location`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ city, country })
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error updating location:', error);
      return { error: 'Connection failed. Please check your network.' };
    }
  },

  getSurahs: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/quran/surahs`, { headers: await getHeaders() });
      const data = await handleResponse(response);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error fetching surahs:', error);
      return [];
    }
  },
  
  getAyahs: async (number, lang = 'en', reciterId = 1) => {
    try {
      const response = await apiFetch(`${BASE_URL}/quran/surahs/${number}?lang=${lang}&reciter_id=${reciterId}`, { headers: await getHeaders() });
      const data = await handleResponse(response);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error fetching ayahs:', error);
      return [];
    }
  },

  getJuzList: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/quran/juz`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching juz list:', error);
      return [];
    }
  },

  getJuzContent: async (number, lang = 'en', reciterId = 1) => {
    try {
      const response = await apiFetch(`${BASE_URL}/quran/juz/${number}?lang=${lang}&reciter_id=${reciterId}`, { headers: await getHeaders() });
      const data = await handleResponse(response);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error fetching juz content:', error);
      return [];
    }
  },


  toggleBookmark: async (type, id) => {
    try {
      const response = await apiFetch(`${BASE_URL}/quran/bookmark`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ type, id })
      });
      return await response.json();
    } catch (error) {
      console.error('Error toggling bookmark:', error);
      throw error;
    }
  },

  getBookmarks: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/quran/bookmarks`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching bookmarks:', error);
      return [];
    }
  },
  
  getQuranProgress: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/quran/progress`, { headers: await getHeaders() });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error fetching quran progress:', error);
      return null;
    }
  },

  updateQuranProgress: async (surahNum, ayahNum, juzNum = 0, audioPos = 0) => {
    try {
      await apiFetch(`${BASE_URL}/quran/progress`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ 
          surah_number: surahNum, 
          ayah_number: ayahNum, 
          juz_number: juzNum,
          audio_position: Math.round(audioPos)
        })
      });
    } catch (error) {
      console.error('Error updating quran progress:', error);
    }
  },

  getAudioMetadata: async (type, id, reciterId = 0) => {
    try {
      let url = `${BASE_URL}/audio/${type}/${id}`;
      if (reciterId > 0) {
        url += `?reciter_id=${reciterId}`;
      }
      const response = await apiFetch(url, { headers: await getHeaders() });
      if (!response.ok) return null;
      const data = await response.json();
      // Prefix the FileURL with the BASE_URL if it's a relative path
      if (data.file_url && data.file_url.startsWith('/')) {
        data.file_url = `${BACKEND_BASE}${data.file_url}`;
      }
      return data;
    } catch (error) {
      console.error('Error fetching audio metadata:', error);
      return null;
    }
  },

  getReciters: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/audio/reciters`, { headers: await getHeaders() });
      const data = await handleResponse(response);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error fetching reciters:', error);
      return [];
    }
  },

  getHealth: async () => {
    try {
      const response = await apiFetch(`${BACKEND_BASE}/health`, { headers: { 'ngrok-skip-browser-warning': 'true' } });
      return await response.json();
    } catch (error) {
      return { status: 'unreachable' };
    }
  },

  // Auth Methods
  login: async (email, password) => {
    const response = await apiFetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || data.error || 'Login failed');
    return data;
  },

  register: async (email, password, fullName) => {
    const response = await apiFetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify({ email, password, full_name: fullName }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || data.error || 'Registration failed');
    return data;
  },

  socialAuth: async (provider, idToken) => {
    const response = await apiFetch(`${BASE_URL}/auth/social`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify({ provider, id_token: idToken }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Social auth failed');
    return data;
  },

  forgotPassword: async (email) => {
    const response = await apiFetch(`${BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify({ email }),
    });
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Request failed');
    }
    return true;
  },

  resetPassword: async (token, newPassword) => {
    const response = await apiFetch(`${BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify({ token, new_password: newPassword }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Reset failed');
    return data;
  },

  logEvent: async (eventType, entityType, entityID, metadata = {}) => {
    try {
      await apiFetch(`${BASE_URL}/analytics/log`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({
          event_type: eventType,
          entity_type: entityType,
          entity_id: entityID,
          metadata
        })
      });
    } catch (error) {
      // Analytics failures should never crash the app or block the user
      console.log('Analytics background error:', error);
    }
  },
  
  getUserJourney: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/analytics/journey`, { headers: await getHeaders() });
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      console.error('Error fetching user journey:', error);
      return null;
    }
  },

  getPublicJourney: async (userID) => {
    try {
      const response = await apiFetch(`${BASE_URL}/analytics/journey/${userID}`, { headers: await getHeaders() });
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      console.error('Error fetching public journey:', error);
      return null;
    }
  },

  updatePrivacy: async (isPublic) => {
    try {
      await apiFetch(`${BASE_URL}/analytics/privacy`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ public: isPublic })
      });
    } catch (error) {
      console.error('Error updating privacy:', error);
    }
  },

  getMonthlyRecap: async (month) => {
    try {
      const response = await apiFetch(`${BASE_URL}/analytics/recap/${month}`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching monthly recap:', error);
      return null;
    }
  },

  getAudioStats: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/analytics/audio`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching audio stats:', error);
      return null;
    }
  },

  getGoals: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/goals`, { headers: await getHeaders() });
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error fetching goals:', error);
      return [];
    }
  },

  setGoal: async (type, target, freq) => {
    try {
      await apiFetch(`${BASE_URL}/goals`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ goal_type: type, target_value: target, frequency: freq })
      });
    } catch (error) {
      console.error('Error setting goal:', error);
    }
  },





  globalSearch: async (query) => {

    try {
      const response = await apiFetch(`${BASE_URL}/search?q=${encodeURIComponent(query)}`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Search error:', error);
      return [];
    }
  },

  // Circle Methods
  getCircles: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/circles`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching circles:', error);
      return [];
    }
  },

  createCircle: async (name, description) => {
    try {
      const response = await apiFetch(`${BASE_URL}/circles`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ name, description })
      });
      return await response.json();
    } catch (error) {
      console.error('Error creating circle:', error);
      throw error;
    }
  },

  joinCircle: async (inviteCode) => {
    try {
      const response = await apiFetch(`${BASE_URL}/circles/join`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ invite_code: inviteCode })
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to join');
      }
      return true;
    } catch (error) {
      console.error('Error joining circle:', error);
      throw error;
    }
  },

  getCircleDetails: async (id) => {
    try {
      const response = await apiFetch(`${BASE_URL}/circles/${id}`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching circle details:', error);
      return null;
    }
  },

  getCircleAnalytics: async (id) => {
    try {
      const response = await apiFetch(`${BASE_URL}/circles/${id}/analytics`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching circle analytics:', error);
      return null;
    }
  },

  getCircleActivities: async (id) => {
    try {
      const response = await apiFetch(`${BASE_URL}/circles/${id}/activities`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching circle activities:', error);
      return [];
    }
  },



  leaveCircle: async (id) => {
    try {
      // Logic for leaving circle would go here if backend supported it, 
      // currently just returning true for frontend simulation if needed.
      return true;
    } catch (error) {
      console.error('Error leaving circle:', error);
      throw error;
    }
  },

  
  getCircleGoals: async (id) => {
    try {
      const response = await apiFetch(`${BASE_URL}/circles/${id}/goals`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching circle goals:', error);
      return [];
    }
  },

  setCircleGoal: async (circleID, goalType, target, frequency) => {
    try {
      await apiFetch(`${BASE_URL}/circles/${circleID}/goals`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ goal_type: goalType, target_value: target, frequency })
      });
      return true;
    } catch (error) {
      console.error('Error setting circle goal:', error);
      throw error;
    }
  },

  getCircleReflections: async (id) => {
    try {
      const response = await apiFetch(`${BASE_URL}/circles/${id}/reflections`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching reflections:', error);
      return [];
    }
  },

  addCircleReflection: async (id, content) => {
    try {
      await apiFetch(`${BASE_URL}/circles/${id}/reflections`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ content })
      });
      return true;
    } catch (error) {
      console.error('Error adding reflection:', error);
      throw error;
    }
  },

  setCircleTheme: async (id, theme) => {
    try {
      await apiFetch(`${BASE_URL}/circles/${id}/theme`, {
        method: 'PUT',
        headers: await getHeaders(),
        body: JSON.stringify({ theme })
      });
      return true;
    } catch (error) {
      console.error('Error setting theme:', error);
      throw error;
    }
  },

  // Innovation Phase 8
  getGardenState: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/garden`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching garden state:', error);
      return null;
    }
  },

  getCompassGuidance: async (mood) => {
    try {
      const response = await apiFetch(`${BASE_URL}/compass`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ mood })
      });
      return await response.json();
    } catch (error) {
      console.error('Error fetching compass guidance:', error);
      return [];
    }
  },

  postPulse: async (country) => {
    try {
      await apiFetch(`${BASE_URL}/pulse`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ country })
      });
    } catch (error) {
      console.log('Pulse error:', error);
    }
  },

  // Phase 9: Transcendence Methods
  getHabits: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/transcendence/habits`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching habits:', error);
      return [];
    }
  },

  addHabit: async (habit) => {
    try {
      const response = await apiFetch(`${BASE_URL}/transcendence/habits`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify(habit)
      });
      return await response.json();
    } catch (error) {
      console.error('Error adding habit:', error);
      throw error;
    }
  },

  logHabit: async (habitId, value = 1) => {
    try {
      await apiFetch(`${BASE_URL}/transcendence/habits/log`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ habit_id: habitId, value })
      });
    } catch (error) {
      console.error('Error logging habit:', error);
    }
  },

  getTafsir: async (surah, ayah, lang = 'en') => {
    try {
      const response = await apiFetch(`${BASE_URL}/transcendence/tafsir/${surah}/${ayah}?lang=${lang}`, { headers: await getHeaders() });
      if (!response.ok) return { error: true };
      return await response.json();
    } catch (error) {
      console.error('Error fetching tafsir:', error);
      return { error: true };
    }
  },

  getPulseStats: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/transcendence/pulse`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching pulse stats:', error);
      return {};
    }
  },

  triggerPulse: async (type, value = 1, country = 'Unknown') => {
    try {
      await apiFetch(`${BASE_URL}/transcendence/pulse`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ type, value, country })
      });
    } catch (error) {
      console.log('Pulse trigger error:', error);
    }
  },

  // Alphabet Learning
  getAlphabetLessons: async () => {
    try {
      const response = await apiFetch(`${BASE_URL}/alphabet/lessons`, { headers: await getHeaders() });
      const data = await handleResponse(response);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error fetching alphabet lessons:', error);
      return [];
    }
  },

  getAlphabetExercises: async (lessonId) => {
    try {
      const response = await apiFetch(`${BASE_URL}/alphabet/lessons/${lessonId}/exercises`, { headers: await getHeaders() });
      const data = await handleResponse(response);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error fetching alphabet exercises:', error);
      return [];
    }
  },

  submitAlphabetAttempt: async (exerciseId, isCorrect, timeSpentMs, score = 0) => {
    try {
      await apiFetch(`${BASE_URL}/alphabet/exercises/${exerciseId}/attempt`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ is_correct: isCorrect, score, time_spent_ms: timeSpentMs }),
      });
    } catch (error) {
      console.error('Error submitting alphabet attempt:', error);
    }
  },

  deleteAccount: async (password) => {
    const response = await apiFetch(`${BASE_URL}/auth/account`, {
      method: 'DELETE',
      headers: await getHeaders(),
      body: JSON.stringify({ password }),
    });
    if (response.status === 204) return { ok: true };
    return handleResponse(response);
  },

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
};



