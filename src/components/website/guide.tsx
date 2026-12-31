"use client";

import { Check, ChevronRight, ImagePlus } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { Button, Card, Field, FormError } from "@/components/ui";
import { GymName } from "@/components/website/gym-name";
import { LiveWebsite, type Known } from "@/components/website/live";
import { ColorPicker, LookPicker, type Look } from "@/components/website/look";
import { PhotoSlot } from "@/components/website/photos";
import { QUESTIONS, type Question, type Step } from "@/components/website/steps";
import { renameGym } from "@/lib/actions/gym";
import { FACILITIES, KINDS, kindOf, LIMITS, type Content } from "@/lib/website/content";

type Props = {
  step: Question; look: Look; content: Content; gymId: string; known: Known; saved: ReactNode;
  setLook: (look: Look) => void; set: (more: Partial<Content>) => void; setPhotos: (next: (photos: string[]) => string[]) => void; go: (step: Step) => void;
};

const TITLES: Record<Question, [title: string, about: string]> = {
  name: ["What is your gym’s name?", "Type it the way it is on your board."],
  kind: ["What kind of gym is it?", "We pick a look that suits it. You can change it any day."],
  hours: ["When are you open?", "Tap the closest one, or type your own."],
  shots: ["Add 3 photos", "Take them now with your phone, or choose old ones. You can also do this later."],
  has: ["What does your gym have?", "Tap everything you have."],
  trial: ["Can new people try one day free?", "Their message comes to your WhatsApp."],
};

/** One answer to tap. */
function Answer({ on, wide, children, onClick }: { on: boolean; wide?: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button" aria-pressed={on} onClick={onClick}
      className={`flex min-h-14 w-full items-center gap-3 rounded-control border px-4 py-2 text-left text-ink transition-colors ${wide ? "" : "text-sm"} ${on ? "border-link bg-primary-tint font-bold" : "border-line-strong hover:border-ink"}`}
    >
      {children}
      {on && <Check size={20} aria-hidden="true" className="ml-auto shrink-0 text-link" />}
    </button>
  );
}
const two = "grid grid-cols-2 gap-2.5";

function Kind({ look, content, setLook, set }: Props) {
  const kind = kindOf(look.template);
  return (
    <>
      <div className="grid gap-2.5" role="group" aria-label="Kind of gym">
        {KINDS.map((one) => (
          <Answer
            key={one.kind} wide on={one === kind}
            onClick={() => {
              if (one === kind) return;
              setLook({ template: one.templates[0][0], color: 0 });
              // A gym for women says so on its website, unless the owner has chosen something else
              const women = one.templates[0][0] === "bloom";
              if (women ? !content.who : content.who === "women") set({ who: women ? "women" : "" });
            }}
          >
            <Image src={`/build-your-website/img/${one.templates[0][0]}-hero.webp`} alt="" width={96} height={64} unoptimized className="h-14 w-20 shrink-0 rounded-lg object-cover" />
            <span><span className="block">{one.name}</span><span className="block text-sm font-normal text-muted">{one.feel}</span></span>
          </Answer>
        ))}
      </div>
      {kind.templates.length > 1 && <div className="mt-6"><LookPicker look={look} only={kind} onChange={setLook} /></div>}
      <div className="mt-5"><ColorPicker name="tint" look={look} onChange={setLook} /></div>
    </>
  );
}

const Hours = ({ content, set }: Props) => (
  <div className="space-y-6">
    <div>
      <h3 className="mb-2.5 text-sm">Monday to Saturday</h3>
      <div className={two} role="group" aria-label="Monday to Saturday">
        {["5 am to 10 pm", "6 am to 10 pm", "5 am to 11 pm", "Open 24 hours"].map((one) => <Answer key={one} on={content.hours === one} onClick={() => set({ hours: one })}>{one}</Answer>)}
      </div>
      <div className="mt-4"><Field label="Or type your own time" name="own-hours" optional maxLength={120} placeholder="5 am to 11 am, 4 pm to 10 pm" value={content.hours} onChange={(e) => set({ hours: e.target.value })} /></div>
    </div>
    <div>
      <h3 className="mb-2.5 text-sm">Sunday</h3>
      <div className={two} role="group" aria-label="Sunday">
        {[...(content.hours.trim() ? [["Same as other days", content.hours.trim().slice(0, 60)]] : []), ["6 am to 12 pm", "6 am to 12 pm"], ["Closed", "Closed"]].map(([label, value]) => <Answer key={label} on={content.sunday === value} onClick={() => set({ sunday: value })}>{label}</Answer>)}
      </div>
    </div>
    {content.who !== "women" && <Field label="Is there a ladies only time?" name="own-ladies" optional maxLength={60} placeholder="11 am to 3 pm" value={content.ladies} onChange={(e) => set({ ladies: e.target.value })} />}
  </div>
);

