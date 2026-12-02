import type { Note } from "./types";

export interface NoteFilter {
  query: string;
  tag: string | null;
}

/** Lowercase and strip accents, so "ete" finds "Été". */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function haystack(note: Note): string {
  return fold([note.title, note.body, ...note.items.map((i) => i.text), ...note.tags].join("\n"));
}

/** Notes matching the filter, pinned first, then most recently edited.
 *  Every word of the query must appear somewhere in the note. */
export function filterNotes(notes: Note[], filter: NoteFilter): Note[] {
  const words = fold(filter.query).split(/\s+/).filter(Boolean);
  return notes
    .filter((n) => filter.tag === null || n.tags.includes(filter.tag))
    .filter((n) => {
      if (words.length === 0) return true;
      const text = haystack(n);
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
}

/** Every tag in use, alphabetically. */
export function allTags(notes: Note[]): string[] {
  return [...new Set(notes.flatMap((n) => n.tags))].sort((a, b) => a.localeCompare(b, "fr"));
}
