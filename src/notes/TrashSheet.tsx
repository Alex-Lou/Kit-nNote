import { useState } from "react";
import { Icon } from "../components/Icon";
import { Sheet } from "../components/Sheet";
import { daysLeft, TRASH_DAYS, type TrashedNote } from "./trash";
import { noteToText } from "./types";

/** The trash: notes deleted in the last 30 days, to bring back or erase. */
export function TrashSheet({
  open,
  onClose,
  trash,
  onRestore,
  onPurge,
}: {
  open: boolean;
  onClose: () => void;
  trash: TrashedNote[];
  onRestore: (note: TrashedNote) => void;
  onPurge: (ids: string[]) => void;
}) {
  // Erasing for good asks once more: it is the only thing that cannot be undone.
  const [confirmAll, setConfirmAll] = useState(false);
  const sorted = [...trash].sort((a, b) => b.deletedAt - a.deletedAt);

  return (
    <Sheet open={open} onClose={() => { setConfirmAll(false); onClose(); }} title="Corbeille">
      {() => (
        <div className="flex max-h-[65vh] flex-col">
          <p className="px-2 pb-3 text-sm text-text-muted">
            Les notes supprimées restent ici {TRASH_DAYS} jours, puis s'effacent toutes seules.
          </p>

          {sorted.length === 0 ? (
            <p className="px-2 py-8 text-center font-script text-2xl text-text-muted">La corbeille est vide.</p>
          ) : (
            <ul className="-mx-1 flex-1 space-y-2 overflow-y-auto px-1">
              {sorted.map((n) => {
                const preview = noteToText(n).replace(/\s+/g, " ").trim() || "Note vide";
                const left = daysLeft(n.deletedAt);
                return (
                  <li key={n.id} className="flex items-center gap-2 rounded-token-sm border border-border bg-surface-2 py-2 pl-3 pr-1">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{preview}</p>
                      <p className="text-xs text-text-muted">
                        Effacée dans {left} jour{left > 1 ? "s" : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestore(n)}
                      className="rounded-full px-3 py-2 text-sm font-semibold text-primary active:scale-95"
                    >
                      Restaurer
                    </button>
                    <button
                      type="button"
                      onClick={() => onPurge([n.id])}
                      aria-label="Supprimer définitivement"
                      className="icon-btn h-10 w-10 hover:text-danger"
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {sorted.length > 0 && (
            <div className="pt-3">
              {confirmAll ? (
                <div className="flex items-center gap-2 rounded-token-sm border border-danger px-3 py-2">
                  <p className="flex-1 text-sm">Effacer définitivement {sorted.length} note{sorted.length > 1 ? "s" : ""} ?</p>
                  <button type="button" onClick={() => setConfirmAll(false)} className="rounded-full px-3 py-2 text-sm text-text-muted">
                    Non
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onPurge(sorted.map((n) => n.id));
                      setConfirmAll(false);
                    }}
                    className="rounded-full px-3 py-2 text-sm font-semibold text-danger"
                  >
                    Effacer
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmAll(true)}
                  className="w-full rounded-full border border-border py-2.5 text-sm text-text-muted active:scale-[0.98]"
                >
                  Vider la corbeille
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
