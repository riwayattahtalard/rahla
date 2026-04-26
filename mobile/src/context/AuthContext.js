import React, { createContext, useState, useContext, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [isAuthed, setIsAuthed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkToken();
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

  const login = async (token) => {
    await SecureStore.setItemAsync('userToken', token);
    setIsAuthed(true);
  };

  const logout = async () => {
    await SecureStore.deleteItemAsync('userToken');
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
