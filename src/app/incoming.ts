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
  const value = await invoke<Partial<Incoming> | null>("plugin:share|take_incoming");
  switch (value?.kind) {
    case "file":
    case "text":
    case "error":
      return value as Incoming;
    default:
      return null;
  }
}
