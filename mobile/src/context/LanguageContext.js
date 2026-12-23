import React, { createContext, useState, useContext, useEffect } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { translations } from '../locales';
import { applyRTL, getRTLPreference } from '../rtl';
import { devLog } from '../utils/devLog';

export const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState('en');

  useEffect(() => {
    loadLanguage();
  }, []);

  // Web: the page's language, for screen readers and the browser's fonts.
  useEffect(() => {
    if (Platform.OS === 'web') document.documentElement.lang = lang;
  }, [lang]);

  const loadLanguage = async () => {
    try {
      const saved = await SecureStore.getItemAsync('userLang');
      if (saved && translations[saved]) {
        setLang(saved);
      }
    } catch (e) {
      devLog('Error loading language:', e);
    }
  };

  // Returns true when the layout direction changes and needs an app restart.
  const changeLanguage = async (newLang) => {
    if (!translations[newLang]) return false;
    setLang(newLang);
    await SecureStore.setItemAsync('userLang', newLang);
    return applyRTL(newLang === 'ar' && (await getRTLPreference()));
  };

  // t('key') or t('key', { count: 3 }) — replaces {count} in the text.
  // Falls back to English, then to the key itself.
  const t = (key, vars) => {
    let text = translations[lang]?.[key] ?? translations.en[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
    }
    return text;
  };

  const isRTL = lang === 'ar';

  return (
    <LanguageContext.Provider value={{ lang, changeLanguage, t, isRTL }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
