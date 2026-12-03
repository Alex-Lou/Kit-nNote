import { invoke, isTauri } from "@tauri-apps/api/core";

/** What the app was opened with from another app ("Ouvrir avec", "Partager"). */
export type Incoming =
  | { kind: "file"; name: string; mime: string; text: string }
  | { kind: "text"; text: string; subject: string }
  | { kind: "error"; message: string };

/**
 * The file or text the app was opened with, once (the next call gives
 * nothing). Only in the Android app; null anywhere else or when there is
 * nothing.
 */
export async function takeIncoming(): Promise<Incoming | null> {
  if (!isTauri()) return null;
  return asIncoming(await invoke("plugin:share|take_incoming"));
}

/** What the native side sent, or null when it is nothing we know. */
function asIncoming(value: unknown): Incoming | null {
  const kind = (value as Partial<Incoming> | null)?.kind;
  return kind === "file" || kind === "text" || kind === "error" ? (value as Incoming) : null;
}

/**
 * "Ouvrir un fichier": Fold-Up when it is installed, the phone's file picker
 * otherwise. Gives the file read the same way as one opened from another
 * app; null when the user cancels. In a browser (dev preview): a file input.
 */
export async function pickFile(): Promise<Incoming | null> {
  if (!isTauri()) {
    return new Promise((resolve) => {
      const input = Object.assign(document.createElement("input"), { type: "file" });
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return resolve(null);
        file.text().then(
          (text) => resolve({ kind: "file", name: file.name, mime: file.type, text }),
          () => resolve({ kind: "error", message: "Impossible de lire ce fichier." }),
        );
      };
      input.click();
    });
  }
  return asIncoming(await invoke("plugin:share|pick_file"));
}
