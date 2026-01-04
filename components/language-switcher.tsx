'use client';

import { useTranslation } from '@/lib/i18n';
import { useAppStore } from '@/lib/stores/app-store';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Globe } from 'lucide-react';
import { useEffect, useRef } from 'react';
import React from 'react';
import { supabase } from '@/lib/supabase';

export function LanguageSwitcher() {
  // Hooks must be called unconditionally - they handle errors internally
  const { locale, setLocale } = useTranslation();
  const { setLocale: setStoreLocale } = useAppStore();

  // Use ref to prevent infinite loops
  const prevLocaleRef = React.useRef(locale);
  useEffect(() => {
    // Only sync if locale actually changed
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setStoreLocale(locale);
    }
  }, [locale, setStoreLocale]);

  const handleLanguageChange = async (newLocale: 'en' | 'fr') => {
    // Prevent changing to the same locale
    if (newLocale === locale) {
      return;
    }

    console.log('[LanguageSwitcher] Changing language to:', newLocale);

    // Update locale in both systems - this will trigger re-renders
    setLocale(newLocale);
    setStoreLocale(newLocale);

    // Force immediate re-render by updating document
    if (typeof document !== 'undefined') {
      document.documentElement.lang = newLocale;
    }

    // Save to localStorage immediately
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('reseautageclub_locale', newLocale);
        // Trigger storage event for cross-tab sync
        window.dispatchEvent(new StorageEvent('storage', {
          key: 'reseautageclub_locale',
          newValue: newLocale,
          storageArea: localStorage
        }));
      } catch (error) {
        console.error('Failed to save locale to localStorage:', error);
      }
    }

    // Save to user profile if logged in
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from('profiles')
          .update({ preferred_language: newLocale })
          .eq('id', user.id);
      }
    } catch (error) {
      console.error('Failed to save language preference:', error);
    }

    // Dispatch event immediately to ensure all components update
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('locale-changed', { detail: { locale: newLocale } }));
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          aria-label="Change language"
        >
          <Globe className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => handleLanguageChange('en')}
          className={locale === 'en' ? 'bg-amber-500/10' : ''}
        >
          <span className="mr-2">🇬🇧</span>
          {locale === 'fr' ? 'Anglais' : 'English'}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => handleLanguageChange('fr')}
          className={locale === 'fr' ? 'bg-amber-500/10' : ''}
        >
          <span className="mr-2">🇫🇷</span>
          {locale === 'fr' ? 'Français' : 'Français'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

