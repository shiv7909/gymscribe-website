"use client";

import Image from "next/image";
import { buttonClass } from "@/components/ui";
import { COLORS, KINDS, type Template } from "@/lib/website/content";

export type Look = { template: Template; color: number };

/** Choosing a template and its colour. `trial` is given once the website is live, to try another look without changing the real one. */
export function LookPicker({ look, trial, onChange }: { look: Look; trial?: boolean; onChange: (look: Look) => void }) {
  return (
    <>
      <fieldset>
        <legend className="mb-3 text-sm text-ink">Template</legend>
        <div className="space-y-5">
          {KINDS.map(({ kind, templates }) => (
            <div key={kind} role="group" aria-label={kind}>
              <p className="mb-2 text-sm text-muted" aria-hidden="true">{kind}</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {templates.map(([template, name, detail]) => (
                  <label key={template} className="overflow-hidden rounded-card border border-line has-checked:border-link has-checked:outline-2 has-checked:outline-link has-focus-visible:outline-2 has-focus-visible:outline-ink">
                    <Image src={`/build-your-website/img/${template}-hero.webp`} alt="" width={640} height={400} unoptimized loading="lazy" className="aspect-4/3 w-full object-cover" />
                    <span className="flex items-start gap-2.5 p-3">
                      <input type="radio" name="template" value={template} checked={look.template === template} onChange={() => onChange({ template, color: 0 })} className="mt-1 size-4 shrink-0 accent-link" />
                      <span>
                        <span className="block font-bold text-ink">{name}</span>
                        <span className="hidden text-sm font-normal text-muted sm:block">{detail}</span>
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <fieldset>
          <legend className="mb-1 text-sm text-ink">Colour</legend>
          <div className="-ml-2 flex">
            {COLORS[look.template].map(([name, main], color) => (
              <label key={name} title={name} className="flex size-11 items-center justify-center">
                <span className="sr-only">{name}</span>
                <input
                  type="radio" name="color" value={color} checked={look.color === color} onChange={() => onChange({ ...look, color })} style={{ backgroundColor: main }}
                  className="size-7 cursor-pointer appearance-none rounded-full checked:ring-2 checked:ring-ink checked:ring-offset-3 checked:ring-offset-panel"
                />
              </label>
            ))}
          </div>
        </fieldset>
        {trial !== undefined && <a href={`/website/preview?template=${look.template}&color=${look.color}&trial=${trial ? 1 : 0}`} target="_blank" rel="noopener" className={buttonClass("secondary")}>
          See it with your gym<span className="sr-only"> (opens in a new tab)</span>
        </a>}
      </div>
    </>
  );
}

export const TrialChoice = ({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) => (
  <label className="flex gap-3">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4 shrink-0 accent-link" />
    <span>
      <span className="block font-bold text-ink">We give a free trial</span>
      <span className="block text-sm font-normal text-muted">The website then says “Book a free trial”. Leave it off and it says “Message us”.</span>
    </span>
  </label>
);
