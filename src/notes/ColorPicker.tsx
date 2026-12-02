import { Icon } from "../components/Icon";
import { NOTE_COLORS, type NoteColor } from "./types";

const LABELS: Record<NoteColor, string> = {
  none: "Sans couleur",
  rose: "Rose",
  violet: "Violet",
  cyan: "Cyan",
  sage: "Vert",
  sun: "Soleil",
  coral: "Corail",
};

export function ColorPicker({ value, onChange }: { value: NoteColor; onChange: (c: NoteColor) => void }) {
  return (
    <div role="radiogroup" aria-label="Couleur de la note" className="no-scrollbar flex gap-3 overflow-x-auto py-1">
      {NOTE_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={LABELS[c]}
          onClick={() => onChange(c)}
          style={{ background: c === "none" ? "var(--color-surface-2)" : `var(--note-${c})` }}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 transition-transform active:scale-90 ${
            value === c ? "border-text" : c === "none" ? "border-border" : "border-transparent"
          }`}
        >
          {value === c && <Icon name="check" size={18} strokeWidth={3} className={c === "none" ? "text-text" : "text-[var(--color-on-note)]"} />}
        </button>
      ))}
    </div>
  );
}
