'use client';

import { useEffect, useRef } from 'react';
import { useTranslation } from '@/lib/i18n';
import { useAppStore } from '@/lib/stores/app-store';
import { supabase } from '@/lib/supabase';
import { I18nContextProvider } from '@/lib/i18n-context';

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // Hooks must be called unconditionally - they handle errors internally
  const { locale, setLocale, translationsLoaded } = useTranslation();
  const { locale: storeLocale, setLocale: setStoreLocale } = useAppStore();
  
  // Refs to prevent infinite loops
  const syncingRef = useRef(false);
  const userLanguageLoadedRef = useRef(false);

  // Sync store with translation hook (only when they differ)
  useEffect(() => {
    if (syncingRef.current) return; // Prevent circular updates
    
    if (storeLocale && storeLocale !== locale) {
      syncingRef.current = true;
      setLocale(storeLocale);
      setTimeout(() => { syncingRef.current = false; }, 100);
    } else if (locale && locale !== storeLocale) {
      syncingRef.current = true;
      setStoreLocale(locale);
      setTimeout(() => { syncingRef.current = false; }, 100);
    }
  }, [locale, storeLocale, setLocale, setStoreLocale]);

  // Load user's preferred language from database (only once, non-blocking)
  useEffect(() => {
    if (!translationsLoaded || typeof window === 'undefined' || userLanguageLoadedRef.current) return;

    async function loadUserLanguage() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('preferred_language')
            .eq('id', user.id)
            .single();

          if (profile?.preferred_language && profile.preferred_language !== locale) {
            userLanguageLoadedRef.current = true;
            syncingRef.current = true;
            setLocale(profile.preferred_language as 'en' | 'fr');
            setStoreLocale(profile.preferred_language as 'en' | 'fr');
            setTimeout(() => { syncingRef.current = false; }, 100);
          } else {
            userLanguageLoadedRef.current = true;
          }
        } else {
          userLanguageLoadedRef.current = true;
        }
      } catch (error) {
        console.error('Failed to load user language preference:', error);
        userLanguageLoadedRef.current = true; // Mark as loaded even on error
      }
    }

    // Load in background, don't block
    loadUserLanguage();
  }, [translationsLoaded, locale, setLocale, setStoreLocale]);

  // Listen for locale changes from other components (debounced)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let timeoutId: NodeJS.Timeout | null = null;

    const handleLocaleChange = (event: CustomEvent) => {
      const newLocale = event.detail.locale;
      if (newLocale && newLocale !== locale && !syncingRef.current) {
        // Debounce to prevent rapid-fire updates
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          syncingRef.current = true;
          setLocale(newLocale);
          setStoreLocale(newLocale);
          setTimeout(() => { syncingRef.current = false; }, 100);
        }, 50);
      }
    };

    window.addEventListener('locale-changed', handleLocaleChange as EventListener);
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      window.removeEventListener('locale-changed', handleLocaleChange as EventListener);
    };
  }, [locale, setLocale, setStoreLocale]);

  // Update HTML lang attribute
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  return (
    <I18nContextProvider>
      {children}
    </I18nContextProvider>
  );
}

