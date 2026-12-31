"use client";

import Link from "next/link";
import { useState } from "react";
import { PayButton } from "@/components/pay-button";
import { Card, textLinkClass } from "@/components/ui";
import { typedSlug } from "@/lib/website/content";

/** `plan` is what the gym has to add to put a website live, and null when it has a paid plan. `left` is its days left now. */
export type Offer = { website: string; total: string; plan: { name: string; price: string } | null; left: string; address: string; parts: readonly [string, string] };

/** The last step: the address, then paying. `keep` saves the website under that address and gives back a problem, if there is one. */
export function BuyWebsite({ website, total, plan, left, address, parts, keep }: Offer & { keep: (slug: string) => Promise<string | undefined> }) {
  const [slug, setSlug] = useState(address);

  async function choose() {
    const clean = slug.replace(/-+/g, "-").replace(/^-|-$/g, "");
    setSlug(clean);
    if (clean.length < 3) return "Your address needs at least 3 letters or numbers.";
    return keep(clean);
  }

  const row = "flex items-baseline justify-between gap-6 py-3";
  return (
    <div className="space-y-4">
      <Card title="Your website’s name">
        <label htmlFor="website-name" className="mb-2 block text-sm text-ink">Pick a name people can remember</label>
        <div className="flex min-h-12 max-w-xl items-center rounded-control border border-control bg-field px-4 text-base text-muted focus-within:border-ink focus-within:outline-1 focus-within:-outline-offset-2 focus-within:outline-ink">
          {parts[0] && <span className="shrink-0">{parts[0]}</span>}
          <input id="website-name" value={slug} onChange={(e) => setSlug(typedSlug(e.target.value))} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="website-name-hint" className="min-w-0 flex-1 bg-transparent py-2 text-ink outline-none" />
          {parts[1] && <span className="shrink-0">{parts[1]}</span>}
        </div>
        <p id="website-name-hint" className="mt-2 text-sm text-muted">This can&apos;t be changed after you pay. Everything else can.</p>
      </Card>
      <Card title="Pay and go live">
        {plan && <p className="mb-4 max-w-xl text-sm">You are on the free trial, and a gym website needs a paid GymScribe plan. Pay for 12 months and the website together here. Or <Link href="/settings/billing" className={textLinkClass}>choose 3 or 6 months</Link> first, then come back and pay only for the website.</p>}
        <dl className="num max-w-xl divide-y divide-line border-y border-line">
          {plan && (
            <div className={row}>
              <dt><span className="text-ink">GymScribe, {plan.name.toLowerCase()}</span>{left && <span className="block text-sm text-muted">Added after the {left} you have left</span>}</dt>
              <dd className="text-ink">{plan.price}</dd>
            </div>
          )}
          <div className={row}><dt><span className="text-ink">Your gym website</span><span className="block text-sm text-muted">One payment, no yearly website fee</span></dt><dd className="text-ink">{website}</dd></div>
          {plan && <div className={`${row} font-bold text-ink`}><dt>Total</dt><dd className="text-lg">{total}</dd></div>}
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <PayButton
            item={{ product: plan ? "both" : "website" }} name={plan ? "12 months and your website" : "your website"} price={total} before={choose}
            description={plan ? "12 months of GymScribe and your gym website" : "Your gym website"}
            done={plan ? "Paid. 12 months are added and your website is live." : "Paid. Your website is live."} later="Your website goes live by itself once it does."
          />
        </div>
        <p className="mt-5 max-w-xl text-sm">It goes live as soon as you pay, just as you made it here. It stays on while your GymScribe plan is active, and for 7 days after the plan ends. Renew any plan and it comes back. You don&apos;t pay for the website again.</p>
      </Card>
    </div>
  );
}
