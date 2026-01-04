'use client';

import { useCallback, useEffect, useState } from 'react';

export type Locale = 'en' | 'fr';

const DEFAULT_LOCALE: Locale = 'en';
const SUPPORTED_LOCALES: Locale[] = ['en', 'fr'];
const STORAGE_KEY = 'reseautageclub_locale';

// Load translations
let translations: Record<Locale, Record<string, any>> = {
  en: {},
  fr: {},
};

// Preload translations synchronously on module load (client-side only)
if (typeof window !== 'undefined') {
  // Try to load English translations immediately
  fetch('/messages/en.json')
    .then(response => {
      if (response.ok) {
        return response.json();
      }
      return {};
    })
    .then(data => {
      translations.en = data;
    })
    .catch(error => {
      console.error('[i18n] Failed to preload English translations:', error);
    });
}

// Load translation files
async function loadTranslations(locale: Locale): Promise<Record<string, any>> {
  try {
    const response = await fetch(`/messages/${locale}.json`);
    if (!response.ok) throw new Error(`Failed to load ${locale} translations`);
    return await response.json();
  } catch (error) {
    console.error(`Error loading translations for ${locale}:`, error);
    // Fallback to English if locale fails to load
    if (locale !== 'en') {
      try {
        const response = await fetch(`/messages/en.json`);
        return await response.json();
      } catch {
        return {};
      }
    }
    return {};
  }
}

// Initialize translations with timeout and better error handling
export async function initializeTranslations(): Promise<void> {
  try {
    // Add timeout to prevent hanging
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Translation loading timeout')), 5000);
    });

    const loadPromise = Promise.all([
      loadTranslations('en'),
      loadTranslations('fr'),
    ]);

    const [enTranslations, frTranslations] = await Promise.race([
      loadPromise,
      timeoutPromise,
    ]) as [Record<string, any>, Record<string, any>];

    translations.en = enTranslations;
    translations.fr = frTranslations;
  } catch (error) {
    console.error('[i18n] Error initializing translations:', error);
    // Try to load at least English as fallback
    try {
      translations.en = await loadTranslations('en');
    } catch (e) {
      console.error('[i18n] Failed to load English translations:', e);
      // Use empty object - getTranslation will handle fallback
      translations.en = {};
    }
    // Set French to empty if it fails
    if (!translations.fr || Object.keys(translations.fr).length === 0) {
      translations.fr = {};
    }
  }
}

// Detect browser language
export function detectBrowserLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  
  const browserLang = navigator.language || (navigator as any).userLanguage;
  const langCode = browserLang.split('-')[0].toLowerCase();
  
  if (SUPPORTED_LOCALES.includes(langCode as Locale)) {
    return langCode as Locale;
  }
  
  return DEFAULT_LOCALE;
}

// Get locale from storage or browser - always default to English
export function getStoredLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && SUPPORTED_LOCALES.includes(stored as Locale)) {
      return stored as Locale;
    }
  } catch (error) {
    console.error('Error reading locale from storage:', error);
  }
  
  // Always default to English, don't use browser detection
  return DEFAULT_LOCALE;
}

// Save locale preference
export function saveLocalePreference(locale: Locale): void {
  if (typeof window === 'undefined') return;
  
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch (error) {
    console.error('Error saving locale to storage:', error);
  }
}

// Get translation function with better fallback
export function getTranslation(
  locale: Locale,
  key: string,
  params?: Record<string, string | number>
): string {
  // If translations aren't loaded yet, try default locale
  if (!translations[locale] || Object.keys(translations[locale]).length === 0) {
    locale = DEFAULT_LOCALE;
  }

  const keys = key.split('.');
  let value: any = translations[locale] || translations[DEFAULT_LOCALE];
  
  // Navigate through the translation object
  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k];
    } else {
      // Fallback to English if key not found in current locale
      if (locale !== DEFAULT_LOCALE && translations[DEFAULT_LOCALE]) {
        value = translations[DEFAULT_LOCALE];
        for (const k2 of keys) {
          if (value && typeof value === 'object' && k2 in value) {
            value = value[k2];
          } else {
            // Last resort: return formatted key
            return formatKeyAsFallback(key);
          }
        }
        break;
      } else {
        // Last resort: return formatted key
        return formatKeyAsFallback(key);
      }
    }
  }
  
  if (typeof value === 'string') {
    // Replace parameters
    if (params) {
      return value.replace(/\{\{(\w+)\}\}/g, (match, paramKey) => {
        return params[paramKey]?.toString() || match;
      });
    }
    return value;
  }
  
  // If value is not a string, return formatted key
  return formatKeyAsFallback(key);
}

