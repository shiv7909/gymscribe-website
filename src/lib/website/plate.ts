import { ask, awards, buttons, classes, facilities, firstDay, hasFacilities, questions, results, rules, store, video, WORDS } from "./details";
import { h, page, top, type Site } from "./html";
import { about, cover, gallery, nameSize, offerList, planPicker, said, team, visit } from "./parts";

/** Plates with the gym’s own name moulded on them. Each longer plan rolls in one more. */
export const plate = (s: Site) => page(s, h`
  <canvas id="scene" aria-hidden="true"></canvas>
${top(s, [["offers", "Training", s.offers.length], ["gym", "Facilities", hasFacilities(s)], ["plans", "Prices", s.plans.length], ["photos", "Photos", s.photos.length]], ask(s).top)}

  <main id="main">
    <section class="hero" data-stop="0">
      <h1 data-gym style="${nameSize(s.gym)}">${s.gym}</h1>
      <div class="under"><p>${s.intro}</p>${buttons(s, "plans")}</div>
    </section>
${about(s, 1)}
${cover(offerList(s, WORDS.offers), facilities(s), classes(s), firstDay(s))}
${planPicker(s, 2)}
${cover(results(s), awards(s), video(s), gallery(s), team(s), said(s), store(s), rules(s), questions(s))}
${visit(s)}
  </main>`);
