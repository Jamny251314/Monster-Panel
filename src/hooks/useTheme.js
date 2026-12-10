import { useEffect, useRef, useState } from 'react';
import { startThemeTransition } from '../lib/theme-transition.js';

const THEME_KEY = 'monster-panel-theme';
const LEGACY_THEME_KEY = 'yunzhou-theme';
const VALID_PREFERENCES = new Set(['light', 'dark', 'system']);

function readPreference() {
  const stored = localStorage.getItem(THEME_KEY) || localStorage.getItem(LEGACY_THEME_KEY);
  return VALID_PREFERENCES.has(stored) ? stored : 'system';
}

export default function useTheme() {
  const [preference, setPreference] = useState(readPreference);
  const [resolvedTheme, setResolvedTheme] = useState(() => (
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  ));
  const mountedRef = useRef(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = preference === 'dark' || (preference === 'system' && media.matches);
      const next = dark ? 'dark' : 'light';
      const root = document.documentElement;
      const changed = root.dataset.theme !== next;
      if (mountedRef.current && changed) startThemeTransition();
      setResolvedTheme(next);
      root.dataset.theme = next;
      root.style.colorScheme = next;
    };
    apply();
    localStorage.setItem(THEME_KEY, preference);
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [preference]);

  useEffect(() => {
    mountedRef.current = true;
    const sync = (event) => {
      if (event.key !== THEME_KEY && event.key !== LEGACY_THEME_KEY) return;
      if (VALID_PREFERENCES.has(event.newValue)) setPreference(event.newValue);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  return { preference, setPreference, resolvedTheme };
}
