import { useState, useEffect } from 'react';

type Theme = 'dark' | 'light';
type StoredTheme = Theme | null; // null means system default

export function useTheme() {
  const [theme, setTheme] = useState<Theme>('dark');
  const [storedTheme, setStoredTheme] = useState<StoredTheme>(null);

  useEffect(() => {
    // Read from chrome storage
    chrome.storage.local.get('theme_override', (result) => {
      const override = result.theme_override as StoredTheme;
      setStoredTheme(override);
      
      if (override) {
        setTheme(override);
      } else {
        // Check system preference
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        setTheme(isDark ? 'dark' : 'light');
      }
    });

    // Listen for storage changes
    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes.theme_override) {
        const override = changes.theme_override.newValue as StoredTheme;
        setStoredTheme(override);
        if (override) {
          setTheme(override);
        } else {
          const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
          setTheme(isDark ? 'dark' : 'light');
        }
      }
    };
    
    chrome.storage.onChanged.addListener(handleStorageChange);
    
    // Listen for system preference changes
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (e: MediaQueryListEvent) => {
      // Only apply system change if there's no override
      chrome.storage.local.get('theme_override', (result) => {
        if (!result.theme_override) {
          setTheme(e.matches ? 'dark' : 'light');
        }
      });
    };
    
    mediaQuery.addEventListener('change', handleSystemChange);
    
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
      mediaQuery.removeEventListener('change', handleSystemChange);
    };
  }, []);

  const setThemeOverride = (newTheme: StoredTheme) => {
    chrome.storage.local.set({ theme_override: newTheme });
  };

  return { theme, storedTheme, setThemeOverride };
}
