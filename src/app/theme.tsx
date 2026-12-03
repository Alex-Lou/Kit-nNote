import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { WUOS_VARS, cssVarsOf, loadFont, readLook, type WuosLook } from "./wuos";

// Same theme switch as MemoCat: data-theme on <html>, remembered on the device.
// With WuOS (our launcher) there, the app follows its theme by default.
export type AppTheme = "neo" | "scrapbook";

/** What the theme button shows: the app's own theme, or WuOS's. */
export type ThemeMode = AppTheme | "wuos";

const KEY = "knote.appTheme";
const FOLLOW_KEY = "knote.followWuos";

function readInitial(): AppTheme {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "neo" || v === "scrapbook") return v;
  } catch {
    /* ignore */
  }
  return "neo";
}

function readFollow(): boolean {
  try {
    return localStorage.getItem(FOLLOW_KEY) !== "0";
  } catch {
    return true;
  }
}

interface AppThemeValue {
  /** Night or paper as shown (with WuOS's theme: whether it is dark or light). */
  theme: AppTheme;
  mode: ThemeMode;
  /** Night → paper → WuOS's theme (when WuOS is there) → night. */
  toggle: () => void;
}

const AppThemeContext = createContext<AppThemeValue | null>(null);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<AppTheme>(readInitial);
  const [follow, setFollow] = useState(readFollow);
  const [look, setLook] = useState<WuosLook | null>(null);

  // WuOS's look: at start and each time the app comes back (it may have changed in WuOS).
  useEffect(() => {
    const read = () => void readLook().then(setLook);
    read();
    const onVisible = () => document.visibilityState === "visible" && read();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const wuos = follow && look ? look : null;

  useEffect(() => {
    const root = document.documentElement;
    // Light or dark follows WuOS too: the note colours and illustrations of that kind.
    root.dataset.theme = wuos ? (wuos.light ? "scrapbook" : "neo") : theme;
    for (const name of WUOS_VARS) root.style.removeProperty(name);
    if (wuos) {
      for (const [name, value] of Object.entries(cssVarsOf(wuos))) root.style.setProperty(name, value);
      void loadFont("text", wuos.font, `WuOS Text ${wuos.font}`).then(
        (ok) => ok && root.style.setProperty("--font-body", `"WuOS Text ${wuos.font}", "Inter", system-ui, sans-serif`),
      );
      void loadFont("digits", wuos.digits, `WuOS Digits ${wuos.digits}`).then(
        (ok) => ok && root.style.setProperty("--font-display", `"WuOS Digits ${wuos.digits}", "Inter", sans-serif`),
      );
    }
    try {
      localStorage.setItem(KEY, theme);
      localStorage.setItem(FOLLOW_KEY, follow ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [theme, follow, wuos]);

  const mode: ThemeMode = wuos ? "wuos" : theme;
  const toggle = useCallback(() => {
    if (mode === "wuos") {
      setFollow(false);
      setTheme("neo");
    } else if (mode === "neo") {
      setFollow(false);
      setTheme("scrapbook");
    } else if (look) {
      setFollow(true);
    } else {
      setFollow(false);
      setTheme("neo");
    }
  }, [mode, look]);
  const shown: AppTheme = wuos ? (wuos.light ? "scrapbook" : "neo") : theme;
  const value = useMemo(() => ({ theme: shown, mode, toggle }), [shown, mode, toggle]);
  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}

export function useAppTheme(): AppThemeValue {
  const ctx = useContext(AppThemeContext);
  if (!ctx) throw new Error("useAppTheme must be used within AppThemeProvider");
  return ctx;
}
