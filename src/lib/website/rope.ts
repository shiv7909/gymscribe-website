import { ask, awards, buttons, classes, facilities, firstDay, hasFacilities, questions, results, rules, store, video, WORDS } from "./details";
import { h, name, page, top, type Site } from "./html";
import { about, cover, gallery, offerPicker, planPicker, said, team, visit } from "./parts";

/** Two battle ropes run out of the screen into the visitor's hands. */
export const rope = (s: Site) => page(s, h`
  <canvas id="scene" aria-hidden="true"></canvas>
${top(s, [["offers", "Training", s.offers.length], ["gym", "Facilities", hasFacilities(s)], ["classes", "Classes", s.week.some(Boolean)], ["plans", "Prices", s.plans.length]], ask(s).top)}

  <main id="main">
    <section class="hero" data-stop="0">
      <div>
        <p class="where">${name(s)}${s.city && `, ${s.city}`}</p>
        <h1>${s.headline || "Get strong. Get fit."}</h1>
        <p class="lead">${s.intro}</p>${buttons(s, "plans")}
        <button type="button" id="shake">Hold to shake the ropes</button>
      </div>
    </section>
${offerPicker(s, WORDS.offers, 1)}
${cover(about(s), facilities(s), classes(s), firstDay(s))}
${planPicker(s, 2)}
${cover(video(s), gallery(s), results(s), awards(s), said(s), team(s), store(s), rules(s), questions(s))}
${visit(s)}
  </main>`);
