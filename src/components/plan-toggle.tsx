"use client";

import { useOptimistic, useTransition } from "react";
import { useRefresh } from "@/components/app-data";
import { useToast } from "@/components/toast";
import { setPlanActive } from "@/lib/actions/gym";

export function PlanToggle({ id, name, active }: { id: string; name: string; active: boolean }) {
  const toast = useToast();
  const refresh = useRefresh();
  const [on, setOn] = useOptimistic(active);
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`Sell ${name}`}
      disabled={pending}
      onClick={() =>
        start(async () => {
          setOn(!on);
          try {
            const result = await setPlanActive(id, !on);
            if (!result.error) await refresh();
            toast(result.error ?? result.notice!);
          } catch {
            toast("Couldn't reach the server. Try again.");
          }
        })
      }
      className="group flex min-h-11 items-center gap-3 text-sm text-ink"
    >
      <span className="flex h-6 w-11 items-center rounded-full bg-control p-0.5 transition-colors group-aria-checked:bg-primary">
        <span className="size-5 rounded-full bg-white transition-transform group-aria-checked:translate-x-5" />
      </span>
      {on ? "On sale" : "Off"}
    </button>
  );
}
