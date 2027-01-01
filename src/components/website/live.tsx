"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SUPABASE_URL } from "@/lib/env";
import type { Look } from "@/components/website/look";
import type { Content } from "@/lib/website/content";
import { gymSite, render, type WebsiteRow } from "@/lib/website/site";

/** What GymScribe already knows about the gym, which its website shows by itself. */
export type Known = Pick<WebsiteRow, "gym_name" | "phone" | "address" | "city" | "plans">;

/**
 * The owner's website as a phone shows it, changing while they answer. It is made here in the browser by the same code
 * as the real one, so nothing has to be saved first. It runs no scripts and can't be tapped.
 */
export function LiveWebsite({ gymId, known, look, content, show = "main" }: {
  gymId: string; known: Known; look: Look; content: Content;
  /** The id of the part to scroll to, so that the owner sees what their answer changes. */
  show?: string;
}) {
  const shown = useRef("main");
  const frame = useRef<HTMLIFrameElement>(null);
  const html = useMemo(() => render(gymSite({ ...known, folder: gymId, slug: "preview", ...look, content: { ...content, show_map: false } }, SUPABASE_URL, "embed")), [gymId, known, look, content]);
  const [first] = useState(html);

  // Only the words and pictures are swapped, so the page doesn't blink or jump back to the top at every tap
  useEffect(() => {
    const put = () => {
      const page = frame.current?.contentDocument;
      if (!page?.body || !page.documentElement.dataset.site) return; // not there yet: `load` calls this again
      const next = new DOMParser().parseFromString(html, "text/html");
      const style = (from: Document) => from.querySelector<HTMLLinkElement>('link[href*="-website/"]:last-of-type')!;
      const [now, then] = [style(page), style(next)];
      if (now.getAttribute("href") !== then.getAttribute("href")) now.setAttribute("href", then.getAttribute("href")!);
      page.documentElement.style.cssText = next.documentElement.style.cssText;
      page.body.className = next.body.className;
      // Pictures already on the page are kept, or 20 photos would all load again after every change
      const loaded = new Map([...page.images].map((img) => [img.outerHTML, img]));
      for (const img of next.images) {
        const same = loaded.get(img.outerHTML);
        if (same) { loaded.delete(img.outerHTML); img.replaceWith(same); }
      }
      page.body.replaceChildren(...next.body.childNodes);
      // Once for each question, or when its part first appears. The owner's own scrolling is left alone.
      const part = page.getElementById(show);
      if (!part) shown.current = "";
      else if (shown.current !== show) {
        shown.current = show;
        page.defaultView!.scrollTo({ top: show === "main" ? 0 : part.offsetTop });
      }
    };
    put();
    const element = frame.current;
    element?.addEventListener("load", put);
    return () => element?.removeEventListener("load", put);
  }, [html, show]);

  return (
    <div className="mx-auto h-[34rem] w-full max-w-[21rem] overflow-hidden rounded-[2.25rem] border-8 border-hero bg-hero">
      {/* Drawn at the width of a real phone, then made smaller */}
      <iframe ref={frame} title="Your website, on a phone" srcDoc={first} sandbox="allow-same-origin" className="h-[122%] w-[122%] origin-top-left scale-[0.82] border-0" />
    </div>
  );
}
