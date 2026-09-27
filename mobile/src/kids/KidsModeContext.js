// Kids mode session. While a child is active the app shows only the kids
// screens; leaving needs the parent gate. The active child survives an app
// restart, so a child can't escape kids mode by closing the app.
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from '../context/AuthContext';

const STORAGE_KEY = 'kidsModeKid';
const KidsModeContext = createContext({ activeKid: null, ready: false, enterKidsMode: async () => {}, exitKidsMode: async () => {} });

export function KidsModeProvider({ children }) {
  const { isAuthed, loading: authLoading } = useAuth();
  const [activeKid, setActiveKid] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((raw) => { if (raw) setActiveKid(JSON.parse(raw)); })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const exitKidsMode = useCallback(async () => {
    setActiveKid(null);
    await SecureStore.deleteItemAsync(STORAGE_KEY).catch(() => {});
  }, []);

  // Kids mode belongs to the signed-in parent: signing out ends it. Wait for the
  // sign-in state to load first: at start-up isAuthed is briefly false, and
  // exiting then let a child leave kids mode just by restarting the app.
  useEffect(() => {
    if (ready && !authLoading && !isAuthed && activeKid) exitKidsMode();
  }, [ready, authLoading, isAuthed, activeKid, exitKidsMode]);

  const enterKidsMode = useCallback(async (kid) => {
    const session = { id: kid.id, name: kid.name, avatar: kid.avatar };
    setActiveKid(session);
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(session)).catch(() => {});
  }, []);

  return (
    <KidsModeContext.Provider value={{ activeKid, ready, enterKidsMode, exitKidsMode }}>
      {children}
    </KidsModeContext.Provider>
  );
}

export const useKidsMode = () => useContext(KidsModeContext);
