import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Paw } from "../components/CatArt";
import { Icon } from "../components/Icon";
import { newId, type ChecklistItem } from "./types";

/**
 * Items to tick. Enter adds an item below, Backspace on an empty item
 * removes it; ticked items move to the bottom.
 */
export function ChecklistEditor({
  items,
  onChange,
}: {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
}) {
  const refs = useRef(new Map<string, HTMLInputElement>());
  const [focusId, setFocusId] = useState<string | null>(null);

  // Focus an item once it is rendered (a new one, or the one before a removed one).
  useEffect(() => {
    if (!focusId) return;
    refs.current.get(focusId)?.focus();
    setFocusId(null);
  }, [focusId, items]);

  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);

  const update = (id: string, patch: Partial<ChecklistItem>) =>
    onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const insertAfter = (id: string | null) => {
    const item = { id: newId(), text: "", done: false };
    const at = id === null ? 0 : items.findIndex((i) => i.id === id) + 1;
    onChange([...items.slice(0, at), item, ...items.slice(at)]);
    setFocusId(item.id);
  };

  const removeItem = (id: string) => {
    const visible = [...open, ...done];
    const idx = visible.findIndex((i) => i.id === id);
    onChange(items.filter((i) => i.id !== id));
    const prev = visible[idx - 1] ?? visible[idx + 1];
    if (prev) setFocusId(prev.id);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>, item: ChecklistItem) => {
    if (e.key === "Enter") {
      e.preventDefault();
      insertAfter(item.id);
    } else if (e.key === "Backspace" && item.text === "" && items.length > 1) {
      e.preventDefault();
      removeItem(item.id);
    }
  };

  const row = (item: ChecklistItem) => (
    <li key={item.id} className="group flex items-center gap-2">
      <button
        type="button"
        role="checkbox"
        aria-checked={item.done}
        aria-label={item.done ? "Décocher" : "Cocher"}
        onClick={() => update(item.id, { done: !item.done })}
        className="grid h-10 w-10 shrink-0 place-items-center"
      >
        <span
          className={`grid h-6 w-6 place-items-center rounded-[7px] border-2 transition-colors ${
            item.done ? "border-transparent bg-primary text-primary-foreground" : "border-[var(--note-accent)]"
          }`}
        >
          {item.done && <Paw size={16} className="paw-pop" />}
        </span>
      </button>
      <input
        ref={(el) => {
          if (el) refs.current.set(item.id, el);
          else refs.current.delete(item.id);
        }}
        value={item.text}
        onChange={(e) => update(item.id, { text: e.target.value })}
        onKeyDown={(e) => onKey(e, item)}
        enterKeyHint="next"
        placeholder="Élément"
        className={`min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-text-muted ${
          item.done ? "text-text-muted line-through" : ""
        }`}
      />
      <button
        type="button"
        aria-label="Retirer l'élément"
        onClick={() => removeItem(item.id)}
        className="icon-btn h-9 w-9 opacity-60"
      >
        <Icon name="x" size={18} />
      </button>
    </li>
  );

  return (
    <div>
      <ul>{open.map(row)}</ul>
      <button
        type="button"
        onClick={() => insertAfter(open[open.length - 1]?.id ?? null)}
        className="flex items-center gap-2 py-2 pl-2 text-text-muted active:scale-95"
      >
        <Icon name="plus" size={20} className="mx-1.5" />
        Ajouter un élément
      </button>
      {done.length > 0 && (
        <>
          <p className="mt-4 px-2 text-sm text-text-muted">
            {done.length} cochée{done.length > 1 ? "s" : ""}
          </p>
          <ul>{done.map(row)}</ul>
        </>
      )}
    </div>
  );
}