const WANTED = ["The gym floor", "Your best machines", "The front of the gym"];
/** Three places that say what to take. The first one is the big photo at the top of the website. */
function Shots({ gymId, content, setPhotos }: Props) {
  const [slots, setSlots] = useState(() => WANTED.map((_, i) => content.photos[i] ?? ""));
  const latest = useRef(slots); // two photos can be on their way at the same time
  function put(i: number, name: string) {
    const before = latest.current, next = before.with(i, name);
    latest.current = next;
    setSlots(next);
    setPhotos((now) => [...next.filter(Boolean), ...now.filter((one) => !before.includes(one) && !next.includes(one))].slice(0, LIMITS.photos));
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 max-sm:[&>:first-child]:col-span-2">
      {WANTED.map((what, i) => (
        <PhotoSlot key={what} gymId={gymId} photo={slots[i]} what={what} onChange={(name) => put(i, name)}>
          <ImagePlus size={24} aria-hidden="true" />{i ? "Tap to add" : "Tap to add your main photo"}
        </PhotoSlot>
      ))}
    </div>
  );
}

const Has = ({ content, set }: Props) => (
  <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Facilities">
    {FACILITIES.map((one) => {
      const on = content.has.includes(one);
      return <Answer key={one} on={on} onClick={() => set({ has: FACILITIES.filter((f) => (f === one ? !on : content.has.includes(f))) })}>{one}</Answer>;
    })}
  </div>
);

function Trial({ content, set }: Props) {
  const [told, setTold] = useState(false); // "No" isn't marked before the owner says it
  const say = (trial: boolean) => { setTold(true); set({ trial }); };
  return (
    <div className="grid gap-2.5" role="group" aria-label="Free trial">
      <Answer wide on={content.trial} onClick={() => say(true)}><span><span className="block">Yes, one free day</span><span className="block text-sm font-normal text-muted">The big button says “Book a free trial”</span></span></Answer>
      <Answer wide on={told && !content.trial} onClick={() => say(false)}><span><span className="block">No</span><span className="block text-sm font-normal text-muted">The big button says “Message us”</span></span></Answer>
    </div>
  );
}

const PARTS = { kind: Kind, hours: Hours, shots: Shots, has: Has, trial: Trial };

/** One easy question at a time, with the website changing beside it. */
export function Guide(props: Props) {
  const { step, go, saved, content, gymId, known, look } = props;
  const at = QUESTIONS.indexOf(step), [title, about] = TITLES[step], Part = step === "name" ? Kind : PARTS[step];
  // The name belongs to the whole gym, so it is saved on its own and not with the website's draft
  const [typed, setTyped] = useState<string>(), [error, setError] = useState<string>(), [pending, start] = useTransition();
  const name = typed ?? known.gym_name.trim();
  const shown = useMemo(() => ({ ...known, gym_name: name.trim() || known.gym_name }), [known, name]);
  function keepName() {
    if (pending) return;
    if (!name.trim()) return setError("Enter the gym name.");
    if (name.trim() === known.gym_name.trim()) return go("kind");
    start(async () => {
      const result = await renameGym(name).catch(() => ({ error: "Couldn't reach the server. Check your connection and try again." }));
      if (result.error) return setError(result.error);
      go("kind");
    });
  }
  const heading = useRef<HTMLHeadingElement>(null), first = useRef(true);
  // Someone using a screen reader or the keyboard is taken to the new question
  useEffect(() => { if (first.current) first.current = false; else heading.current?.focus({ preventScroll: true }); }, [step]);
  const empty = (step === "hours" && !content.hours.trim()) || (step === "shots" && !content.photos.length) || (step === "has" && !content.has.length);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_21rem]">
      <section className="min-w-0 rounded-card border border-line bg-panel p-5 lg:p-7">
        <p className="text-sm text-muted">Step {at + 1} of {QUESTIONS.length + 1}</p>
        <div aria-hidden="true" className="mt-2.5 mb-6 flex gap-1.5">{[...QUESTIONS, "ready"].map((one, i) => <span key={one} className={`h-1.5 flex-1 rounded-full ${i <= at ? "bg-link" : "bg-surface"}`} />)}</div>
        <h2 ref={heading} tabIndex={-1} className="text-xl leading-snug font-normal outline-none lg:text-2xl">{title}</h2>
        <p className="mt-1 mb-5">{about}</p>
        {step === "name" ? (
          <>
            <Field
              label="Gym name" name="gym-name" optional={false} required={false} maxLength={80} autoComplete="organization" enterKeyHint="next" value={name} className="text-lg font-bold"
              hint="This name is also on your receipts and WhatsApp messages."
              onChange={(e) => { setError(undefined); setTyped(e.target.value); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); keepName(); } }}
            />
            <FormError>{error}</FormError>
          </>
        ) : <Part {...props} />}
        {step === "name" && <p className="mt-6 flex gap-2.5 rounded-control bg-good-tint px-4 py-3 text-sm text-ink"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-good" />Your phone number, address and prices are already filled in from GymScribe.</p>}
        <div className="mt-7 flex items-center justify-between gap-3 border-t border-line pt-5">
          <Button variant="secondary" disabled={!at} onClick={() => go(QUESTIONS[at - 1])}>Back</Button>
          <span className="text-sm text-muted max-[22rem]:hidden">{saved}</span>
          {/* Two buttons with keys: one button that turned into "submit" during its own tap would also skip the next question */}
          {step === "name" ? <Button key="name" busy={pending} onClick={keepName}>{pending ? "Saving…" : "Next"}</Button> : <Button key="next" type="submit">{empty ? "Skip for now" : "Next"}</Button>}
        </div>
      </section>
      <Beside {...{ gymId, look, content }} known={shown} />
    </div>
  );
}

