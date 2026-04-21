import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Use your computer's local IP so physical devices (Expo Go) can connect to the backend
const BACKEND_IP = '192.168.100.37'; 
const BASE_URL = `http://${BACKEND_IP}:8080/api`;

const getHeaders = async () => {
  const headers = { 'Content-Type': 'application/json' };
  const token = await SecureStore.getItemAsync('userToken');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const api = {
  getAzkar: async () => {
    try {
      const response = await fetch(`${BASE_URL}/azkar`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching azkar:', error);
      return { categories: [], streak: { current_streak: 0 } };
    }
  },

  completeAzkar: async () => {
    try {
      const response = await fetch(`${BASE_URL}/azkar/complete`, {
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
      const response = await fetch(`${BASE_URL}/azkar/favorite`, {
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
      const response = await fetch(`${BASE_URL}/azkar/favorites`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching favorites:', error);
      return [];
    }
  },

  updateProgress: async (azkarId, index) => {
    try {
      await fetch(`${BASE_URL}/azkar/progress`, {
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
      const response = await fetch(`${BASE_URL}/auth/profile`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching profile:', error);
      return null;
    }
  },

  updateLocation: async (city, country) => {
    try {
      const response = await fetch(`${BASE_URL}/auth/location`, {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ city, country })
      });
      return await response.json();
    } catch (error) {
      console.error('Error updating location:', error);
      return { error: 'Failed to update location' };
    }
  },

  getSurahs: async () => {
    try {
      const response = await fetch(`${BASE_URL}/quran/surahs`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching surahs:', error);
      return [];
    }
  },
  
  getAyahs: async (number) => {
    try {
      const response = await fetch(`${BASE_URL}/quran/surahs/${number}`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching ayahs:', error);
      return [];
    }
  },

  getJuzList: async () => {
    try {
      const response = await fetch(`${BASE_URL}/quran/juz`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching juz list:', error);
      return [];
    }
  },

  getJuzContent: async (number) => {
    try {
      const response = await fetch(`${BASE_URL}/quran/juz/${number}`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching juz content:', error);
      return [];
    }
  },

  toggleBookmark: async (type, id) => {
    try {
      const response = await fetch(`${BASE_URL}/quran/bookmark`, {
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
      const response = await fetch(`${BASE_URL}/quran/bookmarks`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Error fetching bookmarks:', error);
      return [];
    }
  },

  getAudioMetadata: async (type, id) => {
    try {
      const response = await fetch(`${BASE_URL}/audio/${type}/${id}`, { headers: await getHeaders() });
      if (!response.ok) return null;
      const data = await response.json();
      // Prefix the FileURL with the BASE_URL if it's a relative path
      if (data.file_url && data.file_url.startsWith('/')) {
        data.file_url = `http://${BACKEND_IP}:8080${data.file_url}`;
      }
      return data;
    } catch (error) {
      console.error('Error fetching audio metadata:', error);
      return null;
    }
  },

  getHealth: async () => {
    try {
      const response = await fetch(`${BASE_URL.replace('/api', '')}/health`);
      return await response.json();
    } catch (error) {
      return { status: 'unreachable' };
    }
  },

  // Auth Methods
  login: async (email, password) => {
    const response = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Login failed');
    return data;
  },

  register: async (email, password, fullName) => {
    const response = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, full_name: fullName }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Registration failed');
    return data;
  },

  socialAuth: async (provider, idToken) => {
    const response = await fetch(`${BASE_URL}/auth/social`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, id_token: idToken }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Social auth failed');
    return data;
  },

  forgotPassword: async (email) => {
    const response = await fetch(`${BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Request failed');
    }
    return true;
  },

  resetPassword: async (token, newPassword) => {
    const response = await fetch(`${BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, new_password: newPassword }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Reset failed');
    return data;
  },

  logEvent: async (eventType, entityType, entityID, metadata = {}) => {
    try {
      await fetch(`${BASE_URL}/analytics/log`, {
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
  globalSearch: async (query) => {
    try {
      const response = await fetch(`${BASE_URL}/search?q=${encodeURIComponent(query)}`, { headers: await getHeaders() });
      return await response.json();
    } catch (error) {
      console.error('Search error:', error);
      return [];
    }
  },
};
