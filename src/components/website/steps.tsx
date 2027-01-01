"use client";

import { Check, ChevronDown } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";

/** The questions a new website starts with, one at a time. */
export const QUESTIONS = ["name", "logo", "kind", "hours", "place", "main", "shots", "has", "trial", "contact"] as const;
export type Question = (typeof QUESTIONS)[number];
/** The full editor. A live website has only these. */
export const EDIT = [["look", "Look"], ["photos", "Photos"], ["details", "Gym details"]] as const;
type Edit = (typeof EDIT)[number][0];
export type Step = Question | Edit | "ready" | "pay";
export const isQuestion = (step: Step): step is Question => QUESTIONS.includes(step as Question);
export const isEdit = (step: Step): step is Edit => EDIT.some(([id]) => id === step);

const listen = (call: () => void) => {
  addEventListener("popstate", call);
  addEventListener("hashchange", call);
  return () => { removeEventListener("popstate", call); removeEventListener("hashchange", call); };
};
/** The step is kept in the address (#photos), so a phone's back button goes one step back and nothing typed is lost. */
export function useStep(allowed: readonly Step[]): [step: Step, go: (step: Step) => void, chosen: boolean] {
  const hash = useSyncExternalStore(listen, () => location.hash.slice(1), () => "");
  return [allowed.find((s) => s === hash) ?? allowed[0], (step) => {
    history.pushState(null, "", `#${step}`);
    dispatchEvent(new Event("hashchange"));
    scrollTo({ top: 0 });
  }, hash !== ""];
}

export const Tabs = ({ step, go }: { step: Step; go: (step: Step) => void }) => (
  <nav aria-label="Parts of your website">
    <ol className="grid grid-cols-3 gap-1.5">
      {EDIT.map(([id, label]) => (
        <li key={id}>
          <button
            type="button" aria-current={id === step ? "step" : undefined} onClick={() => go(id)}
            className="group flex min-h-11 w-full flex-col justify-center gap-2 text-left text-sm text-muted hover:text-ink aria-[current]:font-bold aria-[current]:text-ink"
          >
            <span className={`h-1.5 w-full rounded-full transition-colors duration-300 ${id === step ? "bg-link" : "bg-surface group-hover:bg-line-strong"}`} />
            {label}
          </button>
        </li>
      ))}
    </ol>
  </nav>
);

/** One part of the details, closed until it is needed, so the page stays short on a phone. */
export const Part = ({ id, title, about, added, open, children }: { id?: string; title: string; about: string; added: boolean; open?: boolean; children: ReactNode }) => (
  <details id={id} open={open} className="group scroll-mt-24 min-w-0 rounded-card border border-line bg-panel">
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
