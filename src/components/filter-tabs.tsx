"use client";

import { useEffect, useRef } from "react";
import { ShallowLink } from "@/components/shallow-link";

type Tab = { href: string; label: string; current: boolean; count?: number };

/** A row of filters. Each one is a link, so every view has its own address. */
export function FilterTabs({ label, tabs, wrap }: { label: string; tabs: Tab[]; /** Wrap on phones too, instead of scrolling sideways. */ wrap?: boolean }) {
  const nav = useRef<HTMLElement>(null);
  const current = tabs.findIndex((tab) => tab.current);

  // On a phone the row is wider than the screen, so bring the chosen one into view.
  useEffect(() => {
    const row = nav.current;
    const chosen = row?.querySelector("[aria-current]");
    if (!row || !chosen) return;
    const [outer, inner] = [row.getBoundingClientRect(), chosen.getBoundingClientRect()];
    row.scrollLeft += inner.left + inner.width / 2 - (outer.left + outer.width / 2);
  }, [current]);

  // Says whether there is more to slide to. Runs after every render, because counts that arrive later make the row wider.
  const mark = () => {
    const row = nav.current;
    if (row) row.toggleAttribute("data-more", row.scrollWidth - row.clientWidth - row.scrollLeft > 4);
  };
  useEffect(mark);
  useEffect(() => {
    window.addEventListener("resize", mark);
    return () => window.removeEventListener("resize", mark);
  }, []);

  // No scroll bar: phones draw it as a line across the row. A fade at the edge shows there is more.
  return (
    <nav ref={nav} aria-label={label} onScroll={mark} className={wrap ? undefined : "-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-more:mask-r-from-[calc(100%-3.5rem)] md:mx-0 md:px-0"}>
      <ul className={wrap ? "flex flex-wrap gap-2 py-1" : "flex w-max gap-2 py-1 md:w-auto md:flex-wrap"}>
        {tabs.map((tab) => (
          <li key={tab.href}>
            <ShallowLink
              href={tab.href}
              aria-current={tab.current ? "page" : undefined}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-normal text-ink transition-colors hover:border-ink aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:font-bold aria-[current]:text-page"
            >
              {tab.label}
              {tab.count !== undefined && <span className="num">{tab.count}</span>}
            </ShallowLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
