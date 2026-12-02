import { useEffect } from "react";

export interface ToastData {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
  tone?: "info" | "error";
}

/** One message at a time, at the bottom; gone after a few seconds. */
export function Toast({ toast, onDone }: { toast: ToastData | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, toast.action ? 5000 : 3000);
    return () => clearTimeout(t);
  }, [toast, onDone]);

  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-safe">
      <div
        key={toast.id}
        role="status"
        className={`glass anim-rise pointer-events-auto mb-6 flex max-w-md items-center gap-3 rounded-full py-2 pl-5 pr-2 shadow-card ${
          toast.tone === "error" ? "text-danger" : "text-text"
        }`}
      >
        <span className="py-1.5 text-sm">{toast.message}</span>
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action!.run();
              onDone();
            }}
            className="rounded-full px-4 py-1.5 text-sm font-semibold text-primary active:scale-95"
          >
            {toast.action.label}
          </button>
        )}
      </div>
    </div>
  );
}
