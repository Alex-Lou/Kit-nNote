export type NoteKind = "text" | "checklist";

/** Colour names, mapped to tokens in styles/tokens.css (--note-<name>). */
export const NOTE_COLORS = ["none", "rose", "violet", "cyan", "sage", "sun", "coral"] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Note {
  id: string;
  kind: NoteKind;
  title: string;
  /** Text of a "text" note. */
  body: string;
  /** Items of a "checklist" note. */
  items: ChecklistItem[];
  color: NoteColor;
  tags: string[];
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export function newId(): string {
  return crypto.randomUUID();
}

export function emptyNote(kind: NoteKind = "text", now = Date.now()): Note {
  return {
    id: newId(),
    kind,
    title: "",
    body: "",
    items: kind === "checklist" ? [{ id: newId(), text: "", done: false }] : [],
    color: "none",
    tags: [],
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };
}

/** A note with nothing typed in it is not worth keeping. */
export function isBlank(note: Note): boolean {
  return (
    note.title.trim() === "" &&
    note.body.trim() === "" &&
    note.items.every((i) => i.text.trim() === "") &&
    note.tags.length === 0
  );
}

/** Switch a note between text and checklist without losing what was typed:
 *  each line becomes an item, and each item a line. */
export function convertKind(note: Note, kind: NoteKind): Note {
  if (note.kind === kind) return note;
  if (kind === "checklist") {
    const lines = note.body.split("\n").filter((l) => l.trim() !== "");
    const items = (lines.length ? lines : [""]).map((text) => ({ id: newId(), text, done: false }));
    return { ...note, kind, items, body: "" };
  }
  const body = note.items
    .map((i) => i.text)
    .filter((t) => t.trim() !== "")
    .join("\n");
  return { ...note, kind, body, items: [] };
}

/** Tags are compared case-insensitively and stored trimmed, without "#". */
export function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, "").trim().toLowerCase();
}

/** A note as plain text, to paste in a message: the title, then the text
 *  or the list in the order shown (☐ to do, then ☑ done). Tags are left out. */
export function noteToText(note: Note): string {
  const content =
    note.kind === "checklist"
      ? [...note.items.filter((i) => !i.done), ...note.items.filter((i) => i.done)] // as shown: to do first
          .filter((i) => i.text.trim())
          .map((i) => `${i.done ? "☑" : "☐"} ${i.text.trim()}`)
          .join("\n")
      : note.body.trim();
  return [note.title.trim(), content].filter(Boolean).join("\n\n");
}
