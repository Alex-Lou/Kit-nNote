import { Icon } from "../components/Icon";
import type { Note } from "./types";

const MAX_ITEMS = 6;

/** A note in the list: title, a preview of its text or items, its tags. */
export function NoteCard({ note, onOpen }: { note: Note; onOpen: () => void }) {
  const tinted = note.color !== "none";
  const open = note.items.filter((i) => !i.done && i.text.trim());
  const done = note.items.filter((i) => i.done && i.text.trim());

  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ ["--note" as string]: `var(--note-${note.color})` }}
      className={`card mb-3 block w-full break-inside-avoid p-4 text-left transition-transform active:scale-[0.98] ${
        tinted ? "note-tinted" : ""
      }`}
    >
      <div className="flex items-start gap-2">
        {note.title.trim() && (
          <h3 className="min-w-0 flex-1 break-words font-display text-lg font-semibold leading-snug">{note.title}</h3>
        )}
        {note.pinned && <Icon name="pin" size={16} className="ml-auto mt-1 shrink-0 text-primary" />}
      </div>

      {note.kind === "text" && note.body.trim() && (
        <p className="mt-1 line-clamp-[8] whitespace-pre-line break-words text-sm text-text-muted">{note.body}</p>
      )}

      {note.kind === "checklist" && (open.length > 0 || done.length > 0) && (
        <ul className="mt-2 space-y-1 text-sm">
          {open.slice(0, MAX_ITEMS).map((i) => (
            <li key={i.id} className="flex items-start gap-2">
              <span className="mt-0.5 h-4 w-4 shrink-0 rounded-[5px] border-2 border-[var(--note)] opacity-80" />
              <span className="min-w-0 break-words">{i.text}</span>
            </li>
          ))}
          {open.length > MAX_ITEMS && <li className="text-text-muted">+ {open.length - MAX_ITEMS} autres</li>}
          {done.length > 0 && (
            <li className="text-text-muted">
              {done.length} cochée{done.length > 1 ? "s" : ""}
            </li>
          )}
        </ul>
      )}

      {note.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {note.tags.map((t) => (
            <span key={t} className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-text-muted">
              #{t}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}
