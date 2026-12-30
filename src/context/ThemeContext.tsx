import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { API_BASE_URL } from '@/utils/api';
import { flushSync } from 'react-dom';
import { useAuth } from './AuthContext';

export type Theme = 'light' | 'dark' | 'system';
export type Accent = 'graphite' | 'blue' | 'purple' | 'matte-black';

export interface ThemeTransitionOrigin {
  x: number;
  y: number;
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
};

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme, origin?: ThemeTransitionOrigin) => void;
  isDarkMode: boolean;
  accent: Accent;
  setAccent: (accent: Accent) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function applyRootThemeClass(isDark: boolean) {
  const root = window.document.documentElement;
  const body = window.document.body;

  if (isDark) {
    root.classList.add('dark');
    body.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    body.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, getAuthHeaders } = useAuth();
  
  // Theme state
  const [theme, setThemeState] = useState<Theme>(() => {
    return (localStorage.getItem('cubora_theme') as Theme) || 'dark';
  });

  // Accent state - defaulting to 'graphite' and persisting in localStorage.themeAccent
  const [accent, setAccentState] = useState<Accent>(() => {
    return (localStorage.getItem('themeAccent') as Accent) || 'graphite';
  });

  const [systemDark, setSystemDark] = useState(() => 
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  // Sync theme with backend settings if user is logged in
  const hasUserToggledRef = React.useRef<boolean>(false);

  useEffect(() => {
    if (token) {
      let isMounted = true;
      const fetchBackendTheme = async () => {
        try {
          const res = await fetch(`${API_BASE_URL}/settings`, {
            headers: getAuthHeaders(),
          });
          const data = await res.json();
          if (isMounted && !hasUserToggledRef.current && data.success && data.data) {
            if (data.data.theme) {
              const backendTheme = data.data.theme as Theme;
              setThemeState(backendTheme);
              localStorage.setItem('cubora_theme', backendTheme);
            }
            if (data.data.accent) {
              const backendAccent = data.data.accent as Accent;
              setAccentState(backendAccent);
              localStorage.setItem('themeAccent', backendAccent);
            }
          }
        } catch (err) {
          console.error('Failed to fetch theme settings from backend:', err);
        }
      };
      fetchBackendTheme();
      return () => {
        isMounted = false;
      };
    }
  }, [token]);

  const isTransitioningRef = React.useRef<boolean>(false);

  const setTheme = useCallback(async (newTheme: Theme, origin?: ThemeTransitionOrigin) => {
    hasUserToggledRef.current = true;
    localStorage.setItem('cubora_theme', newTheme);

    const nextSystemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const nextIsDark = newTheme === 'system' ? nextSystemDark : newTheme === 'dark';
    const currentIsDark = theme === 'system' ? systemDark : theme === 'dark';
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const vtDoc = document as ViewTransitionDocument;

    if (
      origin &&
      nextIsDark !== currentIsDark &&
      !prefersReducedMotion &&
      !isTransitioningRef.current &&
      typeof vtDoc.startViewTransition === 'function'
    ) {
      const root = window.document.documentElement;
      const maxW = Math.max(
        window.innerWidth,
        document.documentElement.clientWidth,
        window.visualViewport?.width ?? 0
      );
      const maxH = Math.max(
        window.innerHeight,
        document.documentElement.clientHeight,
        window.visualViewport?.height ?? 0
      );
      const x = Math.max(0, Math.min(maxW, origin.x));
      const y = Math.max(0, Math.min(maxH, origin.y));
      const endRadius =
        Math.ceil(Math.hypot(Math.max(x, maxW - x), Math.max(y, maxH - y)) * 1.5) + 12;

      isTransitioningRef.current = true;
      root.classList.add('theme-transitioning');

      try {
        const transition = vtDoc.startViewTransition(() => {
          flushSync(() => {
            setThemeState(newTheme);
          });
          applyRootThemeClass(nextIsDark);
        });

        transition.ready
          .then(() => {
            root.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`
                ]
              },
              {
                duration: 1200,
                easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
                fill: 'forwards',
                pseudoElement: '::view-transition-new(root)'
              }
            );
          })
          .catch(() => {});

        transition.finished.finally(() => {
          root.classList.remove('theme-transitioning');
          isTransitioningRef.current = false;
        });
      } catch {
        root.classList.remove('theme-transitioning');
        isTransitioningRef.current = false;
        setThemeState(newTheme);
        applyRootThemeClass(nextIsDark);
      }
    } else {
      setThemeState(newTheme);
      applyRootThemeClass(nextIsDark);
    }

    // If logged in, sync with backend settings asynchronously
    if (token) {
      try {
        await fetch(`${API_BASE_URL}/settings`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
          },
          body: JSON.stringify({ theme: newTheme }),
        });
      } catch (err) {
        console.error('Failed to sync theme with backend:', err);
      }
    }
  }, [theme, systemDark, token, getAuthHeaders]);

  const setAccent = useCallback((newAccent: Accent) => {
    setAccentState(newAccent);
    localStorage.setItem('themeAccent', newAccent);
  }, []);

  // Derive isDarkMode instantly during render
  const isDarkMode = theme === 'system' ? systemDark : theme === 'dark';

  // Apply root dark/light classes on changes
  useEffect(() => {
    applyRootThemeClass(isDarkMode);
  }, [isDarkMode]);

  // Apply accent class to document element and update browser favicon dynamically
  useEffect(() => {
    const root = window.document.documentElement;
    const body = window.document.body;

    const accentClasses = ['accent-graphite', 'accent-blue', 'accent-purple', 'accent-matte-black'];
    accentClasses.forEach(cls => {
      root.classList.remove(cls);
      body.classList.remove(cls);
    });

    const activeAccentClass = `accent-${accent}`;
    root.classList.add(activeAccentClass);
    body.classList.add(activeAccentClass);

    // Dynamic favicon updates based on accent selection
    const link: HTMLLinkElement | null = document.querySelector("link[rel~='icon']");
    if (link) {
      let faviconUrl = '/favicon.png';
      switch (accent) {
        case 'graphite':
          faviconUrl = '/favicon-grey.png';
          break;
        case 'blue':
          faviconUrl = '/favicon-blue.png';
          break;
        case 'purple':
          faviconUrl = '/favicon-purple.png';
          break;
        case 'matte-black':
          faviconUrl = '/favicon-black.png';
          break;
        default:
          faviconUrl = '/favicon.png';
      }
      link.href = faviconUrl;
    }
  }, [accent]);

  // Listen for system theme changes if set to system
  useEffect(() => {
    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleSystemThemeChange = (e: MediaQueryListEvent) => {
        setSystemDark(e.matches);
      };

      mediaQuery.addEventListener('change', handleSystemThemeChange);
      return () => {
        mediaQuery.removeEventListener('change', handleSystemThemeChange);
      };
    }
  }, [theme]);

  const contextValue = useMemo(
    () => ({ theme, setTheme, isDarkMode, accent, setAccent }),
    [theme, setTheme, isDarkMode, accent, setAccent]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider wrapper.');
  }
  return context;
};
