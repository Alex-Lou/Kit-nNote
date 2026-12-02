import { isTauri } from "@tauri-apps/api/core";
import type { Note } from "./types";

/**
 * Where notes are persisted. The in-memory list in useNotes is what the UI
 * shows; this is the durable copy it writes through to.
 */
export interface NotesStore {
  /** Every note not deleted. Notes left deleted by the last session are purged first. */
  loadAll(): Promise<Note[]>;
  /** Insert or replace a note (also brings a deleted note back). */
  save(note: Note): Promise<void>;
  /** Mark a note deleted; it stays recoverable with save() until the next launch. */
  remove(id: string, at: number): Promise<void>;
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
}

function safeJsonArray<T>(text: string): T[] {
  try {
    const v = JSON.parse(text);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function fromRow(r: Row): Note {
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
  };
}

async function sqliteStore(): Promise<NotesStore> {
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  // Same URL as DB_URL in src-tauri/src/lib.rs, where the migrations run.
  const db = await Database.load("sqlite:knote.db");

  return {
    async loadAll() {
      await db.execute("DELETE FROM notes WHERE deleted_at IS NOT NULL");
      const rows = await db.select<Row[]>("SELECT * FROM notes");
      return rows.map(fromRow);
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
    async loadAll() {
      const all = read();
      for (const [id, n] of Object.entries(all)) if (n.deletedAt) delete all[id];
      write(all);
      return Object.values(all);
    },
    async save(n) {
      const all = read();
      all[n.id] = { ...n };
      write(all);
    },
    async remove(id, at) {
      const all = read();
      if (all[id]) all[id].deletedAt = at;
      write(all);
    },
  };
}

export function openStore(): Promise<NotesStore> {
  return isTauri() ? sqliteStore() : Promise.resolve(browserStore());
}
