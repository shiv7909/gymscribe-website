"use client";

import { useToast } from "@/components/toast";
import { Button, buttonClass } from "@/components/ui";

export function ShareLink({ url, gym, short }: { url: string; gym: string; short?: boolean }) {
  const toast = useToast();
  const copy = () => navigator.clipboard.writeText(url).then(() => toast("Link copied"), () => toast(url));
  return (
    <>
      <a href={`https://wa.me/?text=${encodeURIComponent(`See ${gym}'s plans, photos and timings: ${url}`)}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
        {short ? "Share" : "Share on WhatsApp"}<span className="sr-only"> {short && " on WhatsApp"} (opens in a new tab)</span>
      </a>
      {!short && <Button variant="secondary" onClick={copy}>Copy link</Button>}
    </>
  );
}
