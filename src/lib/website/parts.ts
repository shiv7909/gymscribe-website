import { ask, face, facts, fees, hasAbout, owner, WORDS } from "./details";
import { form, find, h, paragraphs, photos, type Html, type Site } from "./html";

/** Pieces Titan and Rope are put together from. Each gives its own order and look (css). */

type Part = Html | string | false | null | undefined;

/** How long the name is, so the big heading can shrink to fit. The 3D kit keeps it right while a visitor types. */
export const nameSize = (name: string) => `--word:${Math.max(...name.split(/\s+/).map((w) => w.length))};--all:${name.length}`;

/** `stop` is the place the 3D goes to while this part is read. Left out, the 3D doesn't change for it. */
export const about = (s: Site, stop?: number): Part => hasAbout(s) && h`
    <section class="about" id="about"${stop !== undefined && h` data-stop="${stop}"`}>
      <div class="panel" data-in>
        <h2>${s.about_title || "About us"}</h2>
        <div class="text">${paragraphs(s.about)}</div>${owner(s)}${facts(s)}
      </div>
    </section>`;

/** All offers, one after another. */
export const offerList = (s: Site, title: string): Part => s.offers.length > 0 && h`
    <section class="offers" id="offers">
      <h2>${title}</h2>
      <ul>${s.offers.map((o) => h`
        <li data-in><h3>${o.title}</h3><p>${o.text}</p></li>`)}
      </ul>
    </section>`;

/** Offers where choosing one also moves the 3D. */
export const offerPicker = (s: Site, title: string, stop: number): Part => s.offers.length > 0 && h`
    <section class="offers pick" id="offers" data-stop="${stop}">
      <div class="panel">
        <h2>${title}</h2>
        <div id="offer" role="group" aria-label="Choose one">${s.offers.map((o, i) => h`<button type="button" aria-pressed="${i ? "false" : "true"}">${o.title}</button>`)}</div>${s.offers.map((o, i) => h`
        <div data-offer${i > 0 && " hidden"}><p>${o.text}</p></div>`)}
      </div>
    </section>`;

/** Plans as a list where one is chosen. The 3D shows the choice. */
export function planPicker(s: Site, stop: number): Part {
  if (!s.plans.length) return null;
  const chosen = s.plans.length > 1 ? 1 : 0;
  const longest = Math.max(1, ...s.plans.map((p) => p.months));
  return h`
    <section class="plans" id="plans" data-stop="${stop}">
      <div class="panel">
        <h2>${WORDS.plans}</h2>
        <div id="plan" role="group" aria-label="Choose a plan">${s.plans.map((p, i) => h`
          <button type="button" aria-pressed="${i === chosen ? "true" : "false"}" data-plan="${p.name}" data-months="${p.months}" data-price="${p.price}" style="--part: ${(Math.max(1, p.months) / longest).toFixed(3)}"><b>${p.name}</b><span>${p.price}</span>${(p.perMonth || p.note) && h`<small>${[p.perMonth, p.note].filter(Boolean).join(". ")}</small>`}</button>`)}
        </div>${fees(s)}
        <a class="btn big" href="#visit">Join for <span id="chosen">${s.plans[chosen].name}</span></a>
      </div>
    </section>`;
}

export const gallery = (s: Site): Part => s.photos.length > 0 && h`
    <section class="inside" id="photos">
      <h2>${WORDS.photos}</h2>${photos(s, "shots", 3)}
    </section>`;

export const said = (s: Site): Part => s.reviews.length > 0 && h`
    <section class="said" aria-labelledby="said">
      <h2 id="said">${WORDS.reviews}</h2>
      <div class="quotes">${s.reviews.map((r) => h`
        <figure data-in><blockquote>${r.text}</blockquote><figcaption>${r.title}</figcaption></figure>`)}
      </div>
    </section>`;

export const team = (s: Site): Part => s.coaches.length > 0 && h`
    <section class="team">
      <h2>${WORDS.coaches}</h2>
      <ul>${s.coaches.map((c) => h`
        <li data-in>${face(c)}<h3>${c.title}</h3><p>${c.text}</p></li>`)}
      </ul>
    </section>`;

/** Parts that hide the 3D while they are on the screen, so a phone can rest. Nothing at all when every part is empty. */
export const cover = (...parts: Part[]): Part => parts.some(Boolean) && h`
    <div class="cover">${parts}
    </div>`;

export const visit = (s: Site) => h`
    <section class="visit" id="visit" data-stop="3">
      <div class="panel">
        <h2>${ask(s).form}</h2>${form(s, "I want", s.offers.map((o) => o.title.toLowerCase()))}${find(s)}
      </div>
    </section>`;
