import { h, paragraphs, week, type Html, type Site } from "./html";

/** What every template shows the same way: the headings, and the details that differ from gym to gym. Styled in details.css. */

/** Plain words that everyone who reads a little English knows. */
export const WORDS = {
  offers: "What we offer", facilities: "Facilities", plans: "Plans and prices", photos: "Gym photos", results: "Member results",
  awards: "Our achievements", store: "Supplements", includes: "All plans include", rules: "Gym rules",
  reviews: "What our members say", coaches: "Our trainers", classes: "Classes this week",
};
/** The small button at the top, the big one, and the heading above the form. */
export const ask = (s: Site) => (s.trial ? { top: "Free trial", main: "Book a free trial", form: "Book a free trial" } : { top: "Contact", main: "Message us", form: "Visit our gym" });

/** The offer for now, and the two big buttons. */
export const buttons = (s: Site, plans: string, quiet = "soft") => h`
        <div class="go">${s.deal && h`<p class="deal"><b>${s.deal}</b>${s.deal_until && h` <span>Till ${s.deal_until}</span>`}</p>`}
        <div class="row"><a class="btn big" href="#visit">${ask(s).main}</a>${s.plans.length > 0 && h`<a class="btn big ${quiet}" href="#${plans}">See prices</a>`}</div></div>`;

export const facts = (s: Site) => s.facts.length > 0 && h`
        <dl>${s.facts.map((f) => h`<div><dt>${f.title}</dt><dd${/^\d[\d,]*$/.test(f.text) && !/^(19|20)\d\d$/.test(f.text) && h` data-count="${f.text.replace(/,/g, "")}"`}>${f.text}</dd></div>`)}</dl>`;

/** Things typed one a line, or with commas between them. */
const items = (text: string, split = /[\n,]+/) => text.split(split).map((one) => one.trim()).filter(Boolean);

export const hasAbout = (s: Site) => !!s.about || s.facts.length > 0 || !!s.owner.title;
export const owner = (s: Site) => s.owner.title && h`
        <figure class="owner">${s.owner.photo && h`<img src="${s.owner.photo}" width="600" height="600" loading="lazy" alt="${s.owner.title}">`}<div>${s.owner.text && h`<p>${s.owner.text}</p>`}<figcaption>${s.owner.title}</figcaption></div></figure>`;

/** What the owner ticked, then what they typed themselves. */
const allHas = (s: Site) => [...s.has, ...items(s.has_more).filter((one) => !s.has.some((had) => had.toLowerCase() === one.toLowerCase()))];
export const hasFacilities = (s: Site) => allHas(s).length > 0 || !!s.machines;
export const facilities = (s: Site): Html | false => hasFacilities(s) && h`
      <section class="gym" id="gym">
        <h2>${WORDS.facilities}</h2>
        <div class="both">${allHas(s).length > 0 && h`
          <ul class="has">${allHas(s).map((one) => h`<li>${one}</li>`)}</ul>`}${s.machines && h`
          <div class="machines"><h3>Machines and weights</h3><ul>${items(s.machines).map((m) => h`<li>${m}</li>`)}</ul></div>`}
        </div>
      </section>`;

/** Money asked for besides the plan, better read here than heard at the desk. Then what every plan gives. */
export const fees = (s: Site) => [(s.joining || s.training) && h`
        <ul class="fees">${s.joining && h`<li><span>Joining fee</span><b>${s.joining}</b></li>`}${s.training && h`<li><span>Personal training</span><b>${s.training}</b></li>`}</ul>`, s.includes && h`
        <div class="includes"><h3>${WORDS.includes}</h3><ul>${items(s.includes).map((one) => h`<li>${one}</li>`)}</ul></div>`];

export const classes = (s: Site): Html | false => s.week.some(Boolean) && h`
      <section class="classes" id="classes">
        <h2>${WORDS.classes}</h2>
        <ol class="week" tabindex="0" aria-label="Classes, scroll sideways">${week(s)}
        </ol>
      </section>`;

/** Photos with a few words under them, or only one of the two. */
const cards = (id: "results" | "awards", list: Site["results"]): Html | false => list.length > 0 && h`
      <section class="results" id="${id}">
        <h2>${WORDS[id]}</h2>
        <ul>${list.map((r, i) => h`
          <li data-in>${r.photo && h`<img src="${r.photo}" width="900" height="900" loading="lazy" alt="${r.title || `${WORDS[id]}, photo ${i + 1}`}">`}${r.title && h`<h3>${r.title}</h3>`}${r.text && h`<p>${r.text}</p>`}</li>`)}
        </ul>
      </section>`;
export const results = (s: Site) => cards("results", s.results);
export const awards = (s: Site) => cards("awards", s.awards);

export const store = (s: Site): Html | false => !!s.store && h`
      <section class="store" id="store">
        <h2>${WORDS.store}</h2>
        <div>${paragraphs(s.store)}${s.phone && h`<a class="btn" ${s.mode === "sample" ? h`href="#visit"` : h`href="https://wa.me/91${s.phone}?text=${encodeURIComponent("Hi! Which supplements do you have?")}" target="_blank" rel="noopener"`}>Ask on WhatsApp</a>`}</div>
      </section>`;

export const rules = (s: Site): Html | false => !!s.rules && h`
      <section class="rules" id="rules">
        <h2>${WORDS.rules}</h2>
        <ul>${items(s.rules, /\n+/).map((one) => h`<li>${one}</li>`)}</ul>
      </section>`;

export const face = (c: Site["coaches"][number]) => c.photo && h`<img class="face" src="${c.photo}" width="600" height="600" loading="lazy" alt="${c.title}">`;
