import { NOTE_COLORS, normalizeTag, noteToText, type ChecklistItem, type Note, type NoteColor } from "./types";

/** Backup file format. Bump `version` (and keep reading the old one) if the
 *  shape ever changes. */
export interface BackupFile {
  app: "kit-nnote";
  version: 1;
  exportedAt: number;
  notes: Note[];
}

export function toBackup(notes: Note[], now = Date.now()): string {
  const file: BackupFile = { app: "kit-nnote", version: 1, exportedAt: now, notes };
  return JSON.stringify(file, null, 2);
}

export class BackupError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

function parseItem(v: unknown): ChecklistItem | null {
  if (!isObj(v) || typeof v.id !== "string") return null;
  return { id: v.id, text: str(v.text), done: v.done === true };
}

/** Validate one note from an untrusted file. Unknown or broken fields fall
 *  back to safe defaults; a note without an id is rejected. */
function parseNote(v: unknown, now: number): Note | null {
  if (!isObj(v) || typeof v.id !== "string" || v.id === "") return null;
  const kind = v.kind === "checklist" ? "checklist" : "text";
  const color = NOTE_COLORS.includes(v.color as NoteColor) ? (v.color as NoteColor) : "none";
  const items = Array.isArray(v.items) ? v.items.map(parseItem).filter((i) => i !== null) : [];
  const tags = Array.isArray(v.tags)
    ? [...new Set(v.tags.filter((t): t is string => typeof t === "string").map(normalizeTag))].filter(Boolean)
    : [];
  const createdAt = num(v.createdAt, now);
  return {
    id: v.id,
    kind,
    title: str(v.title),
    body: str(v.body),
    items,
    color,
    tags,
    pinned: v.pinned === true,
    createdAt,
    updatedAt: num(v.updatedAt, createdAt),
  };
}

/** Read a backup file. Throws BackupError with a message for the user if the
 *  file is not a Kit-nNote backup. */
export function parseBackup(text: string, now = Date.now()): Note[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError("Ce fichier n'est pas une sauvegarde lisible.");
  }
  if (!isObj(data) || data.app !== "kit-nnote" || !Array.isArray(data.notes)) {
    throw new BackupError("Ce fichier n'est pas une sauvegarde Kit-nNote.");
  }
  if (data.version !== 1) {
    throw new BackupError("Cette sauvegarde vient d'une version plus récente de l'app.");
  }
  return data.notes.map((n) => parseNote(n, now)).filter((n): n is Note => n !== null);
}

/** Merge imported notes into the current ones: a note is identified by its
 *  id, and the most recently edited version wins. Nothing is ever deleted. */
export function mergeNotes(current: Note[], incoming: Note[]): { merged: Note[]; changed: Note[] } {
  const byId = new Map(current.map((n) => [n.id, n]));
  const changed: Note[] = [];
  for (const n of incoming) {
    const existing = byId.get(n.id);
    if (!existing || n.updatedAt > existing.updatedAt) {
      byId.set(n.id, n);
      changed.push(n);
    }
  }
  return { merged: [...byId.values()], changed };
}

/**
 * Every note as one readable text file (not a backup: it cannot be restored).
 * Pinned notes first, then the most recently edited; each with its tags and
 * date, lists as ☐ / ☑.
 */
export function notesToText(notes: Note[], now = Date.now()): string {
  const fmt = (ts: number) => new Date(ts).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const sorted = [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  const line = "─".repeat(24);
  const parts = sorted.map((n) => {
    const head = [n.title.trim() || "(sans titre)", n.pinned ? "· épinglée" : "", n.tags.length ? "· " + n.tags.map((t) => `#${t}`).join(" ") : ""]
      .filter(Boolean)
      .join(" ");
    const body = noteToText({ ...n, title: "" });
    return `${line}\n${head}\nmodifiée le ${fmt(n.updatedAt)}\n\n${body || "(vide)"}`;
  });
  const count = notes.length > 1 ? `${notes.length} notes` : `${notes.length} note`;
  return `Kit-nNote — ${count} — exportées le ${fmt(now)}\n\n${parts.join("\n\n")}\n`;
}
