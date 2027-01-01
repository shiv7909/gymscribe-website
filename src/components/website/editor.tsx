"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useToast } from "@/components/toast";
import { Button, Card, Field, FormError, Select, TextArea, textLinkClass } from "@/components/ui";
import { BuyWebsite, type Offer } from "@/components/website/buy";
import { ContactWays, Guide, Ready } from "@/components/website/guide";
import { GymName } from "@/components/website/gym-name";
import type { Known } from "@/components/website/live";
import { ColorPicker, LookPicker, TrialChoice, TryLook, type Look } from "@/components/website/look";
import { LogoPicker, ManyPhotos, marked, OnePhoto, PhotoMap, PhotoPicker } from "@/components/website/photos";
import { EDIT, isEdit, isQuestion, Part, QUESTIONS, Tabs, useStep, type Step } from "@/components/website/steps";
import { WhyWebsite } from "@/components/website/why";
import { saveDraft, updateWebsite } from "@/lib/actions/website";
import { DAYS, FACILITIES, LIMITS, PAY, WHO, type Content, type Pair, type Person, type Template } from "@/lib/website/content";

const never = () => () => {};
type Fallback = { address: string; city: string; phone: string };

const TABS = EDIT.map(([id]) => id);
const DRAFT: Step[] = [...QUESTIONS, ...TABS, "ready", "pay"];

/**
 * Where an owner makes their website. With an `offer` it isn't bought yet: they answer a few questions, see it, and then pay.
 * The full editor is for adding more, before or after that.
 */
