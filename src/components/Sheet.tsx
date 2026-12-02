import type { ReactNode } from "react";
import { useBackClose } from "../app/useBackClose";

/** Bottom sheet, closed by the scrim, the Back button or its own actions. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: (close: () => void) => ReactNode;
}) {
  const close = useBackClose(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Fermer" className="anim-fade absolute inset-0 bg-[var(--scrim)]" onClick={close} />
      <div className="card anim-rise relative w-full max-w-content rounded-b-none px-4 pb-safe pt-3">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border" />
        <h2 className="mb-2 px-2 font-display text-xl font-semibold">{title}</h2>
        <div className="pb-4">{children(close)}</div>
      </div>
    </div>
  );
}

export function SheetItem({
  icon,
  label,
  hint,
  highlight = false,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  hint?: string;
  /** Draw attention to it (e.g. a backup that is due). */
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-4 rounded-token-sm px-3 py-3 text-left transition-colors hover:bg-surface-2 active:bg-surface-2"
    >
      <span className="grid h-10 w-10 place-items-center rounded-full bg-surface-2 text-accent">{icon}</span>
      <span className="flex flex-col">
        <span className="font-medium">{label}</span>
        {hint && <span className={`text-sm ${highlight ? "font-medium text-primary" : "text-text-muted"}`}>{hint}</span>}
      </span>
    </button>
  );
}
