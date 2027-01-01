"use client";

import { Check, ChevronRight, ImagePlus } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { Button, Card, Field, FormError, TextArea } from "@/components/ui";
import { Logo as Mark } from "@/components/logo";
import { GymName } from "@/components/website/gym-name";
import { LiveWebsite, type Known } from "@/components/website/live";
import { ColorPicker, LookPicker, type Look } from "@/components/website/look";
import { Gallery, LogoPicker, photoCount, PhotoSlot } from "@/components/website/photos";
import { QUESTIONS, type Question, type Step } from "@/components/website/steps";
import { renameGym } from "@/lib/actions/gym";
import { plural } from "@/lib/format";
import { CONTACT, FACILITIES, KINDS, kindOf, type ContactWay, type Content } from "@/lib/website/content";

type Props = {
  step: Question; look: Look; content: Content; gymId: string; known: Known; saved: ReactNode;
  setLook: (look: Look) => void; set: (more: Partial<Content>) => void; setPhotos: (next: (photos: string[]) => string[]) => void; go: (step: Step) => void;
};

const TITLES: Record<Question, [title: string, about: string]> = {
  name: ["What is your gym’s name?", "Type it the way it is on your board."],
  logo: ["Do you have a logo?", "It goes beside your gym’s name. No logo? Skip this one."],
  kind: ["What kind of gym is it?", "We pick a look that suits it. You can change it any day."],
  hours: ["When are you open?", "Tap the closest one, or type your own."],
  place: ["Where is your gym?", "People get a map and directions from this."],
  main: ["Choose your main photo", "It is the first thing people see, so use your best one. The gym floor looks good here."],
  shots: ["Now add more gym photos", "Up to 20. You can choose many together: machines, weights, the front of the gym."],
  has: ["What does your gym have?", "Tap everything you have."],
  trial: ["Can new people try one day free?", "Many people join after one free day."],
  contact: ["How can people contact you?", "Choose one or more. You can change it any day."],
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

const Logo = ({ gymId, known, content, set }: Props) => <LogoPicker gymId={gymId} gym={known.gym_name.trim()} logo={content.logo} onChange={(logo) => set({ logo })} />;

const Where = ({ content, set }: Props) => (
  <div className="space-y-5">
    <TextArea label="Address" name="own-address" optional maxLength={200} rows={2} placeholder="2nd floor, Metro Plaza, Kondapur main road" value={content.address} onChange={(e) => set({ address: e.target.value })} />
    <Field label="City" name="own-city" optional maxLength={40} value={content.city} onChange={(e) => set({ city: e.target.value })} />
    <Field label="What is near it?" name="own-landmark" optional maxLength={200} placeholder="Opposite SBI bank" value={content.landmark} onChange={(e) => set({ landmark: e.target.value })} />
  </div>
);

const Main = ({ gymId, content, setPhotos }: Props) => (
  <div className="max-w-md">
    <PhotoSlot gymId={gymId} photo={content.photos[0] ?? ""} what="Main photo" onChange={(name) => setPhotos((now) => [...(name ? [name] : []), ...now.slice(1)])}>
      <ImagePlus size={24} aria-hidden="true" />Tap to add your main photo
    </PhotoSlot>
  </div>
);

const Shots = ({ gymId, content, setPhotos }: Props) => <Gallery gymId={gymId} photos={content.photos} onChange={setPhotos} />;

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

const WAYS: Record<ContactWay, [name: string, about: string]> = {
  form: ["A form", "They write their name, number and question. You see it under Enquiries in GymScribe."],
  whatsapp: ["WhatsApp", "One tap opens a chat with you."],
  call: ["Phone call", "One tap calls you."],
};
/** The ways a visitor can reach the gym. One always stays on. */
export function ContactWays({ content, set }: Pick<Props, "content" | "set">) {
  const [last, setLast] = useState(false);
  function tap(way: ContactWay) {
    const next = CONTACT.filter((one) => (one === way ? !content.contact.includes(one) : content.contact.includes(one)));
    setLast(!next.length);
    if (next.length) set({ contact: next });
  }
  return (
    <>
      <div className="grid gap-2.5" role="group" aria-label="How people contact you">
        {CONTACT.map((way) => (
          <Answer key={way} wide on={content.contact.includes(way)} onClick={() => tap(way)}>
            <span><span className="block">{WAYS[way][0]}</span><span className="block text-sm font-normal text-muted">{WAYS[way][1]}</span></span>
          </Answer>
        ))}
      </div>
      <p role="status" className="mt-2 text-sm text-ink">{last && "Keep at least one, so that people can reach you."}</p>
    </>
  );
}

const Contact = ({ content, set }: Props) => (
  <>
    <ContactWays content={content} set={set} />
    {content.contact.some((way) => way !== "form") && (
      <div className="mt-4"><Field label="Your number for calls and WhatsApp" name="own-phone" type="tel" optional={false} required={false} maxLength={20} value={content.phone} onChange={(e) => set({ phone: e.target.value })} /></div>
    )}
  </>
);

/** What the owner answered, said back to them in a few words. */
function answered(step: Question, { look, content: c }: Props, name: string) {
  const more = c.photos.length - 1;
  return {
    name, logo: c.logo ? "Logo added" : "No logo", kind: `${kindOf(look.template).name}, ${look.template[0].toUpperCase()}${look.template.slice(1)} look`,
    hours: c.hours.trim() || "I’ll add timings later", place: [c.address.trim().split("\n")[0], c.city.trim()].filter(Boolean).join(", ") || "I’ll add the address later",
    main: c.photos.length ? "Main photo added" : "I’ll add photos later", shots: more > 0 ? plural(more, "more photo") : "No more photos for now",
    has: c.has.length ? c.has.slice(0, 3).join(", ") + (c.has.length > 3 ? ` and ${c.has.length - 3} more` : "") : "I’ll add facilities later",
    trial: c.trial ? "Yes, one free day" : "No free trial", contact: c.contact.map((way) => WAYS[way][0]).join(", "),
  }[step];
}

const PARTS = { logo: Logo, kind: Kind, hours: Hours, place: Where, main: Main, shots: Shots, has: Has, trial: Trial, contact: Contact };
/** The part of the small website that each question is about. */
const SHOWS: Partial<Record<Question, string>> = { hours: "visit", place: "visit", shots: "photos", has: "gym", contact: "visit" };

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
    if (name.trim() === known.gym_name.trim()) return go("logo");
    start(async () => {
      const result = await renameGym(name).catch(() => ({ error: "Couldn't reach the server. Check your connection and try again." }));
      if (result.error) return setError(result.error);
      go("logo");
    });
  }
  const heading = useRef<HTMLHeadingElement>(null), first = useRef(true);
  // Someone using a screen reader or the keyboard is taken to the new question
  useEffect(() => { if (first.current) first.current = false; else heading.current?.focus({ preventScroll: true }); }, [step]);
  const empty = (step === "hours" && !content.hours.trim()) || (step === "logo" && !content.logo) || (step === "place" && !content.address.trim()) || (step === "main" && !content.photos.length) || (step === "shots" && content.photos.length < 2) || (step === "has" && !content.has.length);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_21rem]">
      <section className="min-w-0 rounded-card border border-line bg-panel p-5 lg:p-7">
        <p className="text-sm text-muted">Step {at + 1} of {QUESTIONS.length + 1}</p>
        <div aria-hidden="true" className="mt-2.5 mb-6 flex gap-1.5">{[...QUESTIONS, "ready"].map((one, i) => <span key={one} className={`h-1.5 flex-1 rounded-full ${i <= at ? "bg-link" : "bg-surface"}`} />)}</div>
        {/* Like a chat: what they said last, then what GymScribe asks next */}
        <div key={step} className="animate-enter">
          {at > 0 && (
            <button type="button" onClick={() => go(QUESTIONS[at - 1])} className="mb-4 ml-auto block min-h-11 max-w-[85%] rounded-[1.125rem] rounded-br-[0.25rem] bg-primary-tint px-4 py-2.5 text-left text-sm break-words text-ink">
              <span className="sr-only">You said: </span>{answered(QUESTIONS[at - 1], props, name)}<span className="sr-only">. Change it</span>
            </button>
          )}
          <div className="mb-5 flex items-start gap-3">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[50%] bg-surface"><Mark size={18} name={false} /></span>
            <div className="min-w-0 flex-1 rounded-[1.125rem] rounded-tl-[0.25rem] bg-surface px-4 py-3">
              <h2 ref={heading} tabIndex={-1} className="text-xl leading-snug font-normal outline-none">{title}</h2>
              <p className="mt-1 text-sm">{about}</p>
            </div>
          </div>
        </div>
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
      <Beside {...{ gymId, look, content }} known={shown} show={SHOWS[step]} />
    </div>
  );
}

const Beside = (props: { gymId: string; known: Known; look: Look; content: Content; show?: string }) => (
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
      ["Gym photos", content.photos.length ? photoCount(content.photos) : "", content.photos.length > 0, "photos", "gym-photos"],
      ["Logo", "", !!content.logo, "photos", "logo"],
      ["How people contact you", content.contact.map((way) => WAYS[way][0]).join(", "), true, "details", "contact"],
      ["Facilities", "", content.has.length > 0, "details", "facilities"],
      ["Free trial and offer", content.trial ? "You give a free trial" : "No free trial", !!(content.trial || content.deal), "details", "words"],
    ],
    [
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
