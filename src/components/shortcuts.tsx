"use client";

import { Keyboard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";

const KEY = "gymscribe-shortcuts-off";
const EVENT = "gymscribe-shortcuts";

const goTo: Record<string, [path: string, label: string]> = {
  h: ["/dashboard", "Go to Home"],
  m: ["/members", "Go to Members"],
  r: ["/renewals", "Go to Renewals"],
  i: ["/insights", "Go to Reports"],
  w: ["/website", "Go to Website"],
  n: ["/members/new", "Add a member"],
};

function subscribe(update: () => void) {
  window.addEventListener(EVENT, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(EVENT, update);
    window.removeEventListener("storage", update);
  };
}

/** Single-key shortcuts, with a list of them and a way to turn them off. */
export function Shortcuts() {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const off = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) === "1",
    () => false,
  );

  useEffect(() => {
    if (off) return;
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (
        event.metaKey || event.ctrlKey || event.altKey || event.isComposing ||
        target.closest("input, textarea, select, [contenteditable=true]") ||
        document.querySelector("dialog[open]")
      ) {
        return;
      }
      if (event.key === "?") {
        ref.current?.showModal();
      } else if (event.key === "/") {
        event.preventDefault();
        const search = document.getElementById("member-search");
        if (search) search.focus();
        else router.push("/members?focus=search");
      } else if (goTo[event.key]) {
        router.push(goTo[event.key][0]);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [off, router]);

  const toggle = () => {
    localStorage.setItem(KEY, off ? "0" : "1");
    window.dispatchEvent(new Event(EVENT));
  };

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="flex min-h-11 w-full items-center gap-3 px-7 text-left text-sm text-muted hover:text-ink max-lg:hidden"
      >
        <Keyboard size={18} aria-hidden="true" />
        Keyboard shortcuts
      </button>
      <dialog
        ref={ref}
        aria-labelledby="shortcuts-title"
        className="m-auto w-[min(100%-2rem,26rem)] rounded-card border border-line-strong/60 bg-raised p-6 text-body shadow-float backdrop:bg-hero/70"
      >
        <h2 id="shortcuts-title" className="mb-4 text-xl">Keyboard shortcuts</h2>
        <dl className="mb-6 divide-y divide-line text-sm">
          {[["/", "Search members"], ...Object.entries(goTo).map(([k, v]) => [k, v[1]]), ["?", "Show this list"]].map(
            ([key, label]) => (
              <div key={key} className="flex items-center justify-between py-2">
                <dt className="font-normal">{label}</dt>
                <dd>
                  <kbd className="inline-block min-w-8 rounded-[0.5rem] border border-line-strong px-2 py-1 text-center font-sans font-bold text-ink">
                    {key}
                  </kbd>
                </dd>
              </div>
            ),
          )}
        </dl>
        <div className="flex flex-wrap gap-3">
          <Button small onClick={() => ref.current?.close()}>Close</Button>
          <Button small variant="secondary" onClick={toggle}>
            {off ? "Turn shortcuts on" : "Turn shortcuts off"}
          </Button>
        </div>
      </dialog>
    </>
  );
}
