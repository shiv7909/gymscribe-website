import { Check, ChevronDown } from "lucide-react";
import Image from "next/image";
import { Button, buttonClass } from "@/components/ui";
import { QUESTIONS } from "@/components/website/steps";
import type { Template } from "@/lib/website/content";

/** What members ask, and what the website shows them. Only things every template really has. */
const ASKED = [
  ["How much for 3 months?", "Your plans and prices. Change a price in GymScribe and it changes on the website too."],
  ["What time are you open? Is there ladies time?", "Your timings, Sunday timing and ladies only time."],
  ["Where is the gym?", "Your address, a map and a button for directions."],
  ["Which machines do you have?", "Your photos, machines and facilities."],
  ["Are the trainers good?", "Your trainers, member results, achievements and reviews."],
  ["Can I try it for one day?", "They send a short form. You see their name and number in GymScribe and call them."],
];
const REASONS = [
  ["Your posts go down. Your website stays.", "On Instagram, new people have to search old posts for your fees. On a website everything is in one place."],
  ["One link for everywhere", "Put it on your Instagram, WhatsApp, Google Maps page and gym board."],
  ["People trust what they can see", "Your owner’s name, real photos and trophies show that this is a serious gym."],
];
const HAS = [
  "Your logo and gym name", "Contact form, WhatsApp and call", "Main photo and 20 gym photos", "Plans and prices", "What all plans include", "Offers with a last day", "Free trial",
  "Timings and ladies time", "Classes this week", "Facilities and machines", "Trainers", "Member results", "Achievements",
  "Reviews", "Owner’s photo and message", "Supplements", "Gym rules", "Map and directions", "Instagram and YouTube",
];

const more = "group rounded-card border border-line bg-panel [&_summary]:flex [&_summary]:min-h-16 [&_summary]:cursor-pointer [&_summary]:list-none [&_summary]:items-center [&_summary]:justify-between [&_summary]:gap-4 [&_summary]:rounded-card [&_summary]:px-5 [&_summary]:py-3 [&_summary]:text-lg [&_summary]:text-ink lg:[&_summary]:px-7 [&_summary::-webkit-details-marker]:hidden";
const Arrow = () => <ChevronDown size={20} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" />;

/** Shown before the website maker: what it is, what it costs and how short it is. The reasons are there for whoever wants them. */
export function WhyWebsite({ template, address, begun, price, start }: { template: Template; address: string; begun: boolean; price: string; start: () => void }) {
  return (
    <div className="space-y-4">
      <section className="grid items-center gap-7 rounded-card border border-line bg-panel p-5 lg:grid-cols-2 lg:gap-10 lg:p-7">
        <div>
          <h2 className="text-xl leading-snug font-normal lg:text-2xl">Why your gym needs a website</h2>
          <p className="mt-3 max-w-prose">Before joining, people look at a gym on their phone. Show them your photos, fees and timings in one link.</p>
          <ol className="mt-5 space-y-2.5 text-ink">
            {[`Answer ${QUESTIONS.length} easy questions`, "See your website", "Pay only if you like it"].map((one, i) => (
              <li key={one} className="flex items-center gap-3"><span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-tint text-sm font-bold text-link">{i + 1}</span>{one}</li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button type="button" onClick={start}>{begun ? "Continue my website" : "Make my website"}</Button>
            <a href="/build-your-website" target="_blank" rel="noopener" className={buttonClass("secondary")}>See samples<span className="sr-only"> (in a new tab)</span></a>
          </div>
          <p className="mt-4 text-sm text-muted">{price}</p>
        </div>
        <figure className="min-w-0 overflow-hidden rounded-control border border-line-strong">
          <figcaption className="truncate bg-surface px-4 py-2.5 text-sm text-muted"><span className="sr-only">Your website’s address: </span>{address}</figcaption>
          <Image src={`/build-your-website/img/${template}-hero.webp`} alt="A sample gym website" width={640} height={400} unoptimized loading="eager" className="w-full" />
        </figure>
      </section>

      <details className={more}>
        <summary>It answers what people ask you every day<Arrow /></summary>
        <dl className="divide-y divide-line px-5 pb-3 lg:px-7">
          {ASKED.map(([question, answer]) => (
            <div key={question} className="grid gap-x-8 gap-y-2 py-4 sm:grid-cols-2 sm:items-center">
              <dt className="w-fit rounded-[1.125rem] rounded-bl-[0.25rem] bg-surface px-4 py-2.5 text-sm text-ink">{question}</dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
      </details>
      <details className={more}>
        <summary>Instagram alone is not enough<Arrow /></summary>
        <ul className="grid gap-6 px-5 pt-2 pb-6 lg:grid-cols-3 lg:px-7">
          {REASONS.map(([title, text]) => <li key={title}><h3 className="text-base font-bold text-ink">{title}</h3><p className="mt-1 text-sm">{text}</p></li>)}
        </ul>
      </details>
      <details className={more}>
        <summary>Everything your website can have<Arrow /></summary>
        <div className="px-5 pb-6 lg:px-7">
          <p className="text-sm text-muted">You add only what you want. The rest does not show.</p>
          <ul className="mt-4 grid gap-x-6 gap-y-3 min-[26rem]:grid-cols-2 lg:grid-cols-3">
            {HAS.map((one) => <li key={one} className="flex items-start gap-2.5 text-sm text-ink"><Check size={18} aria-hidden="true" className="mt-px shrink-0 text-good" />{one}</li>)}
          </ul>
        </div>
      </details>
    </div>
  );
}
