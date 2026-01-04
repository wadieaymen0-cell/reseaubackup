'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useTranslation, type Locale } from '@/lib/i18n';

interface I18nContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  translationsLoaded: boolean;
}

const I18nContext = createContext<I18nContextType | undefined>(undefined);

export function I18nContextProvider({ children }: { children: React.ReactNode }) {
  const { locale, setLocale, t, translationsLoaded } = useTranslation();
  const [updateKey, setUpdateKey] = useState(0);

  // Listen for locale changes and force re-render
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let timeoutId: NodeJS.Timeout | null = null;

    const handleLocaleChange = () => {
      // Debounce to prevent infinite loops
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setUpdateKey(prev => prev + 1);
      }, 50);
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'reseautageclub_locale') {
        // Debounce to prevent infinite loops
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          setUpdateKey(prev => prev + 1);
        }, 50);
      }
    };

    window.addEventListener('locale-changed', handleLocaleChange as EventListener);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      window.removeEventListener('locale-changed', handleLocaleChange as EventListener);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Force re-render when locale changes - this ensures context consumers update
  // Use a ref to track previous locale to prevent unnecessary updates
  const prevLocaleRef = React.useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      // Only update if locale actually changed
      setUpdateKey(prev => prev + 1);
    }
  }, [locale]);

  // Create context value with updateKey to force re-renders
  const contextValue: I18nContextType = React.useMemo(
    () => ({
      locale,
      setLocale,
      t,
      translationsLoaded,
    }),
    [locale, setLocale, t, translationsLoaded, updateKey] // Include updateKey to force updates
  );

  return (
    <I18nContext.Provider value={contextValue}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (context === undefined) {
    throw new Error('useI18n must be used within an I18nContextProvider');
  }
  return context;
}

