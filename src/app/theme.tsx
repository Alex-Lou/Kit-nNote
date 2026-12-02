import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

// Same theme switch as MemoCat: data-theme on <html>, remembered on the device.
export type AppTheme = "neo" | "scrapbook";

const KEY = "knote.appTheme";

function readInitial(): AppTheme {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "neo" || v === "scrapbook") return v;
  } catch {
    /* ignore */
  }
  return "neo";
}

interface AppThemeValue {
  theme: AppTheme;
  toggle: () => void;
}

const AppThemeContext = createContext<AppThemeValue | null>(null);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<AppTheme>(readInitial);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const toggle = useCallback(() => setTheme((t) => (t === "neo" ? "scrapbook" : "neo")), []);
  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}

export function useAppTheme(): AppThemeValue {
  const ctx = useContext(AppThemeContext);
  if (!ctx) throw new Error("useAppTheme must be used within AppThemeProvider");
  return ctx;
}
