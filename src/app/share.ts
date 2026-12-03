import { invoke, isTauri } from "@tauri-apps/api/core";

/** A safe file name from a note title: no path or reserved characters, not
 *  too long, never empty. Always ends in .txt. */
export function txtFileName(title: string, fallback = "note"): string {
  const base = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, 60)
    .trim();
  return `${base || fallback}.txt`;
}

/**
 * Share some text as a .txt file through the phone's share sheet (WhatsApp,
 * mail, Drive…). In the app: our small native plugin (the Android WebView
 * has no navigator.share). In a browser (dev preview): the Web Share API
 * when it takes files, otherwise a download.
 */
export async function shareFile(text: string, fileName: string): Promise<void> {
  if (isTauri()) {
    await invoke("plugin:share|share_file", { text, fileName });
    return;
  }
  const file = new File([text], fileName, { type: "text/plain" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) throw e; // closed by the user
    }
    return;
  }
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement("a"), { href: url, download: fileName }).click();
  URL.revokeObjectURL(url);
}
