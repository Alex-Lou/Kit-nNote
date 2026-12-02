import { useEffect, useRef } from "react";

/**
 * Lets the phone's Back button close something (the editor, a sheet)
 * instead of leaving the app: while `open`, a history entry is pushed and
 * popping it calls `onClose`.
 *
 * Returns `close()`, to use for in-app close buttons: it goes back through
 * history so the entry never piles up.
 */
export function useBackClose(open: boolean, onClose: () => void): () => void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const pushed = useRef(false);

  useEffect(() => {
    if (!open) return;
    history.pushState({ knote: true }, "");
    pushed.current = true;
    const onPop = () => {
      pushed.current = false;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open]);

  return () => {
    if (pushed.current) history.back();
    else onCloseRef.current();
  };
}
