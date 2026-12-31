"use client";

import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { goShallow } from "@/lib/shallow";

/** Searches as you type, keeping the words in the address. */
export function MemberSearch() {
  const params = useSearchParams();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [value, setValue] = useState(params.get("q") ?? "");
  // "Clear search" and the back button change the address, so the box follows.
  const asked = params.get("q") ?? "";
  const [last, setLast] = useState(asked);
  if (asked !== last) {
    setLast(asked);
    if (asked !== value.trim()) setValue(asked);
  }
  const focus = params.get("focus") === "search";

  useEffect(() => {
    if (focus) input.current?.focus();
  }, [focus]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function search(q: string) {
    clearTimeout(timer.current);
    const next = new URLSearchParams(window.location.search);
    if (q.trim()) next.set("q", q.trim());
    else next.delete("q");
    next.delete("page");
    next.delete("focus");
    goShallow(next.size ? `/members?${next}` : "/members", { replace: true });
  }

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        search(value);
      }}
      className="relative"
    >
      <Search size={20} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
      <input
        ref={input}
        id="member-search"
        type="search"
        aria-label="Search members by name or phone"
        placeholder="Search name or phone"
        value={value}
        onChange={(event) => {
          const q = event.target.value;
          setValue(q);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => search(q), 150);
        }}
        className="min-h-12 w-full rounded-full border border-control bg-panel pr-4 pl-12 text-base text-ink placeholder:text-muted focus:border-ink focus:outline-1 focus:-outline-offset-2 focus:outline-ink"
      />
    </form>
  );
}
