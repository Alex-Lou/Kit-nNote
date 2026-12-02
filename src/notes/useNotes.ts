import { useCallback, useEffect, useRef, useState } from "react";
import { mergeNotes } from "./backup";
import { openStore, type NotesStore } from "./store";
import type { TrashedNote } from "./trash";
import type { Note } from "./types";

export type LoadState = "loading" | "ready" | "error";

/**
 * The notes and the trash, held in memory (the single source of truth for
 * the UI) and written through to the store. Writes are queued one after the
 * other so a slow write can never land after, and overwrite, a newer one.
 */
export function useNotes(onWriteError: (message: string) => void) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [trash, setTrash] = useState<TrashedNote[]>([]);
  const [state, setState] = useState<LoadState>("loading");
  const storeRef = useRef<NotesStore | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const onError = useRef(onWriteError);
  onError.current = onWriteError;

  useEffect(() => {
    let alive = true;
    openStore()
      .then(async (store) => {
        storeRef.current = store;
        const loaded = await store.loadAll(Date.now());
        if (alive) {
          setNotes(loaded.notes);
          setTrash(loaded.trash);
          setState("ready");
        }
      })
      .catch((e) => {
        console.error("[notes] load failed", e);
        if (alive) setState("error");
      });
    return () => {
      alive = false;
    };
  }, []);

  const enqueue = useCallback((write: (store: NotesStore) => Promise<void>) => {
    queue.current = queue.current.then(async () => {
      const store = storeRef.current;
      if (!store) return;
      try {
        await write(store);
      } catch (e) {
        console.error("[notes] write failed", e);
        onError.current("Impossible d'enregistrer. Réessaie dans un instant.");
      }
    });
  }, []);

  /** Save a note (new, edited, or back from the trash). */
  const save = useCallback(
    (note: Note) => {
      setNotes((all) => {
        const i = all.findIndex((n) => n.id === note.id);
        if (i === -1) return [note, ...all];
        const next = all.slice();
        next[i] = note;
        return next;
      });
      setTrash((t) => t.filter((n) => n.id !== note.id));
      enqueue((s) => s.save(note));
    },
    [enqueue],
  );

  /** Move a note to the trash; returns a function that brings it back. */
  const remove = useCallback(
    (note: Note): (() => void) => {
      const at = Date.now();
      setNotes((all) => all.filter((n) => n.id !== note.id));
      setTrash((t) => [{ ...note, deletedAt: at }, ...t.filter((n) => n.id !== note.id)]);
      enqueue((s) => s.remove(note.id, at));
      return () => save(note);
    },
    [enqueue, save],
  );

  /** Bring a note back from the trash. */
  const restore = useCallback(
    ({ deletedAt: _, ...note }: TrashedNote) => save(note),
    [save],
  );

  /** Erase notes from the trash for good. */
  const purge = useCallback(
    (ids: string[]) => {
      setTrash((t) => t.filter((n) => !ids.includes(n.id)));
      for (const id of ids) enqueue((s) => s.purge(id));
    },
    [enqueue],
  );

  /** Merge notes from a backup; returns how many were added or updated. */
  const importNotes = useCallback(
    (incoming: Note[]): number => {
      const { changed } = mergeNotes(notes, incoming);
      setNotes((all) => mergeNotes(all, incoming).merged);
      // A note of the backup that sits in the trash comes back with it.
      const ids = new Set(changed.map((n) => n.id));
      setTrash((t) => t.filter((n) => !ids.has(n.id)));
      for (const n of changed) enqueue((s) => s.save(n));
      return changed.length;
    },
    [notes, enqueue],
  );

  return { notes, trash, state, save, remove, restore, purge, importNotes };
}
