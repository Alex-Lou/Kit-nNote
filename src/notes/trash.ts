import type { Note } from "./types";

/** A deleted note waits this long in the trash before being erased for good. */
export const TRASH_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface TrashedNote extends Note {
  deletedAt: number;
}

/** Deleted long enough ago to be erased. */
export function isExpired(deletedAt: number, now = Date.now()): boolean {
  return now - deletedAt >= TRASH_DAYS * DAY_MS;
}

/** Whole days left before erasure (at least 1 while still in the trash). */
export function daysLeft(deletedAt: number, now = Date.now()): number {
  return Math.max(1, Math.ceil((deletedAt + TRASH_DAYS * DAY_MS - now) / DAY_MS));
}

/** Remind to export when there is something to lose and the last export is old or missing. */
export const BACKUP_REMIND_DAYS = 14;
export function backupIsDue(lastBackup: number | null, noteCount: number, now = Date.now()): boolean {
  if (noteCount === 0) return false;
  return lastBackup === null || now - lastBackup >= BACKUP_REMIND_DAYS * DAY_MS;
}

/** "aujourd'hui", "hier", "il y a 5 jours". */
export function daysAgo(ts: number, now = Date.now()): string {
  const d = Math.floor((now - ts) / DAY_MS);
  if (d <= 0) return "aujourd'hui";
  if (d === 1) return "hier";
  return `il y a ${d} jours`;
}
