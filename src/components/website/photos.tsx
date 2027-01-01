"use client";

import { ArrowLeft, ImagePlus, Star, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { buttonClass, Card, FormError } from "@/components/ui";
import { COLORS, LIMITS, type Content, type Template } from "@/lib/website/content";
import { uploadWebsitePhoto, websitePhotoUrl } from "@/lib/upload";

const iconButton = "flex size-11 items-center justify-center rounded-full bg-page/85 text-ink hover:bg-page";
const button = `${buttonClass("secondary", true)} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary`;
const removeButton = "min-h-11 text-sm font-bold text-bad-active";

/** The main photo is at the top of the website. The next ones are squares under "Gym photos". */
const PLACES = ["col-span-2 aspect-16/11", "aspect-square", "aspect-square"];
const placeName = (i: number) => (i ? `Photo ${i + 1}` : "Main photo");

/** The main photo is not one of the 20. */
export const photoCount = (photos: string[]) => `${Math.max(0, photos.length - 1)} of ${LIMITS.photos - 1} gym photos added`;

/** Sends one picture at a time and says how it is going. */
function useUpload(gymId: string, kind: "photo" | "logo", what: string) {
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  async function send(files: File[], added: (name: string) => void) {
    const failed: string[] = []; // one bad photo out of twenty doesn't stop the others
    for (const [i, file] of files.entries()) {
      setBusy(files.length > 1 ? `Uploading ${i + 1} of ${files.length}…` : "Uploading…");
      try {
        added(await uploadWebsitePhoto(gymId, file, kind));
      } catch (e) {
        failed.push(e instanceof Error ? e.message : `The ${what} didn't upload. Try again.`);
      }
    }
    if (failed.length) setError(files.length > 1 ? `${failed.length} of ${files.length} photos didn't upload. Try those again. ${failed[0]}` : failed[0]);
    setBusy(undefined);
  }
  return { busy, error, setError, send };
}

/** One picture above a trainer's or a member's name, cut to a square as on the website. */
export function OnePhoto({ gymId, photo, of, onChange }: { gymId: string; photo: string; of: string; onChange: (photo: string) => void }) {
  const { busy, error, setError, send } = useUpload(gymId, "photo", "photo");
  const pick = (file: File | undefined) => { setError(undefined); if (file) void send([file], onChange); };
  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-3">
        {photo
          // eslint-disable-next-line @next/next/no-img-element -- already small
          ? <img src={websitePhotoUrl(gymId, photo)} alt={`Photo of ${of}`} className="size-24 rounded-control bg-surface object-cover" />
          : <span aria-hidden="true" className="flex size-24 items-center justify-center rounded-control border border-dashed border-line-strong text-muted"><ImagePlus size={22} /></span>}
        <label className={button}>
          {busy ?? (photo ? "Change photo" : "Add a photo")}<span className="sr-only"> of {of}</span>
          <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {photo && <button type="button" className={removeButton} onClick={() => onChange("")}>Remove photo<span className="sr-only"> of {of}</span></button>}
      </div>
      <FormError>{error}</FormError>
    </div>
  );
}

/** One place to fill, as big as the photo it asks for. */
export function PhotoSlot({ gymId, photo, what, children, onChange }: { gymId: string; photo: string; what: string; children: ReactNode; onChange: (photo: string) => void }) {
  const { busy, error, setError, send } = useUpload(gymId, "photo", "photo");
  return (
    <div>
      <label className="relative flex aspect-4/3 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-control border border-dashed border-line-strong p-3 text-center text-sm text-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary hover:border-ink hover:text-ink">
        {/* eslint-disable-next-line @next/next/no-img-element -- already small */}
        {photo && <img src={websitePhotoUrl(gymId, photo)} alt={what} className="absolute inset-0 size-full object-cover" />}
        {busy ? <span className="relative rounded-full bg-page px-3 py-1 text-ink">{busy}</span> : !photo && children}
        <input type="file" aria-label={`${photo ? "Change" : "Add"} photo: ${what}`} accept="image/*" className="sr-only" disabled={!!busy} onChange={(e) => { const file = e.target.files?.[0]; setError(undefined); if (file) void send([file], onChange); e.target.value = ""; }} />
      </label>
      <div className="mt-1.5 flex min-h-11 items-center justify-between gap-2 text-sm text-ink">
        {what}
        {photo && <button type="button" className={removeButton} onClick={() => onChange("")}>Remove<span className="sr-only"> photo: {what}</span></button>}
      </div>
      <FormError>{error}</FormError>
    </div>
  );
}