export function WebsiteEditor({ template, color, saved, gymId, gym, known, fallback, plans, offer, why }: {
  template: Template; color: number; saved: Content; gymId: string; gym: string; known: Known; fallback: Fallback; plans: string[]; offer?: Offer;
  /** Opens on why a gym needs a website, and the maker comes after it. */
  why?: { address: string; begun: boolean; price: string };
}) {
  const toast = useToast();
  const [look, setLook] = useState<Look>({ template, color });
  const [content, setContent] = useState<Content>(() => ({ ...saved, address: saved.address || fallback.address, city: saved.city || fallback.city, phone: saved.phone || fallback.phone }));
  const [kept, setKept] = useState({ look, content });
  const changed = kept.look !== look || kept.content !== content;
  const leaving = useRef(false);
  // On a slow phone the page can be seen before it works. Words typed that early would be lost, so typing waits for it.
  const ready = useSyncExternalStore(never, () => true, () => false);
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  // A phone's back button shouldn't lose twenty minutes of typing.
  useEffect(() => {
    if (!changed) return;
    const ask = (event: BeforeUnloadEvent) => { if (!leaving.current) event.preventDefault(); };
    addEventListener("beforeunload", ask);
    return () => removeEventListener("beforeunload", ask);
  }, [changed]);

  // Until it is bought nobody else sees it, so it saves by itself. A live website changes only when the owner says so.
  const draft = !!offer;
  const [step, setStep, chosen] = useStep(draft ? DRAFT : TABS);
  useEffect(() => {
    if (!draft || !changed) return;
    const later = setTimeout(async () => {
      const result = await saveDraft(look, content).catch(() => undefined);
      if (!result?.saved) return;
      setKept({ look, content });
      if (location.search) history.replaceState(null, "", location.pathname + (location.hash || `#${QUESTIONS[0]}`)); // the look in the link was only the first choice
    }, 1200);
    return () => clearTimeout(later);
  }, [draft, changed, look, content]);

  const set = (more: Partial<Content>) => setContent((now) => ({ ...now, ...more }));
  // Changes are made to what is there now: a photo can finish uploading while the owner is still typing.
  const change = <K extends keyof Content>(key: K) => (next: (now: Content[K]) => Content[K]) => setContent((now) => ({ ...now, [key]: next(now[key]) }));
  const setOwner = (more: Partial<Person>) => change("owner")((now) => ({ ...now, ...more }));
  const text = (key: "headline" | "landmark" | "first_day" | "rating" | "rated_by" | "intro" | "deal" | "machines" | "joining" | "training" | "sunday" | "ladies" | "has_more" | "includes" | "rules" | "store" | "about_title" | "about" | "address" | "city" | "hours" | "phone" | "map" | "instagram" | "youtube", maxLength: number) => ({
    name: key, value: content[key], maxLength, optional: true, onChange: (e: { target: { value: string } }) => set({ [key]: e.target.value }),
  });
  /** The first box that still needs something, even one inside a closed part. */
  const unfinished = () => form.current!.querySelector<HTMLInputElement>("[data-step] :is(input, textarea, select):invalid");
  const stepOf = (box: HTMLElement) => box.closest<HTMLElement>("[data-step]")!.dataset.step as Step;

  /** Takes the owner to the box and says what is missing. */
  function finished() {
    const box = unfinished();
    if (!box) return true;
    if (stepOf(box) !== step) flushSync(() => setStep(stepOf(box)));
    box.closest("details")?.setAttribute("open", "");
    box.reportValidity();
    return false;
  }

  function go(next: Step) {
    setError(undefined);
    const ahead = DRAFT.indexOf(next) > DRAFT.indexOf(step);
    if (!draft || !isEdit(step) || !ahead || finished()) setStep(next);
  }

  /** From the list at the end, straight to one card of the full editor. */
  function open(next: Step, part: string) {
    flushSync(() => setStep(next));
    const card = part ? document.getElementById(`part-${part}`) : null;
    if (!card) return;
    if (card instanceof HTMLDetailsElement) card.open = true;
    card.scrollIntoView();
    card.querySelector<HTMLElement>("summary, input, button")?.focus({ preventScroll: true });
  }

  /** Someone who comes back goes on from the first question they left empty. */
  function begin() {
    const empty = { name: false, logo: false, kind: false, hours: !content.hours, place: false, main: !content.photos.length, shots: false, has: !content.has.length, trial: false, contact: false };
    setStep(why?.begun ? (QUESTIONS.find((q) => empty[q]) ?? "ready") : QUESTIONS[0]);
  }

  function save() {
    setError(undefined);
    if (!finished()) return;
    start(async () => {
      try {
        const result = await (draft ? saveDraft : updateWebsite)(look, content);
        if (result.saved) setKept({ look, content });
        if (result.error || !result.saved) return setError(result.error);
        if (!draft) return toast("Your website is updated");
        leaving.current = true;
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a plain page of its own, not one of the app's
        location.assign("/website/preview");
      } catch {
        setError("Couldn't reach the server. Check your connection and try again.");
      }
    });
  }

  /** Just before paying. The website opens with exactly this. */
  async function keep(slug: string) {
    const box = unfinished();
    if (box) return `Something in “${EDIT.find(([id]) => id === stepOf(box))![1]}” is only half filled in. Go back and finish it, or remove it.`;
    const result = await saveDraft(look, content, slug);
    if (result.saved) setKept({ look, content });
    return result.error;
  }

  const only = (id: Step) => ({ "data-step": id, hidden: step !== id, className: "space-y-4" });

  if (why && !chosen) return <WhyWebsite {...why} template={look.template} start={begin} />;
  return (
    <form ref={form} noValidate onSubmit={(e) => { e.preventDefault(); if (isQuestion(step)) go(QUESTIONS[QUESTIONS.indexOf(step) + 1] ?? "ready"); else if (draft) go("ready"); else save(); }} aria-busy={pending}>
      <fieldset disabled={!ready} className="min-w-0 space-y-4">
      {isEdit(step) && <Tabs step={step} go={go} />}
      {isQuestion(step) && <Guide {...{ step, look, content, gymId, known, setLook, set, go }} setPhotos={change("photos")} saved={changed ? "Saving…" : "Saved"} />}
      {step === "ready" && <Ready {...{ content, gymId, known, look, open }} busy={pending} see={save} pay={() => go("pay")} />}

      <div {...only("look")}>
        <Card title={draft ? "Choose how it looks" : "Look"}>
          <LookPicker look={look} onChange={setLook} />
          <div className="mt-5 flex flex-wrap items-end justify-between gap-4"><ColorPicker look={look} onChange={setLook} />{!draft && <TryLook look={look} trial={content.trial} />}</div>
        </Card>
      </div>

      <div {...only("photos")}>
        <PhotoMap gymId={gymId} gym={gym} template={look.template} color={look.color} content={content} />
        <div id="part-gym-photos" className="scroll-mt-24">
        <Card title={marked(1, "Gym photos")}>
          <PhotoPicker gymId={gymId} photos={content.photos} onChange={change("photos")} />
        </Card>
        </div>
        <div id="part-logo" className="scroll-mt-24">
        <Card title={marked(2, "Logo")}>
          <LogoPicker gymId={gymId} gym={gym} logo={content.logo} onChange={(logo) => set({ logo })} />
        </Card>
        </div>
        <div id="part-trainers" className="scroll-mt-24">
        <Card title={marked(3, "Trainers")}>
          <p className="mb-4 text-sm text-muted">The photo shows above the trainer&apos;s name, cut to a square. You can leave the photo out.</p>
          <Pairs<Person> label="Trainer" items={content.coaches} max={LIMITS.coaches} onChange={change("coaches")} first={["Name", 50, ""]} second={["What they teach", 120, "Muscle building, 8 years"]} gymId={gymId} />
        </Card>
        </div>
        <div id="part-results" className="scroll-mt-24">
        <Card title={marked(4, "Member results")}>
          <p className="mb-4 text-sm text-muted">Add many before and after photos together. Each is cut to a square. Names are not a must. Real results only, and ask the member first.</p>
          <Pairs<Person> label="Result" items={content.results} max={LIMITS.results} onChange={change("results")} first={["Member's first name", 50, "Kiran"]} second={["Their result", 120, "Lost 14 kg in 8 months"]} gymId={gymId} loose />
        </Card>
        </div>
        <div id="part-awards" className="scroll-mt-24">
        <Card title={marked(5, "Achievements")}>
          <p className="mb-4 text-sm text-muted">Trophies, certificates and competitions your gym or members won. Photos are cut to a square.</p>
          <Pairs<Person> label="Achievement" items={content.awards} max={LIMITS.awards} onChange={change("awards")} first={["What was won", 80, "Mr. Telangana 2024"]} second={["Who, or which place", 120, "Arif Khan, 2nd place"]} gymId={gymId} loose />
        </Card>
        </div>
        <div id="part-owner" className="scroll-mt-24">
        <Card title={marked(6, "Owner")}>
          <p className="mb-4 text-sm text-muted">People like to know who runs the gym. Leave it empty if you don&apos;t want this.</p>
          <OnePhoto gymId={gymId} photo={content.owner.photo} of="the owner" onChange={(photo) => setOwner({ photo })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Owner's name" name="owner-name" maxLength={50} optional={!content.owner.photo && !content.owner.text} placeholder="Raghav Reddy, owner" value={content.owner.title} onChange={(e) => setOwner({ title: e.target.value })} />
            <TextArea label="Message to new members" name="owner-text" maxLength={240} optional rows={2} placeholder="I train here every morning. Ask me anything." value={content.owner.text} onChange={(e) => setOwner({ text: e.target.value })} />
          </div>
        </Card>
        </div>
      </div>

      <div {...only("details")}>
        <p className="px-1 text-sm text-muted">Fill in what your gym has. Empty parts are left out of the website, and you can add them any day.</p>
        <Part id="part-place" title="Address and timings" about="Your gym's name, where you are and when you are open" added={!!content.hours} open>
          <div className="space-y-5">
            <GymName name={gym} />
            <TextArea label="Address" {...text("address", 200)} rows={2} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="City" {...text("city", 40)} />
              <Field label="WhatsApp and phone number" {...text("phone", 20)} type="tel" hint="People call and message this number." />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Monday to Saturday timings" {...text("hours", 120)} placeholder="5 am to 10 pm" />
              <Field label="Sunday timings" {...text("sunday", 60)} placeholder="6 am to 12 pm, or Closed" />
              <Select label="Who can join" name="who" optional value={content.who} onChange={(e) => set({ who: e.target.value as Content["who"] })}>
                <option value="">Don&apos;t show</option>
                {Object.entries(WHO).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
              <Field label="Ladies only time" {...text("ladies", 60)} placeholder="11 am to 3 pm" />
            </div>
            <TextArea label="How to find you" {...text("landmark", 200)} rows={2} placeholder="Opposite SBI bank, near metro pillar 210. Parking behind the building." />
            <Field label="Google Maps link" {...text("map", 400)} inputMode="url" hint="Open your gym in Google Maps, tap Share, and paste the link." />
            {content.address && (
              <label className="flex gap-3">
                <input type="checkbox" checked={content.show_map} onChange={(e) => set({ show_map: e.target.checked })} className="mt-1 size-4 shrink-0 accent-link" />
                <span>
                  <span className="block font-bold text-ink">Show a map on my website</span>
                  <span className="block text-sm font-normal text-muted">Google finds it from your gym&apos;s name and address. If the preview shows the wrong place, turn this off. Your Google Maps link still works.</span>
                </span>
              </label>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Instagram name" {...text("instagram", 100)} autoCapitalize="none" />
              <Field label="YouTube link" {...text("youtube", 200)} inputMode="url" hint="Paste the link of one video and it plays on your website." />
            </div>
          </div>
        </Part>
        <Part id="part-contact" title="How people contact you" about="A form, WhatsApp or a call" added>
          <ContactWays content={content} set={set} />
        </Part>
        <Part id="part-words" title="First words and offer" about="What people read first, free trial, offer now" added={!!(content.headline || content.intro || content.deal || content.trial)}>
          <div className="space-y-5">
            <Field label="Line under your gym's name" {...text("headline", 60)} placeholder="Get strong. Get fit." />
            <TextArea label="One or two lines about your gym" {...text("intro", 200)} rows={2} placeholder="A bodybuilding gym in Kondapur. Trainers are on the floor all day." />
            <TrialChoice checked={content.trial} onChange={(trial) => set({ trial })} />
            <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
              <Field label="Offer now" {...text("deal", 100)} placeholder="Join for 3 months and get 1 month free" />
              <Field label="Last day of the offer" name="deal_until" type="date" optional value={content.deal_until} onChange={(e) => set({ deal_until: e.target.value })} hint="It goes away by itself after this day." />
            </div>
          </div>
        </Part>
        <Part id="part-prices" title="Prices" about="Your plans, joining fee, personal training" added={!!(plans.length || content.joining || content.training)}>
          <p>
            {plans.length ? `Your website shows ${plans.join(", ")}.` : "You have no plans on sale, so the website shows none."}{" "}
            <Link href="/plans" className={textLinkClass}>{plans.length ? "Change your plans" : "Add a plan"}</Link>. The website follows within five minutes.
          </p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Joining fee" {...text("joining", 40)} placeholder="₹500, only once" />
            <Field label="Personal training price" {...text("training", 60)} placeholder="From ₹5,000 a month" />
          </div>
          <fieldset className="mt-5">
            <legend className="mb-1 text-sm text-ink">How members can pay</legend>
            <div className="flex flex-wrap gap-x-6">
              {PAY.map((one) => (
                <label key={one} className="flex min-h-11 items-center gap-3 text-ink">
                  <input type="checkbox" name="pay" value={one} checked={content.pay.includes(one)} onChange={(e) => set({ pay: PAY.filter((p) => (p === one ? e.target.checked : content.pay.includes(p))) })} className="size-4 shrink-0 accent-link" />
                  {one}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-5"><TextArea label="All plans include" {...text("includes", 300)} rows={2} placeholder="Cardio, Zumba, Diet plan" hint="Shown under your prices. Put a comma between them." /></div>
        </Part>
        <Part id="part-facilities" title="Facilities and machines" about="AC, parking, lockers, dumbbells" added={!!(content.has.length || content.machines)}>
          <fieldset>
            <legend className="mb-3 text-sm text-muted">Tick what your gym has</legend>
            <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3 lg:grid-cols-4">
              {FACILITIES.map((one) => (
                <label key={one} className="flex min-h-11 items-center gap-3 text-ink">
                  <input type="checkbox" name="has" value={one} checked={content.has.includes(one)} onChange={(e) => set({ has: FACILITIES.filter((f) => (f === one ? e.target.checked : content.has.includes(f))) })} className="size-4 shrink-0 accent-link" />
                  {one}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-5"><Field label="Anything else your gym has" {...text("has_more", 200)} placeholder="Sauna, Boxing ring" hint="Put a comma between them." /></div>
          <div className="mt-5"><TextArea label="Machines and weights" {...text("machines", 500)} rows={4} placeholder={"Dumbbells up to 50 kg\n6 squat racks\n8 treadmills"} hint="Write each one on a new line." /></div>
        </Part>
        <Part id="part-offers" title="What you offer" about="Muscle building, weight loss, personal training" added={content.offers.length > 0}>
          <Pairs label="Service" items={content.offers} max={LIMITS.offers} onChange={change("offers")} first={["Name", 40, "Weight loss"]} second={["Short description", 240, "Cardio, weights and a diet plan with normal home food."]} long />
        </Part>
        <Part title="Classes" about="Yoga, Zumba and others, with their times" added={content.week.some(Boolean)}>
          <p className="mb-4 text-sm text-muted">No classes in your gym? Leave this empty. If you have them, write the time and the class, with a comma between them: 6 am Yoga, 7 pm Zumba</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {DAYS.map((day, i) => (
              <Field key={day} label={day} name={`week-${i}`} optional maxLength={200} value={content.week[i]} onChange={(e) => set({ week: content.week.map((old, n) => (n === i ? e.target.value : old)) })} />
            ))}
          </div>
        </Part>
        <Part title="First day" about="What a new member should bring and expect" added={!!content.first_day}>
          <TextArea label="What happens on the first day" {...text("first_day", 500)} rows={4} placeholder={"Wear sports shoes and bring a towel\nMeet the trainer and tell us your goal\nTry the machines with the trainer’s help"} hint="Write each step on a new line. They are numbered for you." />
        </Part>
        <Part title="Questions and answers" about="What people ask before they join" added={content.questions.length > 0}>
          <Pairs label="Question" items={content.questions} max={LIMITS.questions} onChange={change("questions")} first={["Question", 120, "Can I pause my plan?"]} second={["Answer", 400, "Yes, once in 6 months, for up to 15 days."]} long />
        </Part>
        <Part id="part-reviews" title="Reviews" about="Your Google rating, and what your members say" added={!!(content.reviews.length || content.rating)}>
          <div className="mb-5 grid gap-5 sm:grid-cols-2">
            <Field label="Google rating" {...text("rating", 3)} inputMode="decimal" placeholder="4.8" hint="Copy it from your gym on Google Maps." />
            <Field label="How many ratings" {...text("rated_by", 9)} inputMode="numeric" placeholder="210" />
          </div>
          <p className="mb-4 text-sm text-muted">Use real words from real members, and ask them before you put their name here.</p>
          <Pairs label="Review" items={content.reviews} max={LIMITS.reviews} onChange={change("reviews")} first={["Member's name", 60, "Kiran, member since 2022"]} second={["What they said", 300, ""]} long />
        </Part>
        <Part title="Supplements" about="What you sell at the gym" added={!!content.store}>
          <TextArea label="What you sell" {...text("store", 300)} rows={3} placeholder="Whey protein and creatine from known brands. Ask us which one suits you." hint="Your website adds an “Ask on WhatsApp” button under it." />
        </Part>
        <Part title="Gym rules" about="Towel, shoes, no refund" added={!!content.rules}>
          <TextArea label="Your rules" {...text("rules", 800)} rows={4} placeholder={"Bring a towel and clean shoes\nFees once paid are not refunded"} hint="Write each one on a new line." />
        </Part>
        <Part id="part-about" title="About your gym" about="Your story, and numbers like 350 members" added={!!(content.about || content.facts.length)}>
          <div className="space-y-5">
            <Field label="Heading" {...text("about_title", 80)} placeholder="About us" />
            <TextArea label="Who started it, and what makes it different" {...text("about", 1200)} rows={5} />
            <Pairs label="Number" title="Numbers to show" items={content.facts} max={LIMITS.facts} onChange={change("facts")} first={["What it is", 40, "Members"]} second={["Number", 20, "350"]} />
          </div>
        </Part>
      </div>

      {offer && <div {...only("pay")}><BuyWebsite key={gym} {...offer} keep={keep} /></div>}

      {step === "pay" && <Button variant="secondary" onClick={() => go("ready")}>Back</Button>}
      {isEdit(step) && (
        <div className="sticky bottom-[calc(6rem+var(--badge))] z-20 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line-strong bg-raised p-3 pl-5 shadow-float md:bottom-[calc(1rem+var(--badge))]">
          <span className="text-sm">{!changed ? (draft ? "Saved" : "Everything is saved") : draft ? "Saving…" : "You have changes to save"}</span>
          <div className="ml-auto flex gap-2">
            {draft && <Button variant="secondary" busy={pending} onClick={save}>{pending ? "Opening…" : "See my website"}</Button>}
            {draft ? <Button type="submit">Done</Button> : <Button type="submit" busy={pending} disabled={!changed}>{pending ? "Saving…" : "Update website"}</Button>}
          </div>
          {error && <div className="w-full"><FormError>{error}</FormError></div>}
        </div>
      )}
      {step === "ready" && error && <FormError>{error}</FormError>}
      </fieldset>
    </form>
  );
}

/** With a photo the words are extra, so they are folded away until wanted and twelve photos stay a short list. */
function Words({ fold, filled, label, children }: { fold: boolean; filled: boolean; label: string; children: ReactNode }) {
  const [open] = useState(filled);
  if (!fold) return children;
  return (
    <details open={open}>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold text-link">{label}</summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}

type Box = [label: string, max: number, example: string];

/** A short list the owner adds to: services, reviews, trainers or numbers. With a `gymId`, each one can have a photo. `loose`: a photo or a name is enough. */
function Pairs<T extends Pair>({ label, title, items, max, onChange, first, second, long, gymId, loose }: {
  label: string; title?: string; items: T[]; max: number; onChange: (next: (items: T[]) => T[]) => void; first: Box; second: Box; long?: boolean; gymId?: string; loose?: boolean;
}) {
  const change = (i: number, more: Partial<Person>) => onChange((now) => now.map((item, n) => (n === i ? { ...item, ...more } : item)));
  const Second = long ? TextArea : Field;
  return (
    <div>
      {title && <h3 className="mb-3 text-sm">{title}</h3>}
      <ul className="space-y-4">
        {items.map((item, i) => (
          <li key={i}>
            <fieldset className="rounded-control border border-line p-4">
              <legend className="sr-only">{label} {i + 1}</legend>
              {gymId && "photo" in item && <OnePhoto gymId={gymId} photo={String(item.photo)} of={item.title || `${label.toLowerCase()} ${i + 1}`} onChange={(photo) => change(i, { photo })} />}
              <Words fold={!!loose && "photo" in item && !!item.photo} label={`Add words to ${label.toLowerCase()} ${i + 1}`} filled={!!(item.title || item.text)}>
                <div className={long ? "space-y-4" : "grid gap-4 sm:grid-cols-2"}>
                  <Field label={first[0]} name={`${label}-${i}-a`} optional={loose && "photo" in item && !!item.photo} maxLength={first[1]} placeholder={first[2]} value={item.title} onChange={(e) => change(i, { title: e.target.value })} />
                  <Second label={second[0]} name={`${label}-${i}-b`} optional={loose} maxLength={second[1]} placeholder={second[2]} rows={2} value={item.text} onChange={(e: { target: { value: string } }) => change(i, { text: e.target.value })} />
                </div>
              </Words>
              <button type="button" onClick={() => onChange((now) => now.filter((_, n) => n !== i))} className="mt-2 -mb-2 min-h-11 text-sm font-bold text-bad-active">
                Remove<span className="sr-only"> {label.toLowerCase()} {i + 1}</span>
              </button>
            </fieldset>
          </li>
        ))}
      </ul>
      {items.length < max && (
        <div className={`flex flex-wrap items-center gap-3 ${items.length ? "mt-4" : ""}`}>
          <Button variant="secondary" small onClick={() => onChange((now) => [...now, { title: "", text: "", ...(gymId && { photo: "" }) } as T])}>Add {/^[aeiou]/i.test(label) ? "an" : "a"} {label.toLowerCase()}</Button>
          {loose && gymId && <ManyPhotos gymId={gymId} room={max - items.length} label="Add many photos" onAdd={(photo) => onChange((now) => [...now, { title: "", text: "", photo } as unknown as T].slice(0, max))} />}
        </div>
      )}
    </div>
  );
}