const Beside = (props: { gymId: string; known: Known; look: Look; content: Content }) => (
  <aside aria-label="Your website" className="lg:sticky lg:top-24">
    <p className="mb-2.5 text-center text-sm text-muted">Your website, while you answer</p>
    <LiveWebsite {...props} />
  </aside>
);

/** After the questions: what is on the website, what can still be added, and the two ways on. */
export function Ready({ content, gymId, known, look, open, see, busy, pay }: {
  content: Content; gymId: string; known: Known; look: Look; busy: boolean; pay: () => void; see: () => void;
  /** Opens the full editor at one of its cards. */
  open: (step: Step, part: string) => void;
}) {
  const [done, more]: [label: string, about: string, added: boolean, step: Step, part: string][][] = [
    [
      ["Look and colour", "", true, "look", ""],
      ["Prices", known.plans.length ? "From your GymScribe plans" : "You have no plans on sale yet", known.plans.length > 0, "details", "prices"],
      ["Address and timings", "", !!(content.address && content.hours), "details", "place"],
      ["Gym photos", content.photos.length ? `${content.photos.length} of ${LIMITS.photos}` : "", content.photos.length > 0, "photos", "gym-photos"],
      ["Facilities", "", content.has.length > 0, "details", "facilities"],
      ["Free trial and offer", content.trial ? "You give a free trial" : "No free trial", !!(content.trial || content.deal), "details", "words"],
    ],
    [
      ["Logo", "", !!content.logo, "photos", "logo"],
      ["Google rating and reviews", "New people look at this first", !!(content.rating || content.reviews.length), "details", "reviews"],
      ["Trainers", "", content.coaches.length > 0, "photos", "trainers"],
      ["Member results", "Before and after photos", content.results.length > 0, "photos", "results"],
      ["What you offer", "Weight loss, muscle building", content.offers.length > 0, "details", "offers"],
      ["About your gym", "Your story, and the owner", !!(content.about || content.owner.title), "details", "about"],
      ["Everything else", "Classes, rules, supplements, questions", false, "details", ""],
    ],
  ];
  const list = (rows: typeof done) => (
    <ul className="divide-y divide-line border-y border-line">
      {rows.map(([label, about, added, step, part]) => (
        <li key={label}>
          <button type="button" onClick={() => open(step, part)} className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left hover:text-ink">
            <span aria-hidden="true" className={`flex size-6 shrink-0 items-center justify-center rounded-full ${added ? "bg-good-tint text-good" : "border border-line-strong"}`}>{added && <Check size={16} />}</span>
            <span className="min-w-0 flex-1"><span className="block text-ink">{label}</span>{about && <span className="block text-sm text-muted">{about}</span>}</span>
            <span className="shrink-0 text-sm font-bold text-link">{added ? "Change" : label === "Everything else" ? "See" : "Add"}</span>
            <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted" />
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_21rem]">
      <div className="min-w-0 space-y-4">
        <Card title="Your website is ready">
          <p className="mb-5">Look at it first. Nobody else can see it until you pay.</p>
          <div className="flex flex-wrap gap-3">
            <Button busy={busy} onClick={see}>{busy ? "Opening…" : "See my website"}</Button>
            <Button variant="secondary" onClick={pay}>Put it live</Button>
          </div>
        </Card>
        <Card title="On your website"><div className="mb-4"><GymName name={known.gym_name.trim()} /></div>{list(done)}</Card>
        <Card title="Add more, now or any day"><p className="mb-4 text-sm text-muted">What you leave out does not show.</p>{list(more)}</Card>
      </div>
      <Beside {...{ gymId, known, look, content }} />
    </div>
  );
}
