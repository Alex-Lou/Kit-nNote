import { useState } from "react";
import { Icon } from "../components/Icon";
import { normalizeTag } from "./types";

/** The note's tags as chips, plus a field to add one (suggesting existing ones). */
export function TagEditor({
  tags,
  known,
  onChange,
}: {
  tags: string[];
  known: string[];
  onChange: (tags: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const typed = normalizeTag(draft);
  const suggestions = known.filter((t) => !tags.includes(t) && (typed === "" || t.startsWith(typed))).slice(0, 6);

  const add = (raw: string) => {
    const tag = normalizeTag(raw);
    if (tag && !tags.includes(tag)) onChange([...tags, tag]);
    setDraft("");
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {tags.map((t) => (
          <span key={t} className="chip flex items-center gap-1 py-0.5 pr-1">
            #{t}
            <button
              type="button"
              aria-label={`Retirer l'étiquette ${t}`}
              onClick={() => onChange(tags.filter((x) => x !== t))}
              className="grid h-7 w-7 place-items-center rounded-full text-text-muted"
            >
              <Icon name="x" size={14} />
            </button>
          </span>
        ))}
        <form
          className="flex min-w-[9rem] flex-1 items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            add(draft);
          }}
        >
          <Icon name="tag" size={18} className="shrink-0 text-text-muted" />
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => typed && add(draft)}
            enterKeyHint="done"
            placeholder="Ajouter une étiquette"
            aria-label="Nouvelle étiquette"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-text-muted"
          />
        </form>
      </div>
      {draft !== "" && suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {suggestions.map((t) => (
            <button
              key={t}
              type="button"
              // Keep the input's blur from adding the half-typed tag first.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(t)}
              className="chip text-text-muted"
            >
              #{t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
