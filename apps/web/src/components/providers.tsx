'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  DEFAULT_THEME_CONFIG,
  LEGACY_THEME_KEY,
  resolveThemeCssVariables,
  THEME_STORAGE_KEY,
  type ThemeConfig,
  type ThemeMode,
} from '@dfbridge/ui';

interface ThemeContextValue {
  theme: ThemeMode;
  config: ThemeConfig;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
  updateConfig: (patch: Partial<ThemeConfig>) => void;
  saveConfig: (next?: ThemeConfig) => void;
  resetConfig: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  config: DEFAULT_THEME_CONFIG,
  toggleTheme: () => {},
  setMode: () => {},
  updateConfig: () => {},
  saveConfig: () => {},
  resetConfig: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

function applyThemeToDocument(config: ThemeConfig) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', config.mode);
  root.setAttribute('data-style', config.style);
  root.classList.toggle('dark', config.mode === 'dark');

  const vars = resolveThemeCssVariables(config);
  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v);
  }
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (failureCount, err) => {
              const status = (err as { status?: number })?.status;
              if (status === 401 || status === 403 || status === 404) return false;
              return failureCount < 2;
            },
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const [config, setConfig] = useState<ThemeConfig>(DEFAULT_THEME_CONFIG);

  useEffect(() => {
    let initial = DEFAULT_THEME_CONFIG;
    try {
      const savedRaw = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as Partial<ThemeConfig>;
        initial = {
          ...DEFAULT_THEME_CONFIG,
          ...parsed,
          mode: parsed.mode === 'dark' ? 'dark' : 'light',
        };
      } else {
        const legacy = window.localStorage.getItem(LEGACY_THEME_KEY);
        if (legacy === 'dark' || legacy === 'light') {
          initial = { ...DEFAULT_THEME_CONFIG, mode: legacy };
        }
      }
    } catch {
      initial = DEFAULT_THEME_CONFIG;
    }

    setConfig(initial);
    applyThemeToDocument(initial);
  }, []);

  const persist = useCallback((next: ThemeConfig) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(next));
      window.localStorage.setItem(LEGACY_THEME_KEY, next.mode);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const setMode = useCallback(
    (mode: ThemeMode) => {
      setConfig((prev) => {
        const next: ThemeConfig = { ...prev, mode };
        applyThemeToDocument(next);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const toggleTheme = useCallback(() => {
    setConfig((prev) => {
      const next: ThemeConfig = { ...prev, mode: prev.mode === 'light' ? 'dark' : 'light' };
      applyThemeToDocument(next);
      persist(next);
      return next;
    });
  }, [persist]);

  const updateConfig = useCallback((patch: Partial<ThemeConfig>) => {
    setConfig((prev) => {
      const next: ThemeConfig = { ...prev, ...patch };
      applyThemeToDocument(next);
      return next;
    });
  }, []);

  const saveConfig = useCallback(
    (nextOverride?: ThemeConfig) => {
      setConfig((prev) => {
        const next = nextOverride ?? prev;
        applyThemeToDocument(next);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_THEME_CONFIG);
    applyThemeToDocument(DEFAULT_THEME_CONFIG);
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_THEME_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: config.mode,
        config,
        toggleTheme,
        setMode,
        updateConfig,
        saveConfig,
        resetConfig,
      }}
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ThemeContext.Provider>
  );
}
