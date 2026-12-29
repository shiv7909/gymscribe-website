import { ask, awards, buttons, classes, face, facilities, facts, fees, firstDay, hasAbout, hasFacilities, owner, questions, results, rules, store, video, WORDS } from "./details";
import { form, find, h, page, paragraphs, photos, top, type Site } from "./html";

export function bloom(s: Site) {
  const more = hasAbout(s) || hasFacilities(s) || !!(awards(s) || store(s) || rules(s) || video(s) || firstDay(s) || questions(s)) || s.week.some(Boolean) || s.offers.length + s.plans.length + s.photos.length + s.results.length + s.reviews.length + s.coaches.length > 0;
  return page(s, h`
  <div class="sky" aria-hidden="true"></div>
  <canvas id="scene" aria-hidden="true"></canvas>
${top(s, [["offers", "Training", s.offers.length], ["gym", "Facilities", hasFacilities(s)], ["plans", "Prices", s.plans.length], ["studio", "Photos", s.photos.length]], ask(s).top)}

  <main id="main">
    <section class="hero" data-stop="0">
      <h1>${s.headline || "Feel fit and strong"}</h1>
      <p>${s.intro}</p>${buttons(s, "plans")}
    </section>

    <section class="breath" data-stop="1">
      <div>
        <h2>Relax for half a minute</h2>
        <p id="guide" aria-live="polite">Breathe slowly with the flower.</p>
        <button type="button" class="btn big" id="breathe">Start</button>
      </div>
    </section>
${more && h`
    <div class="cover">
      ${hasAbout(s) && h`<section class="about">
        <h2>${s.about_title || "About us"}</h2>
        <div>${paragraphs(s.about)}${owner(s)}${facts(s)}</div>
      </section>`}
      ${s.offers.length > 0 && h`<section class="offers" id="offers">
        <h2>${WORDS.offers}</h2>
        <div id="stages" role="group" aria-label="Choose one">${s.offers.map((o, i) => h`<button type="button" aria-pressed="${i ? "false" : "true"}">${o.title}</button>`)}</div>
        <div class="fits">${s.offers.map((o, i) => h`
          <div data-stage${i > 0 && " hidden"}><h3>${o.title}</h3><p>${o.text}</p></div>`)}
        </div>
      </section>`}${facilities(s)}${classes(s)}${firstDay(s)}
      ${s.plans.length > 0 && h`<section class="plans" id="plans">
        <h2>${WORDS.plans}</h2>
        <ul>${s.plans.map((p) => h`
          <li data-in><h3>${p.name}</h3><p>${p.note || p.perMonth}</p><b>${p.price}</b></li>`)}
        </ul>${fees(s)}
        <a class="btn big" href="#visit">${ask(s).main}</a>
      </section>`}${video(s)}
      ${s.photos.length > 0 && h`<section class="studio" id="studio">
        <h2>${WORDS.photos}</h2>${photos(s, "arches", 3)}
      </section>`}${results(s)}${awards(s)}
      ${s.reviews.length > 0 && h`<section class="said" aria-labelledby="said">
        <h2 id="said">${WORDS.reviews}</h2>${s.reviews.map((r) => h`
        <figure data-in><blockquote>${r.text}</blockquote><figcaption>${r.title}</figcaption></figure>`)}
      </section>`}
      ${s.coaches.length > 0 && h`<section class="team">
        <h2>${WORDS.coaches}</h2>
        <ul>${s.coaches.map((c) => h`<li>${face(c)}<h3>${c.title}</h3><p>${c.text}</p></li>`)}</ul>
      </section>`}${store(s)}${rules(s)}${questions(s)}
    </div>`}

    <section class="visit" id="visit" data-stop="2">
      <div class="letter" data-in>
        <h2>${ask(s).form}</h2>${form(s, "I want", s.offers.map((o) => o.title.toLowerCase()))}${find(s)}
      </div>
    </section>
  </main>`);
}
