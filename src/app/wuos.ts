import { invoke, isTauri } from "@tauri-apps/api/core";

/**
 * WuOS, our launcher (contract v1, docs/famille.md in WuOS): its theme's
 * colours and fonts, followed when « Suivre WuOS » is on, and « Mettre à
 * jour » through it. Without WuOS (or in a browser) nothing is found and the
 * app keeps its own theme.
 */

export interface WuosLook {
  light: boolean;
  colors: Record<string, string>;
  /** The fonts' names in WuOS (WUOS, ROUND, LEXEND…): a new name, a new file. */
  font: string;
  digits: string;
}

const COLORS = ["bg", "elev1", "elev2", "surface", "text", "text2", "accent", "accent2", "onAccent", "danger", "line"];

/** WuOS's answer as a look, or null (not found, another version, a colour missing). */
export function lookOf(raw: unknown): WuosLook | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.found !== true || r.version !== 1) return null;
  const colors = (r.colors ?? {}) as Record<string, unknown>;
  if (!COLORS.every((c) => typeof colors[c] === "string")) return null;
  return {
    light: r.light === 1,
    colors: colors as Record<string, string>,
    font: String(r.font ?? ""),
    digits: String(r.digits ?? ""),
  };
}

/** The CSS roles (tokens.css, level 2) in WuOS's colours. */
export function cssVarsOf(look: WuosLook): Record<string, string> {
  const c = look.colors;
  const mix = `color-mix(in srgb, ${c.accent} 50%, ${c.accent2})`;
  const a = (colour: string, pct: number) => `color-mix(in srgb, ${colour} ${pct}%, transparent)`;
  const glows = look.light ? [12, 8, 0] : [24, 16, 14];
  return {
    "--color-bg": c.bg,
    "--color-bg-2": c.elev1,
    "--color-surface": c.surface,
    "--color-surface-2": c.elev2,
    "--color-border": c.line,
    "--color-text": c.text,
    "--color-text-muted": c.text2,
    "--color-primary": c.accent,
    "--color-primary-foreground": c.onAccent,
    "--color-accent": c.accent2,
    "--color-accent-2": mix,
    "--color-danger": c.danger,
    "--grad": `linear-gradient(135deg, ${c.accent} 0%, ${mix} 52%, ${c.accent2} 100%)`,
    "--glow": `0 0 26px ${a(c.accent, 35)}`,
    "--app-bg": [
      `radial-gradient(62vw 62vw at 8% -12%, ${a(c.accent2, glows[0])}, transparent 60%)`,
      `radial-gradient(52vw 52vw at 112% 8%, ${a(c.accent, glows[1])}, transparent 60%)`,
      `radial-gradient(46vw 46vw at 50% 122%, ${a(c.accent, glows[2])}, transparent 60%)`,
      // bg2 (optional, added later): WuOS's background gradient; plain when absent.
      c.bg2 && c.bg2 !== c.bg ? `linear-gradient(135deg, ${c.bg}, ${c.bg2})` : c.bg,
    ].join(", "),
    "--illu-g1": c.accent,
    "--illu-g2": mix,
    "--illu-g3": c.accent2,
  };
}

/** Every variable [cssVarsOf] sets (and the fonts'), to take them all back. */
export const WUOS_VARS = [...Object.keys(cssVarsOf({ light: false, colors: Object.fromEntries(COLORS.map((k) => [k, "#000"])), font: "", digits: "" })), "--font-body", "--font-display"];

export async function readLook(): Promise<WuosLook | null> {
  if (!isTauri()) return null;
  try {
    return lookOf(await invoke("plugin:wuos|look"));
  } catch {
    return null;
  }
}

/** Loads one of WuOS's fonts under [family] (once per font name); false if it can't. */
const loaded = new Map<string, Promise<boolean>>();
export function loadFont(which: "text" | "digits", name: string, family: string): Promise<boolean> {
  const key = `${family}:${name}`;
  let done = loaded.get(key);
  if (!done) {
    done = (async () => {
      try {
        const res = (await invoke("plugin:wuos|font", { which })) as { data?: string };
        if (!res?.data) return false;
        const bytes = Uint8Array.from(atob(res.data), (ch) => ch.charCodeAt(0));
        const face = new FontFace(family, bytes, { weight: "100 900" });
        await face.load();
        document.fonts.add(face);
        return true;
      } catch {
        return false;
      }
    })();
    loaded.set(key, done);
  }
  return done;
}

/** « Mettre à jour » through WuOS; false when WuOS is missing (then the download link). */
export async function updateThroughWuos(): Promise<boolean> {
  if (!isTauri()) return false;
  try {
    return ((await invoke("plugin:wuos|update")) as { ok?: boolean })?.ok === true;
  } catch {
    return false;
  }
}
