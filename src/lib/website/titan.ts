import { ask, awards, buttons, classes, facilities, hasFacilities, results, rules, store, WORDS } from "./details";
import { h, page, top, type Site } from "./html";
import { about, cover, gallery, nameSize, offerList, planPicker, said, team, visit } from "./parts";

/** A quiet hall where the weights are marble statues, and gold fills their cracks. */
export const titan = (s: Site) => page(s, h`
  <canvas id="scene" aria-hidden="true"></canvas>
${top(s, [["offers", "Training", s.offers.length], ["gym", "Facilities", hasFacilities(s)], ["plans", "Prices", s.plans.length], ["photos", "Photos", s.photos.length]], ask(s).top)}

  <main id="main">
    <section class="hero" data-stop="0">
      <h1 data-gym style="${nameSize(s.gym)}">${s.gym}</h1>
      <div class="under"><p>${s.intro}</p>${buttons(s, "plans")}</div>
    </section>
${about(s, 1)}
${cover(offerList(s, WORDS.offers), facilities(s), classes(s))}
${planPicker(s, 2)}
${cover(gallery(s), results(s), awards(s), said(s), team(s), store(s), rules(s))}
${visit(s)}
  </main>`);
