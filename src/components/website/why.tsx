import { Check } from "lucide-react";
import Image from "next/image";
import { Button, buttonClass } from "@/components/ui";
import type { Template } from "@/lib/website/content";

/** What members ask, and what the website shows them. Only things every template really has. */
const ASKED = [
  ["How much for 3 months?", "Your plans and prices. Change a price in GymScribe and it changes on the website too."],
  ["What time are you open? Is there ladies time?", "Your timings, Sunday timing and ladies only time."],
  ["Where is the gym?", "Your address, a map and a button for directions."],
  ["Which machines do you have?", "Your photos, machines and facilities."],
  ["Are the trainers good?", "Your trainers, member results, achievements and reviews."],
  ["Can I try it for one day?", "They book a free trial, and the message comes to your WhatsApp."],
];
const REASONS = [
  ["Your posts go down. Your website stays.", "On Instagram, new people have to search old posts for your fees. On a website everything is in one place."],
  ["One link for everywhere", "Put it on your Instagram, WhatsApp, Google Maps page and gym board."],
  ["People trust what they can see", "Your owner’s name, real photos and trophies show that this is a serious gym."],
];
const HAS = [
  "Your logo and gym name", "Gym photos", "Plans and prices", "What all plans include", "Offers with a last day", "Free trial on WhatsApp",
  "Timings and ladies time", "Classes this week", "Facilities and machines", "Trainers", "Member results", "Achievements",
  "Reviews", "Owner’s photo and message", "Supplements", "Gym rules", "Map and directions", "Instagram and YouTube",
];

/** Shown before the website maker: why a gym needs a website, and everything it gets. */
export function WhyWebsite({ template, address, begun, price, start }: { template: Template; address: string; begun: boolean; price: string; start: () => void }) {
  const go = <Button type="button" onClick={start}>{begun ? "Continue my website" : "Make my website"}</Button>;
  return (
    <div className="space-y-4">
      <section className="grid items-center gap-7 rounded-card border border-line bg-panel p-5 lg:grid-cols-2 lg:gap-10 lg:p-7">
        <div>
          <h2 className="text-xl leading-snug font-normal lg:text-2xl">Why your gym needs a website</h2>
          <p className="mt-3 max-w-prose">Before joining, people look at a gym on their phone. If they can&apos;t find your photos, fees and timings, they may look at another gym.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {go}
            <a href="/build-your-website" target="_blank" rel="noopener" className={buttonClass("secondary")}>See samples<span className="sr-only"> (in a new tab)</span></a>
          </div>
        </div>
        <figure className="min-w-0 overflow-hidden rounded-control border border-line-strong">
          <figcaption className="truncate bg-surface px-4 py-2.5 text-sm text-muted"><span className="sr-only">Your website’s address: </span>{address}</figcaption>
          <Image src={`/build-your-website/img/${template}-hero.webp`} alt="A sample gym website" width={640} height={400} unoptimized className="w-full" />
        </figure>
      </section>

      <section className="rounded-card border border-line bg-panel p-5 lg:p-7">
        <h2 className="text-lg font-normal">It answers what people ask you every day</h2>
        <dl className="mt-3 divide-y divide-line">
          {ASKED.map(([question, answer]) => (
            <div key={question} className="grid gap-x-8 gap-y-2 py-4 sm:grid-cols-2 sm:items-center">
              <dt className="w-fit rounded-[1.125rem] rounded-bl-[0.25rem] bg-surface px-4 py-2.5 text-sm text-ink">{question}</dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rounded-card border border-line bg-panel p-5 lg:p-7">
        <h2 className="text-lg font-normal">Instagram alone is not enough</h2>
        <ul className="mt-4 grid gap-6 lg:grid-cols-3">
          {REASONS.map(([title, text]) => <li key={title}><h3 className="text-base font-bold text-ink">{title}</h3><p className="mt-1 text-sm">{text}</p></li>)}
        </ul>
      </section>

      <section className="rounded-card border border-line bg-panel p-5 lg:p-7">
        <h2 className="text-lg font-normal">Everything your website can have</h2>
        <p className="mt-1 text-sm text-muted">You add only what you want. The rest does not show.</p>
        <ul className="mt-4 grid gap-x-6 gap-y-3 min-[26rem]:grid-cols-2 lg:grid-cols-3">
          {HAS.map((one) => <li key={one} className="flex items-start gap-2.5 text-sm text-ink"><Check size={18} aria-hidden="true" className="mt-px shrink-0 text-good" />{one}</li>)}
        </ul>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-line pt-6">
          {go}
          <p className="min-w-0 flex-1 basis-60 text-sm">{price}</p>
        </div>
      </section>
    </div>
  );
}
