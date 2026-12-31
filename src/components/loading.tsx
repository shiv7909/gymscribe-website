"use client";

import { GymLoader } from "@/components/gym-loader";
import { Button, EmptyState } from "@/components/ui";

const loaded = performance.now();
let started = 0, ended = -Infinity;
/** One wait can pass from the page's loader to a list's. The lifter then carries on instead of starting again. */
function carryOn(box: HTMLElement | null) {
  if (!box) return;
  const now = performance.now();
  // The page as it came from the server already shows a loader, and React puts this one in its place.
  const painted = ended === -Infinity && now - loaded < 1000 && performance.getEntriesByName("first-contentful-paint")[0]?.startTime;
  if (painted) started = painted;
  else if (now - ended > 300) started = now;
  if (started !== now) for (const animation of box.getAnimations({ subtree: true })) animation.currentTime = now - started;
  return () => { ended = performance.now(); };
}

/** The one loading picture for pages, lists and forms. It waits a moment, so quick loads don't flicker. */
export const Loading = ({ size = "page" }: { size?: "page" | "part" }) => (
  <div ref={carryOn} role="status" className={`appear-late flex items-center justify-center ${size === "page" ? "min-h-[60dvh]" : "min-h-56"}`}>
    <GymLoader size={size} />
    <span className="sr-only">Loading…</span>
  </div>
);

type Read = { data?: unknown; error?: unknown; mutate: () => unknown };

/** Shown until everything in `on` has arrived: the loading picture, or what went wrong with a way to try again. */
export function Waiting({ on, size }: { on: Read[]; size?: "page" | "part" }) {
  const failed = on.filter((read) => read.error && read.data === undefined);
  if (!failed.length) return <Loading size={size} />;
  return (
    <div role="alert">
      <EmptyState title="This didn't load" action={<Button onClick={() => failed.forEach((read) => void read.mutate())}>Try again</Button>}>
        Your data is safe. Check your connection and try again.
      </EmptyState>
    </div>
  );
}
