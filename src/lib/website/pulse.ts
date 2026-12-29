import { ask, awards, buttons, classes, face, facilities, facts, fees, firstDay, hasAbout, hasFacilities, owner, questions, results, rules, store, video, WORDS } from "./details";
import { form, find, h, name, page, paragraphs, photos, top, type Site } from "./html";

const initials = (person: string) => person.split(/\s+/).map((part) => part[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

export function pulse(s: Site) {
  const more = hasAbout(s) || hasFacilities(s) || !!(awards(s) || store(s) || rules(s) || video(s) || firstDay(s) || questions(s)) || s.week.some(Boolean) || s.plans.length + s.photos.length + s.results.length + s.reviews.length + s.coaches.length > 0;
  return page(s, h`
  <canvas id="scene" aria-hidden="true"></canvas>
${top(s, [["goal", "Training", s.offers.length], ["gym", "Facilities", hasFacilities(s)], ["classes", "Classes", s.week.some(Boolean)], ["plans", "Prices", s.plans.length]], ask(s).top)}

  <main id="main">
    <section class="hero" data-stop="0">
      <div>
        <p class="where">${name(s)}${s.city && `, ${s.city}`}</p>
        <h1>${s.headline || "Get fit with us"}</h1>
        <p class="lead">${s.intro}</p>${buttons(s, "plans")}
      </div>
    </section>
${s.offers.length > 0 && h`
    <section class="goal" id="goal" data-stop="1">
      <div>
        <h2>${WORDS.offers}</h2>
        <div id="goals" role="group" aria-label="Choose one">${s.offers.map((o, i) => h`<button type="button" aria-pressed="${i ? "false" : "true"}">${o.title}</button>`)}</div>${s.offers.map((o, i) => h`
        <div data-goal${i > 0 && " hidden"}><p>${o.text}</p></div>`)}
      </div>
    </section>`}
${more && h`
    <div class="cover">
      ${hasAbout(s) && h`<section class="about">
        <h2>${s.about_title || "About us"}</h2>
        <div>${paragraphs(s.about)}${owner(s)}${facts(s)}</div>
      </section>`}
      ${facilities(s)}${classes(s)}${firstDay(s)}
      ${s.plans.length > 0 && h`<section id="plans" class="plans">
        <h2>${WORDS.plans}</h2>
        <div class="cards">${s.plans.map((p) => h`
          <article data-in class="${p.best && "best"}"><h3>${p.name}</h3><p class="price">${p.price}</p>${p.perMonth && h`<p>${p.perMonth}${p.best && ". Our lowest price."}</p>`}${p.note && h`<p>${p.note}</p>`}<button type="button" class="btn${!p.best && " soft"}" data-plan="${p.name}">Choose ${p.name}</button></article>`)}
        </div>${fees(s)}
      </section>`}${video(s)}
      ${s.photos.length > 0 && h`<section class="inside">
        <h2>${WORDS.photos}</h2>${photos(s, "shots", 3)}
      </section>`}${results(s)}${awards(s)}
      ${s.reviews.length > 0 && h`<section class="said" aria-labelledby="said">
        <h2 id="said">${WORDS.reviews}</h2>
        <div class="chat">${s.reviews.map((r) => h`
          <figure data-in><blockquote>${r.text}</blockquote><figcaption>${r.title}</figcaption></figure>`)}
        </div>
      </section>`}
      ${s.coaches.length > 0 && h`<section class="team">
        <h2>${WORDS.coaches}</h2>
        <ul>${s.coaches.map((c) => h`<li data-in>${face(c) || h`<span aria-hidden="true">${initials(c.title)}</span>`}<h3>${c.title}</h3><p>${c.text}</p></li>`)}</ul>
      </section>`}${store(s)}${rules(s)}${questions(s)}
    </div>`}

    <section class="visit" id="visit" data-stop="2">
      <div class="ticket" data-in>
        <h2>${ask(s).form}</h2>
        <p id="picked"></p>${form(s, "I want", s.offers.map((o) => o.title.toLowerCase()))}${find(s)}
      </div>
    </section>
  </main>`);
}
