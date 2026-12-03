import { isTauri } from "@tauri-apps/api/core";
import { updateThroughWuos } from "./wuos";

/**
 * "Is there a newer APK?" — the app's only network call.
 *
 * Every APK is built by CI with its build number baked in (VITE_BUILD) and
 * published as a release tagged `v<version>-build.<n>`. At launch the app
 * reads the latest release's tag; if its number is higher, a small button
 * offers the download. Offline, rate-limited or any other failure: nothing
 * is shown, nothing breaks.
 */

const REPO = "Alex-Lou/Kit-nNote";
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/Kit-nNote.apk`;
const LATEST_API = `https://api.github.com/repos/${REPO}/releases/latest`;

/** This build's number, or null for a local build (which never checks). */
export function currentBuild(): number | null {
  const n = Number(import.meta.env.VITE_BUILD);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** The build number in a release tag such as "v0.1.0-build.42". */
export function buildOfTag(tag: unknown): number | null {
  if (typeof tag !== "string") return null;
  const m = /-build\.(\d+)$/.exec(tag);
  return m ? Number(m[1]) : null;
}

export async function isUpdateAvailable(): Promise<boolean> {
  const mine = currentBuild();
  if (mine === null || !isTauri()) return false;
  try {
    const res = await fetch(LATEST_API, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) return false;
    const latest = buildOfTag((await res.json())?.tag_name);
    return latest !== null && latest > mine;
  } catch {
    return false;
  }
}

/**
 * Through WuOS when it is there (it downloads, Android asks « Mettre à jour ? »);
 * else opens the APK download in the system browser. True if WuOS took it.
 */
export async function openUpdate(): Promise<boolean> {
  if (await updateThroughWuos()) return true;
  const { openUrl } = await import("@tauri-apps/plugin-opener");
  await openUrl(APK_URL);
  return false;
}
