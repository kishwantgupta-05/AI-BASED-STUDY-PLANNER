import React, { createContext, useContext, useEffect, useState } from 'react';
import { ThemePreference } from '../types';
import { settingsService } from '../services/settingsService';

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function resolveSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    return settingsService.getSettingsSync().theme || 'light';
  });
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(resolveSystemTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSettingsUpdated = (e: Event) => {
      const detail = (e as CustomEvent< { theme?: ThemePreference } | undefined >).detail;
      const next = detail?.theme || settingsService.getSettingsSync().theme || 'light';
      setThemeState((prev) => (prev === next ? prev : next));
    };
    const handleUserChanged = () => {
      const next = settingsService.getSettingsSync().theme || 'light';
      setThemeState((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('studyflow:settings-updated', handleSettingsUpdated);
    window.addEventListener('studyflow:user-changed', handleUserChanged);
    return () => {
      window.removeEventListener('studyflow:settings-updated', handleSettingsUpdated);
      window.removeEventListener('studyflow:user-changed', handleUserChanged);
    };
  }, []);

  const resolvedTheme: 'light' | 'dark' = theme === 'system' ? systemTheme : theme;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedTheme]);

  const setTheme = (nextTheme: ThemePreference) => {
    setThemeState(nextTheme);
    const currentSettings = settingsService.getSettingsSync();
    void settingsService.saveSettings({ ...currentSettings, theme: nextTheme }).catch(() => {
      // Ignore background persistence failures when switching header theme before backend sync completes
    });
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
