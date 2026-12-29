import { ask, awards, buttons, classes, face, facilities, facts, fees, firstDay, hasAbout, hasFacilities, owner, questions, results, rules, store, video, WORDS } from "./details";
import { form, find, h, page, paragraphs, photos, top, type Site } from "./html";

export function iron(s: Site) {
  const chosen = Math.max(0, s.plans.length > 1 ? 1 : 0);
  return page(s, h`
  <canvas id="scene" aria-hidden="true"></canvas>
${top(s, [["train", "Training", s.offers.length], ["gym", "Facilities", hasFacilities(s)], ["join", "Prices", s.plans.length], ["photos", "Photos", s.photos.length]], ask(s).top)}

  <main id="main">
    <section class="hero" data-stop="0">
      <h1 data-gym>${s.gym}</h1>
      <div class="under">
        <p>${s.intro}</p>
        ${buttons(s, "join", "line")}
      </div>
    </section>
${hasAbout(s) && h`
    <section class="who" data-stop="1">
      <div class="slab" data-in>
        <h2>${s.about_title || "About us"}</h2>
        ${paragraphs(s.about)}
        ${owner(s)}${facts(s)}
      </div>
    </section>`}
${s.offers.length > 0 && h`
    <section class="train cover" id="train">
      <h2>${WORDS.offers}</h2>
      <ul class="rows">${s.offers.map((o) => h`
        <li data-in><h3>${o.title}</h3><p>${o.text}</p></li>`)}
      </ul>
    </section>`}
${(hasFacilities(s) || s.week.some(Boolean) || s.first_day) && h`
    <div class="cover rest">${facilities(s)}${classes(s)}${firstDay(s)}
    </div>`}
${s.plans.length > 0 && h`
    <section class="join" id="join" data-stop="2">
      <div class="picker">
        <h2>${WORDS.plans}</h2>
        <div id="plans" role="group" aria-label="Choose a plan">${s.plans.map((p, i) => h`
          <button type="button" aria-pressed="${i === chosen ? "true" : "false"}" data-plan="${p.name}"><b>${p.name}</b><span>${p.price}</span><small>${p.note.length <= 28 && p.note ? p.note : p.perMonth}</small></button>`)}
        </div>${fees(s)}
        <a class="btn big" href="#visit">Join for <span id="chosen">${s.plans[chosen].name}</span></a>
      </div>
    </section>`}
${(s.photos.length > 0 || s.results.length > 0 || s.reviews.length > 0 || s.coaches.length > 0 || awards(s) || store(s) || rules(s) || video(s) || questions(s)) && h`
    <div class="cover rest">${video(s)}
      ${s.photos.length > 0 && h`<section id="photos">
        <h2>${WORDS.photos}</h2>${photos(s, "wall", 4)}
      </section>`}${results(s)}${awards(s)}
      ${s.reviews.length > 0 && h`<section class="said" aria-labelledby="said">
        <h2 id="said">${WORDS.reviews}</h2>
        <div class="quotes" tabindex="0" role="region" aria-label="Reviews, scroll sideways">${s.reviews.map((r) => h`
          <figure><blockquote>${r.text}</blockquote><figcaption>${r.title}</figcaption></figure>`)}
        </div>
      </section>`}
      ${s.coaches.length > 0 && h`<section class="team">
        <h2>${WORDS.coaches}</h2>
        <ul>${s.coaches.map((c) => h`
          <li data-in>${face(c)}<h3>${c.title}</h3><p>${c.text}</p></li>`)}
        </ul>
      </section>`}${store(s)}${rules(s)}${questions(s)}
    </div>`}

    <section class="visit" id="visit" data-stop="3">
      <div class="slab wide" data-in>
        <h2>${ask(s).form}</h2>${form(s, "I want", s.offers.map((o) => o.title.toLowerCase()))}${find(s)}
      </div>
    </section>
  </main>`);
}
