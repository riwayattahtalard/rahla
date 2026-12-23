import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api, saveTokens, clearTokens, setOnSessionExpired, setGuestMode, flushOutbox, clearOutbox, currentUserId } from '../api';
import { clearAccountData } from '../accountData';
import { googleSignOut } from '../auth/google';
import { devLog } from '../utils/devLog';

const AuthContext = createContext();

// Guests use the app without an account: Quran, prayer times, Qibla, azkar,
// tasbih. Features that keep personal data (the Path, circles, bookmarks…)
// invite them to create one (components/AccountGate.js).
const GUEST_KEY = 'guestMode';

export const AuthProvider = ({ children }) => {
  const [isAuthed, setIsAuthed] = useState(false);
  const [isGuest, setIsGuest] = useState(false);
  // Which auth screen opens when a guest decides to sign in or sign up.
  const [authStart, setAuthStart] = useState('Login');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkToken();
    // api.js calls this when the session can't be renewed any more.
    setOnSessionExpired(() => setIsAuthed(false));
    return () => setOnSessionExpired(null);
  }, []);

  const checkToken = async () => {
    try {
      const [token, guest] = await Promise.all([
        SecureStore.getItemAsync('userToken'),
        SecureStore.getItemAsync(GUEST_KEY),
      ]);
      setIsAuthed(!!token);
      const asGuest = !token && guest === '1';
      setIsGuest(asGuest);
      setGuestMode(asGuest);
    } catch (e) {
      devLog('Auth check error:', e);
    } finally {
      setLoading(false);
    }
  };

  const login = async (accessToken, refreshToken) => {
    await saveTokens(accessToken, refreshToken);
    await SecureStore.deleteItemAsync(GUEST_KEY).catch(() => {});
    setGuestMode(false);
    setIsGuest(false);
    setIsAuthed(true);
    // Read as a guest before signing up: keep the reading position.
    api.adoptGuestProgress().catch(() => {});
    // Signed in again on this phone: what waited for this account goes now.
    flushOutbox().catch(() => {});
  };

  // Signing out removes what belongs to the account from the phone too: the
  // offline copy of personal data, its reminders and widgets.
  const logout = async () => {
    const owner = await currentUserId(); // read before the tokens go
    // Last chance for what was done offline, then this account's queue goes.
    await Promise.race([flushOutbox().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
    await clearOutbox().catch(() => {});
    await api.logout(); // this device's session ends on the server too
    await clearTokens();
    await clearAccountData(owner);
    await googleSignOut(); // the next Google sign-in asks which account
    setAuthStart('Login');
    setIsAuthed(false);
  };

  const continueAsGuest = useCallback(async () => {
    await SecureStore.setItemAsync(GUEST_KEY, '1').catch(() => {});
    setGuestMode(true);
    setIsGuest(true);
  }, []);

  /** From guest mode to the sign-in ('Login') or sign-up ('Register') screen. */
  const leaveGuest = useCallback(async (screen = 'Login') => {
    await SecureStore.deleteItemAsync(GUEST_KEY).catch(() => {});
    setGuestMode(false);
    setAuthStart(screen);
    setIsGuest(false);
  }, []);

  return (
    <AuthContext.Provider value={{ isAuthed, isGuest, authStart, login, logout, continueAsGuest, leaveGuest, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
