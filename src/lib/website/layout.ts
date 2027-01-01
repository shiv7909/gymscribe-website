import { ask, askTrainer, awards, buttons, face, facilities, facts, fees, goodToKnow, hasAbout, hasFacilities, owner, results, store, video, WORDS } from "./details";
import { direct, form, find, h, page, paragraphs, top, type Site } from "./html";

/** How long the name is, so the big heading can shrink to fit. page.js keeps it right while a visitor types a name into a sample. */
const nameSize = (name: string) => `--word:${Math.max(...name.split(/\s+/).map((w) => w.length))}`;

/** The template's own picture is always at the top, and moves once its script is there. The gym's photos are under "Gym photos". */
const picture = (s: Site) => h`
      <div class="pic"><img src="/build-your-website/img/${s.template}-hero.webp" width="1600" height="1000" fetchpriority="high" alt="">${s.mode !== "embed" && h`<canvas id="scene" aria-hidden="true"></canvas>`}</div>`;

/** Every plan is a link to the message form, which then names the plan. */
const plans = (s: Site) => s.plans.length > 0 && h`
    <section class="plans" id="plans">
      <h2>${WORDS.plans}</h2>
      <ul class="prices">${s.plans.map((p) => {
        const small = [p.perMonth, p.note].filter(Boolean);
        return h`
        <li><a href="#visit" data-plan="${p.name}"${p.best && h` class="best"`}><span><b>${p.name}</b>${small.map((one) => h`<small>${one}</small>`)}</span><strong>${p.price}</strong>${p.best && h`<em>Our lowest price a month</em>`}</a></li>`;
      })}
      </ul>${fees(s)}
    </section>`;

/** With 20 photos the rest wait behind a button, so that a phone neither loads them nor scrolls past them. */
const FIRST_PHOTOS = 8;
const photos = (s: Site) => {
  const grid = (some: Site["photos"]) => h`<div class="shots n${some.length} m${some.length % 4}">${some.map((p) => h`<img src="${p.src}" width="1200" height="900" loading="lazy" alt="${p.alt}">`)}</div>`;
  const all = s.photos, first = all.length > FIRST_PHOTOS + 1 ? FIRST_PHOTOS : all.length;
  return all.length > 0 && h`
    <section class="inside" id="photos">
      <h2>${WORDS.photos}</h2>
      ${grid(all.slice(0, first))}${first < all.length && h`
      <details class="rest"><summary>See ${all.length - first} more photos</summary>${grid(all.slice(first))}</details>`}
    </section>`;
};

/**
 * The page of every template, in the order people ask: which gym, is it open, how much, what does it look like, what does it have.
 * Templates differ in their colours, letters and 3D picture (public/build-your-website/<template>/<template>.css), never in the order.
 */
export const gymPage = (s: Site) => page(s, h`
${top(s, [["plans", "Prices", s.plans.length], ["photos", "Photos", s.photos.length], ["gym", "Facilities", hasFacilities(s)]], ask(s).top)}

  <main id="main">
    <section class="hero">${picture(s)}
      <div class="hello">
        ${s.logo && h`<img class="logo" src="${s.logo}" alt="" width="56" height="56">`}
        <h1 data-gym style="${nameSize(s.gym)}">${s.gym}</h1>${s.city && h`
        <p class="where">${s.city}</p>`}${buttons(s)}${s.headline && h`
        <p class="line">${s.headline}</p>`}
        <p class="lead">${s.intro}</p>
      </div>${facts(s)}
    </section>
${plans(s)}${photos(s)}${video(s)}${facilities(s)}${s.offers.length > 0 && h`
    <section class="offers" id="offers">
      <h2>${WORDS.offers}</h2>
      <ul class="rows">${s.offers.map((o) => h`<li><h3>${o.title}</h3><p>${o.text}</p></li>`)}</ul>
    </section>`}${s.coaches.length > 0 && h`
    <section class="team">
      <h2>${WORDS.coaches}</h2>
      <ul class="cards people${!s.coaches.some((c) => c.photo) && " plain"}">${s.coaches.map((c) => h`<li>${face(c)}<h3>${c.title}</h3><p>${c.text}</p>${askTrainer(s, c)}</li>`)}</ul>
    </section>`}${results(s)}${s.reviews.length > 0 && h`
    <section class="said">
      <h2>${WORDS.reviews}</h2>
      <div class="cards">${s.reviews.map((r) => h`<figure><blockquote>${r.text}</blockquote><figcaption>${r.title}</figcaption></figure>`)}</div>
    </section>`}${awards(s)}${hasAbout(s) && h`
    <section class="about" id="about">
      <h2>${s.about_title || "About us"}</h2>
      <div><div class="text">${paragraphs(s.about)}</div>${owner(s)}</div>
    </section>`}${store(s)}${goodToKnow(s)}
    <section class="visit" id="visit">
      <div>
        <h2>${ask(s).form}</h2>
        <p id="picked" role="status"></p>${form(s)}${direct(s)}
      </div>${find(s)}
    </section>
  </main>`);
