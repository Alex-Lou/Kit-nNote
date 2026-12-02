import { isTauri } from "@tauri-apps/api/core";

/** Copy text: the clipboard plugin in the app, the browser API in dev. */
export async function copyText(text: string): Promise<void> {
  if (isTauri()) {
    const { writeText } = await import("@tauri-apps/plugin-clipboard-manager");
    await writeText(text);
  } else {
    await navigator.clipboard.writeText(text);
  }
}