// Helper function to format translation key as fallback text
function formatKeyAsFallback(key: string): string {
  const keyParts = key.split('.');
  const lastPart = keyParts[keyParts.length - 1];
  
  // Convert camelCase to Title Case
  return lastPart
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, str => str.toUpperCase())
    .trim();
}

// Shared locale state - all components will read from this
let sharedLocale: Locale = DEFAULT_LOCALE;
let isSharedLocaleInitialized = false;

// Initialize shared locale from storage
function initializeSharedLocale() {
  if (typeof window !== 'undefined' && !isSharedLocaleInitialized) {
    try {
      sharedLocale = getStoredLocale();
      isSharedLocaleInitialized = true;
    } catch (error) {
      console.error('[i18n] Error initializing shared locale:', error);
      sharedLocale = DEFAULT_LOCALE;
      isSharedLocaleInitialized = true;
    }
  }
}

// Create a context for locale changes to trigger re-renders
let localeChangeListeners: Set<() => void> = new Set();

function notifyLocaleChange() {
  localeChangeListeners.forEach(listener => listener());
}

// React hook for translations
export function useTranslation() {
  // Initialize shared locale on first use
  if (!isSharedLocaleInitialized && typeof window !== 'undefined') {
    initializeSharedLocale();
  }

  // Use shared locale as the source of truth, but track it in state for re-renders
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (typeof window !== 'undefined') {
      initializeSharedLocale();
      return sharedLocale;
    }
    return DEFAULT_LOCALE;
  });
  const [translationsLoaded, setTranslationsLoaded] = useState(false);
  const [, forceUpdate] = useState({});

  useEffect(() => {
    let mounted = true;
    
    // Check if translations are already loaded (from preload)
    if (translations.en && Object.keys(translations.en).length > 0) {
      setTranslationsLoaded(true);
    } else {
      // Mark as loaded immediately to prevent blocking
      setTranslationsLoaded(true);
    }
    
    // Load translations asynchronously in the background
    const loadTranslationsSync = async () => {
      try {
        // If English is already loaded, we're good
        if (translations.en && Object.keys(translations.en).length > 0) {
          // Still try to load French
          try {
            await loadTranslations('fr');
          } catch (e) {
            console.warn('[useTranslation] Failed to load French translations:', e);
          }
          return;
        }

        // Try to load translations with timeout
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Translation loading timeout')), 2000);
        });

        const loadPromise = initializeTranslations();
        
        await Promise.race([loadPromise, timeoutPromise]);
        
        if (mounted) {
          console.log('[useTranslation] Translations loaded successfully');
        }
      } catch (error) {
        console.error('[useTranslation] Error initializing translations:', error);
        // Try to load at least English translations as fallback
        try {
          const enResponse = await fetch('/messages/en.json');
          if (enResponse.ok) {
            translations.en = await enResponse.json();
          }
        } catch (e) {
          console.error('[useTranslation] Failed to load English translations:', e);
        }
      }
    };

    // Load translations in background, don't block rendering
    if (typeof window !== 'undefined') {
      loadTranslationsSync();
    }

    // Listen for locale changes and sync with shared locale
    const handleLocaleChange = () => {
      if (mounted) {
        // Update local state from shared locale to trigger re-render
        // sharedLocale is the source of truth, so read from it
        if (sharedLocale !== locale) {
          setLocaleState(sharedLocale);
        }
        // Force a re-render
        forceUpdate({});
      }
    };
    localeChangeListeners.add(handleLocaleChange);

    // Also listen to storage events
    const handleStorageChange = (e: StorageEvent) => {
      if (mounted && e.key === STORAGE_KEY && e.newValue) {
        const newLocale = e.newValue as Locale;
        if (SUPPORTED_LOCALES.includes(newLocale) && newLocale !== locale) {
          // Update shared locale (source of truth)
          sharedLocale = newLocale;
          // Update local state to trigger re-render
          setLocaleState(newLocale);
        }
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorageChange);
      window.addEventListener('locale-changed', handleLocaleChange as EventListener);
    }

    return () => {
      mounted = false;
      localeChangeListeners.delete(handleLocaleChange);
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorageChange);
        window.removeEventListener('locale-changed', handleLocaleChange as EventListener);
      }
    };
  }, [locale]);

  const setLocale = useCallback((newLocale: Locale) => {
    if (!SUPPORTED_LOCALES.includes(newLocale)) {
      console.warn(`Unsupported locale: ${newLocale}. Falling back to ${DEFAULT_LOCALE}`);
      newLocale = DEFAULT_LOCALE;
    }
    
    // Update shared locale state first - this is the source of truth
    const previousLocale = sharedLocale;
    
    // Only update if locale actually changed
    if (newLocale !== previousLocale) {
      sharedLocale = newLocale;
      
      // Update local state to trigger re-render in this component
      setLocaleState(newLocale);
      
      // Increment translation key to force re-evaluation of t function
      setTranslationKey(prev => prev + 1);
      
      // Save to storage
      saveLocalePreference(newLocale);
      
      // Load translations for the new locale if not already loaded
      if (typeof window !== 'undefined' && (!translations[newLocale] || Object.keys(translations[newLocale]).length === 0)) {
        loadTranslations(newLocale).then(loaded => {
          translations[newLocale] = loaded;
          // Force another update after translations are loaded
          setTranslationKey(prev => prev + 1);
          notifyLocaleChange();
        }).catch(error => {
          console.error(`[i18n] Failed to load translations for ${newLocale}:`, error);
        });
      }
      
      // Force a re-render by updating document language
      if (typeof document !== 'undefined') {
        document.documentElement.lang = newLocale;
      }
      
      // Notify all listeners immediately and via event
      notifyLocaleChange();
      
      // Debounce event dispatch to prevent infinite loops
      if (typeof window !== 'undefined') {
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('locale-changed', { detail: { locale: newLocale } }));
        }, 10);
      }
    }
  }, []);

  // Force re-render when locale changes by using a key
  const [translationKey, setTranslationKey] = useState(0);
  
  useEffect(() => {
    const handleLocaleChangeForKey = () => {
      // Update translation key to force t() function re-evaluation
      setTranslationKey(prev => prev + 1);
      // Also sync locale from shared state (source of truth)
      if (sharedLocale !== locale) {
        setLocaleState(sharedLocale);
      }
    };
    localeChangeListeners.add(handleLocaleChangeForKey);
    return () => {
      localeChangeListeners.delete(handleLocaleChangeForKey);
    };
  }, [locale]);

  // Update translation key when locale changes
  useEffect(() => {
    setTranslationKey(prev => prev + 1);
  }, [locale]);

  // Ensure locale is synced with shared state on mount
  // Note: Changes to sharedLocale are handled by the localeChangeListeners above
  useEffect(() => {
    if (typeof window !== 'undefined' && sharedLocale !== locale) {
      // Sync local state with shared locale (source of truth) on initial mount
      if (SUPPORTED_LOCALES.includes(sharedLocale)) {
        setLocaleState(sharedLocale);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run on mount - subsequent changes handled by listeners

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      // Always use sharedLocale as the source of truth (it's updated immediately)
      // Use translationKey to force re-evaluation when locale changes
      const currentLocale = sharedLocale || locale;
      const translation = getTranslation(currentLocale, key, params);
      
      // If we got the key back (translation not found), try to load translations
      if ((translation === key || translation === formatKeyAsFallback(key)) && !translationsLoaded) {
        // Try to load translations immediately if not loaded
        if (typeof window !== 'undefined') {
          loadTranslations(currentLocale).then(loaded => {
            translations[currentLocale] = loaded;
            // Force re-render after loading
            setTranslationKey(prev => prev + 1);
          }).catch(() => {
            // Silently fail - getTranslation will handle fallback
          });
        }
      }
      
      return translation;
    },
    [locale, translationKey, translationsLoaded]
  );

  return {
    t,
    locale,
    setLocale,
    translationsLoaded,
  };
}



