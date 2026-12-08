import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';

export const THEME_KEY = 'mr1-theme';
const ThemeContext = createContext(null);

function normalizeTheme(value) {
  return value === 'light' ? 'light' : 'dark';
}

function applyTheme(theme) {
  const isDark = theme !== 'light';
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#151517' : '#faf6eb');
  try {
    window.Mr1SystemBars?.setTheme?.(isDark);
  } catch { /* running outside native Android wrapper */ }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => normalizeTheme(document.documentElement.dataset.theme));

  useLayoutEffect(() => { applyTheme(theme); }, [theme]);
  useEffect(() => {
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* The choice still works for this session. */ }
  }, [theme]);

  useEffect(() => {
    const sync = (event) => {
      if (event.key === THEME_KEY || event.key === null) setTheme(normalizeTheme(event.newValue));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => current === 'dark' ? 'light' : 'dark');
  }, []);
  const setThemeMode = useCallback((nextTheme) => {
    setTheme(normalizeTheme(nextTheme));
  }, []);
  const value = useMemo(() => ({ theme, toggleTheme, setTheme: setThemeMode }), [theme, toggleTheme, setThemeMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
