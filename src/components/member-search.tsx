"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/** Searches as you type, keeping the words in the address. */
export function MemberSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [value, setValue] = useState(params.get("q") ?? "");
  const [pending, start] = useTransition();
  const focus = params.get("focus") === "search";

  useEffect(() => {
    if (focus) input.current?.focus();
  }, [focus]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function search(q: string) {
    clearTimeout(timer.current);
    const next = new URLSearchParams(params);
    if (q.trim()) next.set("q", q.trim());
    else next.delete("q");
    next.delete("page");
    next.delete("focus");
    start(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  }

  return (
    <form
      role="search"
      aria-busy={pending}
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
          timer.current = setTimeout(() => search(q), 300);
        }}
        className="min-h-12 w-full rounded-full border border-control bg-panel pr-4 pl-12 text-base text-ink placeholder:text-muted focus:border-ink focus:outline-1 focus:-outline-offset-2 focus:outline-ink"
      />
    </form>
  );
}