/** Many pictures at once. Each becomes an item of its own, and words can be added after. */
export function ManyPhotos({ gymId, room, label, onAdd }: { gymId: string; room: number; label: string; onAdd: (photo: string) => void }) {
  const { busy, error, setError, send } = useUpload(gymId, "photo", "photo");
  function pick(files: File[]) {
    setError(files.length > room ? `Only ${room} more fit here, so the first ${room} were added.` : undefined);
    void send(files.slice(0, room), onAdd);
  }
  return (
    <>
      <label className={button}>
        {busy ?? label}
        <input type="file" accept="image/*" multiple className="sr-only" disabled={!!busy} onChange={(e) => { pick([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </label>
      {error && <div className="w-full"><FormError>{error}</FormError></div>}
    </>
  );
}

/** The gym's photos as small squares, for adding many at once. Their order can be changed in the full editor. */
export function Gallery({ gymId, photos, onChange }: { gymId: string; photos: string[]; onChange: (next: (photos: string[]) => string[]) => void }) {
  return (
    <>
      {photos.length > 0 && (
        <ul className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((name, i) => (
            <li key={name} className="relative aspect-square overflow-hidden rounded-control bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element -- already small */}
              <img src={websitePhotoUrl(gymId, name)} alt={placeName(i)} className="absolute inset-0 size-full object-cover" />
              {!i && <span className="absolute top-1.5 left-1.5 rounded-full bg-page/85 px-2 py-0.5 text-xs font-bold text-ink">Main photo</span>}
              <button type="button" aria-label={`Remove ${placeName(i).toLowerCase()}`} className={`${iconButton} absolute right-1 bottom-1`} onClick={() => onChange((now) => now.filter((n) => n !== name))}><Trash2 size={18} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {photos.length < LIMITS.photos && <ManyPhotos gymId={gymId} room={LIMITS.photos - photos.length} label="Choose photos" onAdd={(name) => onChange((now) => [...now, name].slice(0, LIMITS.photos))} />}
        <span className="text-sm text-muted">{photoCount(photos)}</span>
      </div>
      {!photos.length && <p className="mt-3 text-sm text-muted">You have no main photo yet, so the first one becomes your main photo.</p>}
    </>
  );
}

/** The mark that ties a card to its place in the small picture of the website. */
export const Mark = ({ children }: { children: number }) => (
  <span aria-hidden="true" className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-link text-xs font-bold text-page">{children}</span>
);
export const marked = (n: number, title: string): ReactNode => <span className="flex items-center gap-2.5"><Mark>{n}</Mark>{title}</span>;

const Shot = ({ src, className }: { src: string; className: string }) =>
  src
    // eslint-disable-next-line @next/next/no-img-element -- already small
    ? <img src={src} alt="" className={`${className} bg-surface object-cover`} />
    : <span className={`${className} border border-dashed border-line-strong`} />;

/** The website from top to bottom, drawn small, with the owner's own pictures in their places. */
export function PhotoMap({ gymId, gym, template, color, content }: { gymId: string; gym: string; template: Template; color: number; content: Content }) {
  const url = (name: string | undefined) => (name ? websitePhotoUrl(gymId, name) : "");
  const accent = COLORS[template][color][1];
  const line = "block h-1.5 rounded-full bg-line-strong";
  const row = (n: number, children: ReactNode) => <div className="relative rounded-lg p-1.5 pr-8 outline-1 outline-link/60">{children}<span className="absolute top-1 right-1"><Mark>{n}</Mark></span></div>;
  const people = (items: Content["coaches"]) => (
    <div className="grid grid-cols-3 gap-1">
      {[0, 1, 2].map((i) => <span key={i}><Shot src={url(items[i]?.photo)} className="block aspect-square w-full rounded-sm" /><span className={`${line} mt-1 w-2/3`} /></span>)}
    </div>
  );
  return (
    <Card title="Where your photos go">
      <div className="grid items-center gap-6 sm:grid-cols-[15rem_1fr]">
        <div aria-hidden="true" className="mx-auto w-full max-w-60 space-y-2.5 rounded-[1.25rem] border border-line-strong bg-page p-2.5 text-[0.625rem] leading-tight">
          <div className="relative overflow-hidden rounded-lg">
            {/* eslint-disable-next-line @next/next/no-img-element -- already small */}
            <img src={url(content.photos[0]) || `/build-your-website/img/${template}-hero.webp`} alt="" className="aspect-16/11 w-full object-cover" />
            <span className="absolute top-1 right-1"><Mark>{1}</Mark></span>
          </div>
          {row(2, <div className="flex h-6 items-center gap-1.5"><Shot src={url(content.logo)} className="size-5 shrink-0 rounded-sm" /><b className="truncate text-ink">{gym}</b></div>)}
          <span className="block h-4 rounded-md" style={{ backgroundColor: accent }} />
          {row(1, <div className="grid grid-cols-3 gap-1">{[1, 2, 3].map((i) => <Shot key={i} src={url(content.photos[i])} className="block aspect-square w-full rounded-sm" />)}</div>)}
          {row(3, people(content.coaches))}
          {row(4, people(content.results))}
          {row(5, people(content.awards))}
          {row(6, <div className="flex h-9 items-center gap-1.5"><Shot src={url(content.owner.photo)} className="size-8 shrink-0 rounded-sm" /><span className="flex-1 space-y-1.5"><span className={`${line} w-3/4`} /><span className={`${line} w-1/2`} /></span></div>)}
        </div>
        <ol className="space-y-3 text-sm">
          {[["Gym photos", "The main photo is the first thing people see. The others are under “Gym photos”."], ["Logo", "Beside your gym's name."], ["Trainers", "One photo above each trainer's name."], ["Member results", "Before and after photos."], ["Achievements", "Trophies, certificates and competitions."], ["Owner", "In “About us”, beside your name and message."]].map(([name, where], i) => (
            <li key={name} className="flex gap-3"><Mark>{i + 1}</Mark><span><b className="block text-ink">{name}</b><span className="text-muted">{where}</span></span></li>
          ))}
          <li className="border-t border-line pt-3 text-muted">Until you add a main photo, the picture of your template is at the top.</li>
        </ol>
      </div>
    </Card>
  );
}

export function LogoPicker({ gymId, gym, logo, onChange }: { gymId: string; gym: string; logo: string; onChange: (logo: string) => void }) {
  const { busy, error, setError, send } = useUpload(gymId, "logo", "logo");
  return (
    <div>
      <p className="mb-3 text-sm text-muted">The top of your website will look like this.</p>
      <div className="mb-4 flex min-h-16 max-w-md items-center gap-3 rounded-control border border-line bg-page px-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- already small */}
        {logo && <img src={websitePhotoUrl(gymId, logo)} alt="Your logo" className="size-10 shrink-0 rounded-lg bg-white object-contain" />}
        <b className="min-w-0 truncate text-ink">{gym}</b>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className={button}>
          {busy ?? (logo ? "Change logo" : "Add your logo")}
          <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={(e) => { const file = e.target.files?.[0]; setError(undefined); if (file) void send([file], onChange); e.target.value = ""; }} />
        </label>
        {logo && <button type="button" className={removeButton} onClick={() => onChange("")}>Remove logo</button>}
      </div>
      <FormError>{error}</FormError>
    </div>
  );
}

export function PhotoPicker({ gymId, photos, onChange }: { gymId: string; photos: string[]; onChange: (next: (photos: string[]) => string[]) => void }) {
  const { busy, error, setError, send } = useUpload(gymId, "photo", "photo");
  const places = PLACES;
  const room = LIMITS.photos - photos.length;

  function add(files: File[]) {
    setError(files.length > room ? `A website has a main photo and ${LIMITS.photos - 1} more at most, so only the first ${room} were added.` : undefined);
    void send(files.slice(0, room), (name) => onChange((now) => [...now, name].slice(0, LIMITS.photos)));
  }

  const photo = (name: string, i: number, shape: string) => (
    <li key={name} className={`relative overflow-hidden rounded-control bg-surface ${shape}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already small */}
      <img src={websitePhotoUrl(gymId, name)} alt={`Photo ${i + 1}`} className="absolute inset-0 size-full object-cover" />
      {i < places.length && <span className="absolute top-2 left-2 rounded-full bg-page/85 px-2.5 py-1 text-xs font-bold text-ink">{placeName(i)}</span>}
      <div className="absolute inset-x-1 bottom-1 flex justify-end gap-0.5">
        {i > 0 && <button type="button" aria-label={`Make photo ${i + 1} the main photo`} title="Make it the main photo" className={`${iconButton} mr-auto`} onClick={() => onChange((now) => [name, ...now.filter((n) => n !== name)])}><Star size={18} aria-hidden="true" /></button>}
        {i > 1 && <button type="button" aria-label={`Move photo ${i + 1} earlier`} title="Move it earlier" className={iconButton} onClick={() => onChange((now) => { const at = now.indexOf(name); return at < 1 ? now : now.with(at - 1, name).with(at, now[at - 1]); })}><ArrowLeft size={18} aria-hidden="true" /></button>}
        <button type="button" aria-label={`Remove photo ${i + 1}`} title="Remove it" className={iconButton} onClick={() => onChange((now) => now.filter((n) => n !== name))}><Trash2 size={18} aria-hidden="true" /></button>
      </div>
    </li>
  );
  const left = places.length - photos.length;

  return (
    <div>
      <p className="mb-4 max-w-2xl text-sm text-muted">The main photo is at the top of your website, so use your best one. Keep people and machines in the middle of the photo.</p>
      <ul className="grid max-w-md grid-cols-2 gap-2">
        {places.map((shape, i) => photos[i] ? photo(photos[i], i, shape) : (
          <li key={i} className={`relative ${shape}`}>
            <label htmlFor="add-photos" className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-control border border-dashed border-line-strong text-sm text-muted hover:border-ink hover:text-ink">
              <ImagePlus size={22} aria-hidden="true" />{placeName(i)}
            </label>
          </li>
        ))}
      </ul>
      {photos.length > 0 && left > 0 && <p className="mt-3 text-sm text-ink">Add {left} more to fill these places.</p>}
      {photos.length > places.length && (
        <>
          <h3 className="mt-5 mb-2 text-sm">More photos, below the first {places.length}</h3>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{photos.slice(places.length).map((name, i) => photo(name, i + places.length, "aspect-square"))}</ul>
        </>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {room > 0 && (
          <label className={button}>
            {busy ?? "Add photos"}
            <input id="add-photos" type="file" accept="image/*" multiple className="sr-only" disabled={!!busy} onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
          </label>
        )}
        <span className="text-sm text-muted">{photoCount(photos)}</span>
      </div>
      <div className="mt-3"><FormError>{error}</FormError></div>
    </div>
  );
}
