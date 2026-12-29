"use client";

import { Check, ChevronDown } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";

/** The preview is a page of its own, so it is a step you leave for. */
export const STEPS = [["look", "Look"], ["photos", "Photos"], ["details", "Gym details"], ["preview", "Preview"], ["pay", "Pay"]] as const;
export type Step = (typeof STEPS)[number][0];

const listen = (call: () => void) => {
  addEventListener("popstate", call);
  addEventListener("hashchange", call);
  return () => { removeEventListener("popstate", call); removeEventListener("hashchange", call); };
};
/** The step is kept in the address (#photos), so a phone's back button goes one step back and nothing typed is lost. */
export function useStep(allowed: readonly Step[]): [step: Step, go: (step: Step) => void, chosen: boolean] {
  const hash = useSyncExternalStore(listen, () => location.hash.slice(1), () => "");
  return [allowed.find((s) => s === hash) ?? "look", (step) => {
    history.pushState(null, "", `#${step}`);
    dispatchEvent(new Event("hashchange"));
    scrollTo({ top: 0 });
  }, hash !== ""];
}

export function Stepper({ step, live, go }: { step: Step; live: boolean; go: (step: Step) => void }) {
  const steps = live ? STEPS.slice(0, 3) : STEPS;
  const at = steps.findIndex(([id]) => id === step);
  return (
    <nav aria-label={live ? "Parts of your website" : "Steps"}>
      {!live && <p className="mb-2 text-sm text-ink sm:hidden">Step {at + 1} of {steps.length}: <b>{steps[at][1]}</b></p>}
      <ol className={`grid gap-1.5 ${live ? "grid-cols-3" : "grid-cols-5"}`}>
        {steps.map(([id, label], i) => (
          <li key={id}>
            <button
              type="button" aria-current={i === at ? "step" : undefined} onClick={() => go(id)}
              className="group flex min-h-11 w-full flex-col justify-center gap-2 text-left text-sm text-muted hover:text-ink aria-[current]:font-bold aria-[current]:text-ink"
            >
              <span className={`h-1.5 w-full rounded-full transition-colors duration-300 ${i === at || (!live && i < at) ? "bg-link" : "bg-surface group-hover:bg-line-strong"}`} />
              <span className={live ? "" : "max-sm:sr-only"}>{!live && `${i + 1}. `}{label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** One part of the details, closed until it is needed, so the page stays short on a phone. */
export const Part = ({ title, about, added, open, children }: { title: string; about: string; added: boolean; open?: boolean; children: ReactNode }) => (
  <details open={open} className="group min-w-0 rounded-card border border-line bg-panel">
    <summary className="flex min-h-18 cursor-pointer list-none items-center gap-4 rounded-card px-5 py-3 lg:px-7 [&::-webkit-details-marker]:hidden">
      <span className="min-w-0 flex-1">
        <span className="block text-lg text-ink">{title}</span>
        <span className="block text-sm text-muted">{about}</span>
      </span>
      {added && <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-good"><Check size={16} aria-hidden="true" />Added</span>}
      <ChevronDown size={20} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" />
    </summary>
    <div className="px-5 pt-2 pb-6 lg:px-7">{children}</div>
  </details>
);
