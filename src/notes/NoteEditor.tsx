import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { copyText } from "../app/clipboard";
import { shareText } from "../app/share";
import { useBackClose } from "../app/useBackClose";
import { Paw } from "../components/CatArt";
import { Icon } from "../components/Icon";
import type { ToastData } from "../components/Toast";
import { ChecklistEditor } from "./ChecklistEditor";
import { ColorPicker } from "./ColorPicker";
import { TagEditor } from "./TagEditor";
import { convertKind, isBlank, noteToText, type Note } from "./types";

const SAVE_DELAY_MS = 400;

/** Browsers that size a textarea to its text by themselves (Chrome 123+). */
const NATIVE_GROW = typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content");

/**
 * Grow a textarea with its text, so the page scrolls instead of the field.
 * Older browsers: shrink then measure, which briefly makes the page shorter;
 * the scroll position is kept, or the view would jump back to the top while
 * typing (seen on some phones).
 */
function autoGrow(el: HTMLTextAreaElement | null) {
  if (!el || NATIVE_GROW) return;
  const scroller = el.closest("main");
  const top = scroller?.scrollTop ?? 0;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
  if (scroller) scroller.scrollTop = top;
}

function formatEdited(ts: number): string {
  const d = new Date(ts);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? `Modifiée à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`
    : `Modifiée le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`;
}

/**
 * Full-screen editor. Saves by itself: shortly after each change, when the
 * app goes to the background, and on close. A note left empty is not kept.
 */
