import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

type Theme = 'dark' | 'light';

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const readSaved = (): Theme => {
  try {
    return localStorage.getItem('nexora_theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(readSaved);
  const first = useRef(true);

  useEffect(() => {
    const root = document.documentElement;
    if (!first.current) {
      // brief class lets colours cross-fade instead of snapping
      root.classList.add('theme-fade');
      window.setTimeout(() => root.classList.remove('theme-fade'), 600);
    }
    first.current = false;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#1a1511' : '#f97316');
    try {
      localStorage.setItem('nexora_theme', theme);
    } catch {
      /* storage can be blocked; the choice just won't persist */
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
};

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
