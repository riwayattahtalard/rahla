import React, { createContext, useState, useContext, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { saveTokens, clearTokens, setOnSessionExpired } from '../api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [isAuthed, setIsAuthed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkToken();
    // api.js calls this when the session can't be renewed any more.
    setOnSessionExpired(() => setIsAuthed(false));
    return () => setOnSessionExpired(null);
  }, []);

  const checkToken = async () => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      setIsAuthed(!!token);
    } catch (e) {
      console.log('Auth check error:', e);
    } finally {
      setLoading(false);
    }
  };

  const login = async (accessToken, refreshToken) => {
    await saveTokens(accessToken, refreshToken);
    setIsAuthed(true);
  };

  const logout = async () => {
    await clearTokens();
    setIsAuthed(false);
  };

  const logoutWithAlert = (Alert) => {
    Alert.alert(
      "Session Expired",
      "Please login to access this feature.",
      [{ text: "Login", onPress: () => logout() }]
    );
  };

  return (
    <AuthContext.Provider value={{ isAuthed, login, logout, logoutWithAlert, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
