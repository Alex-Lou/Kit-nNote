import { invoke, isTauri } from "@tauri-apps/api/core";

/**
 * Open the phone's share sheet with some text (Messages, mail, WhatsApp…).
 * In the app: our small native plugin (the Android WebView has no
 * navigator.share). In a browser: the Web Share API when there is one.
 * Returns false if sharing is not possible here.
 */
export async function shareText(text: string, title: string): Promise<boolean> {
  if (isTauri()) {
    await invoke("plugin:share|share_text", { text, title });
    return true;
  }
  if (typeof navigator.share !== "function") return false;
  try {
    await navigator.share({ text, title: title || undefined });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return true; // closed by the user
    throw e;
  }
  return true;
}
