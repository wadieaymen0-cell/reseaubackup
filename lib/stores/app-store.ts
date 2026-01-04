'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Locale } from '@/lib/i18n';

// App-wide state interface
interface AppState {
  // i18n
  locale: Locale;
  setLocale: (locale: Locale) => void;
  
  // UI state
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  
  // Theme (if needed)
  theme: 'light' | 'dark' | 'system';
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  
  // Loading states
  loadingStates: Record<string, boolean>;
  setLoading: (key: string, loading: boolean) => void;
  
  // Error states
  errors: Record<string, string | null>;
  setError: (key: string, error: string | null) => void;
  clearError: (key: string) => void;
  clearAllErrors: () => void;
}

// SSR-safe storage
const getStorage = () => {
  if (typeof window === 'undefined') {
    // Return a no-op storage for SSR
    return {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    };
  }
  return localStorage;
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      // i18n
      locale: 'en',
      setLocale: (locale) => set({ locale }),
      
      // UI state
      sidebarOpen: false,
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      
      // Theme
      theme: 'system',
      setTheme: (theme) => set({ theme }),
      
      // Loading states
      loadingStates: {},
      setLoading: (key, loading) =>
        set((state) => ({
          loadingStates: { ...state.loadingStates, [key]: loading },
        })),
      
      // Error states
      errors: {},
      setError: (key, error) =>
        set((state) => ({
          errors: { ...state.errors, [key]: error },
        })),
      clearError: (key) =>
        set((state) => {
          const newErrors = { ...state.errors };
          delete newErrors[key];
          return { errors: newErrors };
        }),
      clearAllErrors: () => set({ errors: {} }),
    }),
    {
      name: 'reseautageclub-app-store',
      storage: createJSONStorage(() => getStorage()),
      partialize: (state) => ({
        locale: state.locale,
        theme: state.theme,
        sidebarOpen: state.sidebarOpen,
      }),
    }
  )
);

