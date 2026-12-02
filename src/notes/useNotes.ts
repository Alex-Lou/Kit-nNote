import { useCallback, useEffect, useRef, useState } from "react";
import { mergeNotes } from "./backup";
import { openStore, type NotesStore } from "./store";
import type { Note } from "./types";

export type LoadState = "loading" | "ready" | "error";

/**
 * The notes, held in memory (the single source of truth for the UI) and
 * written through to the store. Writes are queued one after the other so a
 * slow write can never land after, and overwrite, a newer one.
 */
export function useNotes(onWriteError: (message: string) => void) {
  const [notes, setNotes] = useState<Note[]>([]);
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
        const loaded = await store.loadAll();
        if (alive) {
          setNotes(loaded);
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

  const save = useCallback(
    (note: Note) => {
      setNotes((all) => {
        const i = all.findIndex((n) => n.id === note.id);
        if (i === -1) return [note, ...all];
        const next = all.slice();
        next[i] = note;
        return next;
      });
      enqueue((s) => s.save(note));
    },
    [enqueue],
  );

  /** Delete a note; returns a function that brings it back. */
  const remove = useCallback(
    (note: Note): (() => void) => {
      setNotes((all) => all.filter((n) => n.id !== note.id));
      enqueue((s) => s.remove(note.id, Date.now()));
      return () => save(note);
    },
    [enqueue, save],
  );

  /** Merge notes from a backup; returns how many were added or updated. */
  const importNotes = useCallback(
    (incoming: Note[]): number => {
      const { changed } = mergeNotes(notes, incoming);
      setNotes((all) => mergeNotes(all, incoming).merged);
      for (const n of changed) enqueue((s) => s.save(n));
      return changed.length;
    },
    [notes, enqueue],
  );

  return { notes, state, save, remove, importNotes };
}
