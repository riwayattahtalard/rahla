import React, { createContext, useState, useContext, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { translations } from '../locales';

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState('en');

  useEffect(() => {
    loadLanguage();
  }, []);

  const loadLanguage = async () => {
    try {
      const saved = await SecureStore.getItemAsync('userLang');
      if (saved && translations[saved]) {
        setLang(saved);
      }
    } catch (e) {
      console.log('Error loading language:', e);
    }
  };

  const changeLanguage = async (newLang) => {
    if (translations[newLang]) {
      setLang(newLang);
      await SecureStore.setItemAsync('userLang', newLang);
    }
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
