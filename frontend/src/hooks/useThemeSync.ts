import { useEffect } from 'react';
import { useUiStore } from '../stores/uiStore';

/** Synchronizes Zustand theme preference with <html> class and browser theme-color meta. */
export function useThemeSync(): void {
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0A110D' : '#F8F9F5');
    }
  }, [theme]);
}