export function NoteEditor({
  initial,
  isNew,
  knownTags,
  onSave,
  onDelete,
  onDiscard,
  onClose,
  notify,
}: {
  initial: Note;
  isNew: boolean;
  knownTags: string[];
  onSave: (note: Note) => void;
  /** The user deleted the note (can be undone). */
  onDelete: (note: Note) => void;
  /** The note was emptied: drop it without a message. */
  onDiscard: (note: Note) => void;
  onClose: () => void;
  notify: (message: string, extra?: Omit<ToastData, "id" | "message">) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [showColors, setShowColors] = useState(false);

  // Latest values for the handlers below (timers, Back button, background).
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const dirty = useRef(false);
  const saved = useRef(!isNew); // the note exists in the store
  const deleted = useRef(false);

  const flush = useCallback(() => {
    if (!dirty.current || deleted.current) return;
    const note = draftRef.current;
    if (isBlank(note)) return; // an empty note is never written
    dirty.current = false;
    saved.current = true;
    onSave(note);
  }, [onSave]);

  const change = (patch: Partial<Note>) => {
    dirty.current = true;
    setDraft((d) => ({ ...d, ...patch, updatedAt: Date.now() }));
  };

  // Debounced autosave.
  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [draft, flush]);

  // The system may kill the app once it is in the background: save first.
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [flush]);

  const close = useBackClose(true, () => {
    if (!deleted.current) {
      if (isBlank(draftRef.current)) {
        if (saved.current) onDiscard(draftRef.current);
      } else {
        flush();
      }
    }
    onClose();
  });

  const copy = async () => {
    try {
      await copyText(noteToText(draftRef.current));
      notify("Note copiée");
    } catch (e) {
      console.error("[editor] copy failed", e);
      notify("Impossible de copier.", { tone: "error" });
    }
  };

  const share = async () => {
    const note = draftRef.current;
    try {
      if (!(await shareText(noteToText(note), note.title.trim()))) {
        await copyText(noteToText(note));
        notify("Partage indisponible ici : note copiée");
      }
    } catch (e) {
      console.error("[editor] share failed", e);
      notify("Impossible de partager.", { tone: "error" });
    }
  };

  const remove = () => {
    deleted.current = true;
    if (saved.current) onDelete(draftRef.current);
    close();
  };

  const titleRef = useRef<HTMLTextAreaElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    autoGrow(titleRef.current);
    autoGrow(bodyRef.current);
  }, [draft.title, draft.body, draft.kind]);

  // A new text note opens with the keyboard on the text.
  useEffect(() => {
    if (isNew && initial.kind === "text") bodyRef.current?.focus();
  }, [isNew, initial.kind]);

  const accent = draft.color === "none" ? "var(--color-text-muted)" : `var(--note-${draft.color})`;
  const tinted = draft.color !== "none";
  const style = {
    "--note": `var(--note-${draft.color})`,
    "--note-accent": accent,
    background: tinted ? undefined : "var(--app-bg)",
  } as CSSProperties;

  return (
    <div
      style={style}
      className={`anim-fade fixed inset-0 z-30 flex flex-col ${tinted ? "note-tinted" : ""}`}
    >
      <header className="glass sticky top-0 z-10 border-x-0 border-t-0 pt-safe">
        <div className="mx-auto flex max-w-content items-center gap-1 px-2 py-1.5">
          <button type="button" onClick={close} aria-label="Retour" className="icon-btn">
            <Icon name="chevronLeft" size={26} />
          </button>
          <div className="flex-1" />
          <button
            type="button"
            onClick={() => change(convertKind(draft, draft.kind === "text" ? "checklist" : "text"))}
            aria-label={draft.kind === "text" ? "Transformer en liste à cocher" : "Transformer en texte"}
            className="icon-btn"
          >
            <Icon name={draft.kind === "text" ? "list" : "text"} />
          </button>
          <button
            type="button"
            onClick={() => setShowColors((s) => !s)}
            aria-label="Couleur"
            aria-expanded={showColors}
            className={`icon-btn ${showColors ? "bg-surface-2 text-text" : ""}`}
          >
            <Icon name="palette" />
          </button>
          <button
            type="button"
            onClick={() => change({ pinned: !draft.pinned })}
            aria-label={draft.pinned ? "Désépingler" : "Épingler"}
            aria-pressed={draft.pinned}
            className={`icon-btn ${draft.pinned ? "text-primary" : ""}`}
          >
            <Paw size={22} />
          </button>
          <button
            type="button"
            onClick={() => void copy()}
            disabled={isBlank(draft)}
            aria-label="Copier le texte"
            className="icon-btn disabled:opacity-40"
          >
            <Icon name="copy" />
          </button>
          <button
            type="button"
            onClick={() => void share()}
            disabled={isBlank(draft)}
            aria-label="Partager la note"
            className="icon-btn disabled:opacity-40"
          >
            <Icon name="share" />
          </button>
          <button type="button" onClick={remove} aria-label="Supprimer la note" className="icon-btn hover:text-danger">
            <Icon name="trash" />
          </button>
        </div>
        {showColors && (
          <div className="anim-fade mx-auto max-w-content px-4 pb-2">
            <ColorPicker value={draft.color} onChange={(color) => change({ color })} />
          </div>
        )}
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-content px-5 pb-16 pt-4">
          <textarea
            ref={titleRef}
            rows={1}
            value={draft.title}
            onChange={(e) => change({ title: e.target.value.replace(/\n/g, " ") })}
            placeholder="Titre"
            aria-label="Titre"
            enterKeyHint="next"
            className="w-full resize-none bg-transparent [field-sizing:content] font-display text-2xl font-semibold leading-tight outline-none placeholder:text-text-muted"
          />

          <div className="mt-3">
            {draft.kind === "text" ? (
              <textarea
                ref={bodyRef}
                value={draft.body}
                onChange={(e) => change({ body: e.target.value })}
                placeholder="Écris ici…"
                aria-label="Texte de la note"
                className="min-h-[40vh] w-full resize-none bg-transparent [field-sizing:content] leading-relaxed outline-none placeholder:text-text-muted"
              />
            ) : (
              <ChecklistEditor
                items={draft.items}
                onChange={(items) => change({ items })}
                onUndoable={(message, undo) => notify(message, { action: { label: "Annuler", run: undo } })}
              />
            )}
          </div>

          <div className="mt-8 border-t border-border pt-4">
            <TagEditor tags={draft.tags} known={knownTags} onChange={(tags) => change({ tags })} />
          </div>

          {!isBlank(draft) && <p className="mt-6 text-center text-xs text-text-muted">{formatEdited(draft.updatedAt)}</p>}
        </div>
      </main>
    </div>
  );
}
