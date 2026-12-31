"use client";

import { Check, X } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { useRefresh } from "@/components/app-data";
import { useToast } from "@/components/toast";
import { markTraining } from "@/lib/actions/training";
import type { Session } from "@/lib/training";

const choices = [
  { done: true, label: "Done", icon: Check, on: "aria-pressed:border-good-active aria-pressed:bg-good-tint aria-pressed:text-good-active" },
  { done: false, label: "Missed", icon: X, on: "aria-pressed:border-bad-active aria-pressed:bg-bad-tint aria-pressed:text-bad-active" },
];

/** Done and Missed for one session. Tapping the chosen one again clears it. */
export function TrainingMark({ planId, session, who, off }: { planId: string; session: Session; who: string; off: boolean }) {
  const toast = useToast();
  const refresh = useRefresh();
  const [pending, start] = useTransition();
  const [mark, setMark] = useOptimistic(session.state === "done" ? true : session.state === "missed" ? false : null);

  return (
    <div role="group" aria-label={`${session.title}, ${who}`} className="flex gap-2">
      {choices.map(({ done, label, icon: Icon, on }) => (
        <button
          key={label}
          type="button"
          aria-pressed={mark === done}
          disabled={pending || off}
          onClick={() => start(async () => {
            const next = mark === done ? null : done;
            setMark(next);
            try {
              const { error } = await markTraining(planId, session.date, next);
              if (error) toast(error);
              else await refresh();
            } catch {
              toast("Couldn't reach the server. Try again.");
            }
          })}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-bold text-ink transition-colors enabled:hover:border-ink aria-pressed:enabled:hover:border-current disabled:cursor-default ${off ? "opacity-60" : ""} ${on}`}
        >
          <Icon size={16} aria-hidden="true" />{label}
        </button>
      ))}
    </div>
  );
}
