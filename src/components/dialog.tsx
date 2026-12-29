"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * A dialog that is open because the address says so (?dialog=...). Closing it
 * goes to `closeHref`. The browser handles focus and the Escape key.
 */
export function Dialog({ title, closeHref, children }: { title: string; closeHref: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();
  const close = () => router.replace(closeHref, { scroll: false });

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
        event.preventDefault();
        close();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="m-auto max-h-[90dvh] w-[min(100%-2rem,32rem)] scroll-pb-24 overflow-y-auto rounded-card border border-line-strong/60 bg-raised p-0 text-body shadow-float backdrop:bg-hero/70 max-sm:mb-3 max-sm:w-[calc(100%-1.5rem)] max-sm:max-w-none"
    >
      <div className="p-5 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id={titleId} className="pt-2 text-xl font-normal">
            {title}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-[50%] text-muted hover:bg-surface hover:text-ink"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
