"use client";

import { X } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { goShallow } from "@/lib/shallow";

const CloseContext = createContext<(() => void) | null>(null);
/** Closes the dialog this is in, asking first if something was typed. Null outside a dialog. */
export const useCloseDialog = () => useContext(CloseContext);

/**
 * A dialog that is open because the address says so (?dialog=...). Closing it goes to `closeHref`, on the same
 * page. Tapping beside it does nothing, so a slip of the finger never loses what was typed. The browser handles
 * focus and the Escape key.
 */
export function Dialog({ title, closeHref, children }: { title: string; closeHref: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const typed = useRef(false);
  const [asking, setAsking] = useState(false);
  const titleId = useId();

  const leave = () => goShallow(closeHref, { replace: true });
  function close() {
    if (ref.current?.querySelector("form[aria-busy=true]")) return; // still saving
    if (typed.current) setAsking(true);
    else leave();
  }

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return; // a file picker inside was closed
        event.preventDefault();
        if (asking) setAsking(false);
        else close();
      }}
      className="m-auto max-h-[90dvh] w-[min(100%-2rem,32rem)] scroll-pb-24 overflow-y-auto rounded-card border border-line-strong/60 bg-raised p-0 text-body shadow-float backdrop:bg-hero/70 max-sm:mb-3 max-sm:w-[calc(100%-1.5rem)] max-sm:max-w-none"
    >
      <div className="p-5 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id={titleId} className="pt-2 text-xl font-normal">
            {asking ? "Discard what you entered?" : title}
          </h2>
          {!asking && (
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-[50%] text-muted hover:bg-surface hover:text-ink"
            >
              <X size={20} aria-hidden="true" />
            </button>
          )}
        </div>
        {asking && (
          <>
            <p className="mb-6">It hasn&apos;t been saved.</p>
            <div className="flex flex-wrap gap-3">
              <Button autoFocus onClick={() => setAsking(false)}>Keep editing</Button>
              <Button variant="danger" onClick={leave}>Discard</Button>
            </div>
          </>
        )}
        {/* Hidden, not removed, so "Keep editing" brings back everything as it was. */}
        <div hidden={asking} onInput={() => { typed.current = true; }}>
          <CloseContext value={close}>{children}</CloseContext>
        </div>
      </div>
    </dialog>
  );
}
