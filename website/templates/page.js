// What every gym website does by itself, without any 3D: the strip on a sample, the timings, the video and the WhatsApp message.
import { openNow } from "./open.js";

const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const KEY = "gymscribe-website-preview";
const saved = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const keep = (more) => { try { sessionStorage.setItem(KEY, JSON.stringify({ ...saved(), ...more })); } catch { /* private window: nothing is kept */ } };

/** What the server says about this page: see page() in src/lib/website/html.ts. */
const site = JSON.parse(document.documentElement.dataset.site ?? "{}");

/** Dresses the page. A sample also gets the strip where an owner tries their own name and colour; a real website never does. */
function dress(change) {
  const { template, name, colors } = site;
  if (site.mode !== "sample") return change({ gym: name, color: colors[site.color][1] });
  const asked = new URLSearchParams(location.search).get("gym")?.slice(0, 28).trim(); if (asked) keep({ gym: asked });
  const now = { gym: saved().gym || name, color: saved()[template] ?? 0 }; if (!colors[now.color]) now.color = 0;
  const bar = document.createElement("aside");
  const paint = () => {
    for (const el of $$("[data-gym]")) { el.textContent = now.gym; el.style.setProperty("--word", Math.max(...now.gym.split(/\s+/).map((w) => w.length))); }
    document.title = `${now.gym}: sample gym website`; const [, main, on] = colors[now.color]; const root = document.documentElement.style; root.setProperty("--accent", main); root.setProperty("--on-accent", on);
    buy.href = `/website?${new URLSearchParams({ template, color: now.color, ...(saved().gym && { gym: saved().gym }) })}`;
    change({ gym: now.gym, color: main });
  };
  bar.className = "try"; bar.setAttribute("aria-label", "Try this website with your gym");
  bar.innerHTML = `<a href="/build-your-website#templates" aria-label="Back to all templates">←</a><label><span>Your gym’s name</span><input maxlength="28" autocomplete="organization" enterkeyhint="done"></label><fieldset><legend>Colour</legend></fieldset><a class="buy">Get this<i> website</i></a>`;
  const buy = bar.querySelector(".buy");
  const input = bar.querySelector("input"); input.value = saved().gym ?? ""; input.placeholder = name;
  input.addEventListener("input", () => { now.gym = input.value.trim() || name; keep({ gym: input.value.trim() }); paint(); });
  input.addEventListener("keydown", (e) => e.key === "Enter" && input.blur());
  colors.forEach(([label, main], i) => { const dot = document.createElement("label"); dot.className = "dot"; dot.style.setProperty("--dot", main); dot.innerHTML = `<input type="radio" name="colour"><span class="sr">${label}</span>`; const radio = dot.firstChild; radio.checked = i === now.color; radio.addEventListener("change", () => { now.color = i; keep({ [template]: i }); paint(); }); bar.querySelector("fieldset").append(dot); });
  document.body.append(bar); paint();
}

/** Today in the week's classes, "Open now", the video, and numbers that count up. */
function details() {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const today = document.querySelector(`[data-day="${(new Date().getDay() + 6) % 7}"]`); if (today) { today.classList.add("today"); const list = document.querySelector(".week"); list.scrollLeft = today.offsetLeft - list.offsetLeft - 16; }
  for (const el of $$("[data-hours]")) { const now = openNow(el.dataset.hours, el.dataset.sunday); if (now) { el.textContent = now.text; el.classList.add(now.open ? "open" : "shut"); } }
  for (const link of $$("[data-video]")) link.addEventListener("click", (e) => { e.preventDefault(); const film = Object.assign(document.createElement("iframe"), { src: `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1&rel=0`, title: "Video of the gym", allow: "autoplay; encrypted-media; fullscreen; picture-in-picture", allowFullscreen: true }); link.replaceWith(film); film.focus(); });
  if (calm) return;
  const count = new IntersectionObserver((all) => { for (const { isIntersecting, target } of all) { if (!isIntersecting) continue; count.unobserve(target); const end = +target.dataset.count, start = performance.now(); const step = (n) => { const k = Math.min(1, Math.max(0, (n - start) / 1400)); target.textContent = Math.round(end * (1 - (1 - k) ** 4)).toLocaleString("en-IN"); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); } });
  for (const el of $$("[data-count]")) count.observe(el);
}

/** The free trial form writes the WhatsApp message as it is filled in. */
function trial() {
  const form = document.getElementById("trial"), out = form.querySelector("output"), get = (n) => form.elements[n]?.value.trim();
  const write = () => { const name = get("name"); out.textContent = `Hi! ${name ? `I’m ${name}. ` : ""}I’d like ${site.trial ? "a free trial" : "to visit"}${get("goal") ? ` for ${get("goal")}` : ""}${site.trial || get("goal") ? "," : ""} ${get("when")}.${get("plan") ? ` I’m looking at the ${get("plan")} plan.` : ""}`; };
  form.addEventListener("input", write); form.addEventListener("submit", (e) => {
    e.preventDefault(); if (site.mode === "live" && site.phone) { const to = `https://wa.me/91${site.phone}?text=${encodeURIComponent(out.textContent)}`; open(to, "_blank", "noopener"); form.querySelector("[role=status]").textContent = "WhatsApp opens with your message. Press send there."; return; }
    form.querySelector("[role=status]").textContent = "This is a sample. On your website, this opens your own WhatsApp with the message ready.";
  }); write();
  // Tapping a price names that plan in the message. The link itself goes to the form.
  for (const link of $$("[data-plan]")) link.addEventListener("click", () => { form.elements.plan.value = link.dataset.plan; write(); document.getElementById("picked").textContent = `You chose ${link.dataset.plan}.`; });
}

let now, hear = () => {};
/** Starts the page. It never waits for the 3D, which is a much bigger file. */
export function page() { dress((next) => { now = next; hear(next); }); trial(); details(); }
/** Tells the 3D picture the gym's name and colour, now and whenever someone tries another. */
export function listen(change) { hear = change; change(now); }
/** Without 3D, the still picture stays. */
export const no3d = () => document.documentElement.classList.add("no3d");
