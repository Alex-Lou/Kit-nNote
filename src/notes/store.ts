import { isTauri } from "@tauri-apps/api/core";
import { isExpired, TRASH_DAYS, type TrashedNote } from "./trash";
import type { Note } from "./types";

/**
 * Where notes are persisted. The in-memory list in useNotes is what the UI
 * shows; this is the durable copy it writes through to.
 */
export interface NotesStore {
  /** The notes, and the trash. Notes in the trash for TRASH_DAYS are erased first. */
  loadAll(now: number): Promise<{ notes: Note[]; trash: TrashedNote[] }>;
  /** Insert or replace a note (also brings a note back from the trash). */
  save(note: Note): Promise<void>;
  /** Move a note to the trash; save() brings it back. */
  remove(id: string, at: number): Promise<void>;
  /** Erase a note for good — only ever one already in the trash. */
  purge(id: string): Promise<void>;
}

function split(all: (Note & { deletedAt?: number | null })[]): { notes: Note[]; trash: TrashedNote[] } {
  const notes: Note[] = [];
  const trash: TrashedNote[] = [];
  for (const { deletedAt, ...n } of all) {
    if (deletedAt == null) notes.push(n);
    else trash.push({ ...n, deletedAt });
  }
  return { notes, trash };
}

// ---------------------------------------------------------------- SQLite --

interface Row {
  id: string;
  kind: string;
  title: string;
  body: string;
  items: string;
  color: string;
  tags: string;
  pinned: number;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

function safeJsonArray<T>(text: string): T[] {
  try {
    const v = JSON.parse(text);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function fromRow(r: Row): Note & { deletedAt: number | null } {
  return {
    id: r.id,
    kind: r.kind === "checklist" ? "checklist" : "text",
    title: r.title,
    body: r.body,
    items: safeJsonArray(r.items),
    color: r.color as Note["color"],
    tags: safeJsonArray(r.tags),
    pinned: r.pinned === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

async function sqliteStore(): Promise<NotesStore> {
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  // Same URL as DB_URL in src-tauri/src/lib.rs, where the migrations run.
  const db = await Database.load("sqlite:knote.db");

  return {
    async loadAll(now) {
      const cutoff = now - TRASH_DAYS * 24 * 60 * 60 * 1000;
      await db.execute("DELETE FROM notes WHERE deleted_at IS NOT NULL AND deleted_at <= $1", [cutoff]);
      const rows = await db.select<Row[]>("SELECT * FROM notes");
      return split(rows.map(fromRow));
    },
    async save(n) {
      await db.execute(
        `INSERT INTO notes (id, kind, title, body, items, color, tags, pinned, created_at, updated_at, deleted_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NULL)
         ON CONFLICT(id) DO UPDATE SET
           kind = excluded.kind, title = excluded.title, body = excluded.body,
           items = excluded.items, color = excluded.color, tags = excluded.tags,
           pinned = excluded.pinned, updated_at = excluded.updated_at, deleted_at = NULL`,
        [
          n.id,
          n.kind,
          n.title,
          n.body,
          JSON.stringify(n.items),
          n.color,
          JSON.stringify(n.tags),
          n.pinned ? 1 : 0,
          n.createdAt,
          n.updatedAt,
        ],
      );
    },
    async remove(id, at) {
      await db.execute("UPDATE notes SET deleted_at = $1 WHERE id = $2", [at, id]);
    },
    async purge(id) {
      await db.execute("DELETE FROM notes WHERE id = $1 AND deleted_at IS NOT NULL", [id]);
    },
  };
}

// ------------------------------------------------- Browser (dev preview) --

/** Used only when the UI runs in a plain browser (npm run dev), so the
 *  design can be tried without a phone. The app itself always uses SQLite. */
function browserStore(): NotesStore {
  const KEY = "knote.dev.notes";
  const read = (): Record<string, Note & { deletedAt?: number }> => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? "{}");
    } catch {
      return {};
    }
  };
  const write = (all: ReturnType<typeof read>) => localStorage.setItem(KEY, JSON.stringify(all));

  return {
    async loadAll(now) {
      const all = read();
      for (const [id, n] of Object.entries(all)) if (n.deletedAt && isExpired(n.deletedAt, now)) delete all[id];
      write(all);
      return split(Object.values(all));
    },
    async save(n) {
      const all = read();
      all[n.id] = { ...n, deletedAt: undefined };
      write(all);
    },
    async remove(id, at) {
      const all = read();
      if (all[id]) all[id].deletedAt = at;
      write(all);
    },
    async purge(id) {
      const all = read();
      if (all[id]?.deletedAt) delete all[id];
      write(all);
    },
  };
}

export function openStore(): Promise<NotesStore> {
  return isTauri() ? sqliteStore() : Promise.resolve(browserStore());
}
