import { COLORS, DAYS, WHO, type Content, type Template } from "./content";

/** HTML that is already safe. Everything else put into h`…` is escaped. */
export class Html {
  constructor(readonly text: string) {}
  toString() {
    return this.text;
  }
}
type Part = Html | string | number | false | null | undefined | Part[];

const escapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const put = (part: Part): string => {
  if (Array.isArray(part)) return part.map(put).join("");
  if (part instanceof Html) return part.text;
  if (part === false || part === null || part === undefined) return "";
  return String(part).replace(/[&<>"']/g, (c) => escapes[c]);
};
export const h = (text: TemplateStringsArray, ...parts: Part[]) =>
  new Html(text.reduce((all, piece, i) => all + piece + (i < parts.length ? put(parts[i]) : ""), ""));

export type SitePlan = { name: string; price: string; note: string; perMonth: string; best: boolean; months: number };
export type Photo = { src: string; alt: string };
export type Site = Omit<Content, "photos" | "logo"> & {
  template: Template;
  color: number;
  gym: string;
  /** "sample" has the strip for trying a name; "preview" is an owner looking before paying; "live" is the real one. */
  mode: "sample" | "preview" | "live";
  url?: string;
  /** What the website costs, while this owner hasn't bought it yet. */
  price?: string;
  plans: SitePlan[];
  photos: Photo[];
  logo: string;
};

/** The gym's name, which the sample can change while someone types. */
export const name = (s: Site) => h`<span data-gym>${s.gym}</span>`;
export const paragraphs = (text: string) => text.split(/\n+/).filter(Boolean).map((line) => h`<p>${line}</p>`);
const lines = (text: string) => text.split("\n").map((line, i) => (i ? h`<br>${line}` : h`${line}`));

/** What to look for on Google Maps. A sample gym isn't there, so only its street is looked for. */
const place = (s: Site) => encodeURIComponent([s.mode !== "sample" && s.gym, s.address, s.city].filter(Boolean).join(", "));
export const directions = (s: Site) => s.map || (s.address ? `https://www.google.com/maps/search/?api=1&query=${place(s)}` : "");

/** The font of the headings, fetched early, and the colour of the phone's own bar (empty: the gym's colour). */
const LOOK: Record<Template, [font: string, bar: string]> = {
  iron: ["archivo.woff2", "#17191c"], titan: ["engraved.woff", "#d5d9d6"],
  steel: ["league-gothic.woff2", "#11151b"], plate: ["archivo.woff2", "#1b1a19"], bell: ["kanit.woff2", "#131415"],
  pulse: ["/assets/fonts/lexend.woff2", "#e9eef6"], rope: ["/assets/fonts/lexend.woff2", "#bfe6d3"], bloom: ["fraunces.woff2", "#3b1545"],
};
/** Dark rooms like Iron's, made from parts.css and night.css. */
const NIGHT: Template[] = ["steel", "plate", "bell"];
/** Three templates have all their css in one file. The others share parts.css. */
const WHOLE: Template[] = ["iron", "pulse", "bloom"];

export function page(s: Site, body: Html): string {
  const live = s.mode === "live";
  const title = live ? [s.gym, s.city].filter(Boolean).join(", ") : s.mode === "sample" ? `${s.gym}: sample gym website` : `${s.gym}: how your website will look`;
  const about = live ? s.intro : s.mode === "sample" ? "A sample gym website by GymScribe." : "";
  // Read by the page's own script. Colours are listed once, in content.ts.
  const data = JSON.stringify({ mode: s.mode, template: s.template, name: s.gym, color: s.color, colors: COLORS[s.template], trial: s.trial, phone: s.phone });
  const facts = JSON.stringify({
    "@context": "https://schema.org", "@type": "ExerciseGym", name: s.gym, url: s.url, telephone: s.phone && `+91${s.phone}`,
    address: s.address && { "@type": "PostalAddress", streetAddress: s.address, addressLocality: s.city || undefined, addressCountry: "IN" },
    image: s.photos[0]?.src,
  }).replace(/</g, "\\u003c");
  const [, main, on] = COLORS[s.template][s.color];
  const [font, bar] = LOOK[s.template];
  return h`<!DOCTYPE html>
<html lang="en-IN" data-site="${data}" style="--accent: ${main}; --on-accent: ${on}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${about}">
  ${live ? h`<link rel="canonical" href="${s.url}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${about}">
  <meta property="og:url" content="${s.url}">
  ${s.photos[0] && h`<meta property="og:image" content="${s.photos[0].src}">`}
  <script type="application/ld+json">${new Html(facts)}</script>` : h`<meta name="robots" content="noindex">`}
  <meta name="theme-color" content="${bar || main}">
  ${s.logo ? h`<link rel="icon" href="${s.logo}">` : h`<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">`}
  <link rel="preload" href="${font.startsWith("/") ? font : `/build-your-website/fonts/${font}`}" as="font" type="font/${font.split(".").pop()}" crossorigin>
  <link rel="stylesheet" href="/build-your-website/base.css">${!WHOLE.includes(s.template) && h`
  <link rel="stylesheet" href="/build-your-website/parts.css">`}
  <link rel="stylesheet" href="/build-your-website/details.css">${NIGHT.includes(s.template) && h`
  <link rel="stylesheet" href="/build-your-website/night.css">`}
  <link rel="stylesheet" href="/build-your-website/${s.template}/${s.template}.css">
  <script src="/build-your-website/js/${s.template}.js" type="module"></script>
</head>
<body class="${s.mode}${live && s.phone && " reachable"}">
  <a class="skip" href="#main">Skip to the content</a>
${body}
  <footer>${name(s)}<p>${live ? h`Website by <a href="https://gymscribe.in/build-your-website">GymScribe</a>` : s.mode === "sample" ? "Sample website by GymScribe. The gym, people and prices are examples." : "This is how your website will look. Only you can see this page."}</p></footer>${live && s.phone && h`
  <nav class="reach" aria-label="Contact"><a href="tel:+91${s.phone}">Call</a><a href="https://wa.me/91${s.phone}?text=${encodeURIComponent(`Hi! I saw the ${s.gym} website.`)}" target="_blank" rel="noopener">WhatsApp</a></nav>`}${s.price && h`
  <nav class="try mine" aria-label="Your website"><a href="/website#details">← Change it</a><a class="buy" href="/website#pay">Get it live, ${s.price}</a></nav>`}
</body>
</html>
`.text;
}

/** Links only to the parts this gym has filled in. */
export const top = (s: Site, links: [id: string, label: string, shown: unknown][], button: string) => h`
  <header class="top">
    <a class="name" href="#main">${s.logo && h`<img src="${s.logo}" alt="" width="40" height="40">`}${name(s)}</a>
    <nav aria-label="Main">${links.filter(([, , shown]) => shown).map(([id, label]) => h`<a href="#${id}">${label}</a>`)}<a href="#visit">Visit</a></nav>
    <a class="btn" href="#visit">${button}</a>
  </header>`;

/** Writes a WhatsApp message to the gym. `goal` names the list of things to choose from. */
export const form = (s: Site, goal: string, choices: string[]) => h`
        <form id="trial">
          <input type="hidden" name="plan">
          <label>Your name<input name="name" autocomplete="given-name" maxlength="40"></label>
          ${choices.length > 0 && h`<label>${goal}<select name="goal">${choices.map((c) => h`<option>${c}</option>`)}</select></label>`}
          <label>When will you come?<select name="when"><option>tomorrow morning</option><option>tomorrow evening</option><option>this weekend</option></select></label>
          <output></output>
          <button class="btn big">Send on WhatsApp</button>
          <p role="status"></p>
        </form>`;

const timings = (s: Site) => {
  const rows = [["Monday to Saturday", s.hours], ["Sunday", s.sunday], ["Ladies only", s.ladies], ["Who can join", s.who && WHO[s.who]], ["You can pay by", s.pay.join(", ")]].filter(([, text]) => text);
  return rows.length > 0 && h`<ul class="times">${rows.map(([label, text]) => h`<li><span>${label}</span><b>${lines(text)}</b></li>`)}</ul>`;
};

export const find = (s: Site) => {
  const way = directions(s);
  return h`
        <div class="find">
          ${s.address && h`<address>${lines(s.address)}${s.city && !s.address.toLowerCase().includes(s.city.toLowerCase()) && h`<br>${s.city}`}</address>`}${s.landmark && h`
          <p class="landmark">${lines(s.landmark)}</p>`}
          ${timings(s)}${s.show_map && s.address && h`
          <iframe class="map" src="https://www.google.com/maps?q=${place(s)}&output=embed" title="Map" loading="lazy" referrerpolicy="no-referrer"></iframe>`}
          <p>${way && h`<a href="${way}" target="_blank" rel="noopener">Get directions</a> `}${s.phone && h`<a href="${s.mode === "sample" ? "#visit" : `tel:+91${s.phone}`}">${s.phone.slice(0, 5)} ${s.phone.slice(5)}</a> `}${s.instagram && h`<a href="https://www.instagram.com/${s.instagram}/" target="_blank" rel="noopener">Instagram</a> `}${s.youtube && h`<a href="${s.youtube}" target="_blank" rel="noopener">YouTube</a>`}</p>
        </div>`;
};

/** The designed arrangement needs `size` photos. With fewer, or for the ones after it, a plain even grid. */
export function photos(s: Site, layout: string, size: number) {
  const img = (p: Photo) => h`
          <img data-in src="${p.src}" width="1200" height="900" loading="lazy" alt="${p.alt}">`;
  const first = s.photos.length >= size ? s.photos.slice(0, size) : [];
  const rest = s.photos.slice(first.length);
  return h`${first.length > 0 && h`
        <div class="${layout}">${first.map(img)}
        </div>`}${rest.length > 0 && h`
        <div class="more n${Math.min(rest.length, 4)}">${rest.map(img)}
        </div>`}`;
}

/** "6 am HIIT, 7 pm Zumba" as a list of times and classes. */
export const week = (s: Site) =>
  s.week.map((day, i) => day && h`
          <li data-day="${i}"><h3>${DAYS[i]}</h3>${day.split(/[,;\n]+/).map((c) => c.trim()).filter(Boolean).map((c) => {
            const time = /^(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm))\s+(.+)$/i.exec(c);
            return time ? h`<p><b>${time[1]}</b>${time[2]}</p>` : h`<p>${c}</p>`;
          })}</li>`);
