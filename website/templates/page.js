// What every gym website does by itself, without any 3D: the strip on a sample, the timings, the video and the contact form.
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

/** "Open now", the video, numbers that count up, and each part coming in. */
function details() {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const el of $$("[data-hours]")) { const now = openNow(el.dataset.hours, el.dataset.sunday); if (now) { el.textContent = now.text; el.classList.add(now.open ? "open" : "shut"); } }
  for (const link of $$("[data-video]")) link.addEventListener("click", (e) => { e.preventDefault(); const film = Object.assign(document.createElement("iframe"), { src: `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1&rel=0`, title: "Video of the gym", allow: "autoplay; encrypted-media; fullscreen; picture-in-picture", allowFullscreen: true }); link.replaceWith(film); film.focus(); });
  if (calm) return;
  const count = new IntersectionObserver((all) => { for (const { isIntersecting, target } of all) { if (!isIntersecting) continue; count.unobserve(target); const end = +target.dataset.count, start = performance.now(); const step = (n) => { const k = Math.min(1, Math.max(0, (n - start) / 1400)); target.textContent = Math.round(end * (1 - (1 - k) ** 4)).toLocaleString("en-IN"); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); } });
  for (const el of $$("[data-count]")) count.observe(el);
  // Each part comes in when it is reached. What is on the screen already stays as it is, and without script nothing is ever hidden
  const parts = $$("main > section:not(.hero) :is(h2, .prices > li, .shots > img, .cards > *, .has > li, .fees > li, .times > li, .questions details, .film a, form, .direct)").filter((el) => el.getBoundingClientRect().top > innerHeight);
  const come = new IntersectionObserver((all) => { all.filter((e) => e.isIntersecting).forEach(({ target }, i) => { come.unobserve(target); target.style.animationDelay = `${Math.min(i, 6) * 70}ms`; target.classList.replace("wait", "come"); }); }, { rootMargin: "0px 0px -6% 0px" });
  for (const el of parts) { el.classList.add("wait"); come.observe(el); }
}

/** The visitor's own words, ready for WhatsApp. */
function written(get) {
  const topic = get("topic"), small = /^[A-Z][a-z]/.test(topic) ? topic[0].toLowerCase() + topic.slice(1) : topic;
  return ["Hi!", get("name") && `I’m ${get("name")}.`, topic === "Free trial" ? "I’d like a free trial." : topic !== "Something else" && `I want to ask about ${small}.`,
    get("plan") && `I’m looking at the ${get("plan")} plan.`, get("message")].filter(Boolean).join(" ");
}
const chat = (text) => `https://wa.me/91${site.phone}?text=${encodeURIComponent(text)}`;
const make = (tag, more, ...inside) => { const el = Object.assign(document.createElement(tag), more); el.append(...inside); return el; };

/** The form goes to Enquiries in the owner's GymScribe. When the owner chose only WhatsApp, it opens that with the message ready. */
function contact() {
  const form = document.getElementById("trial"); if (!form) return;
  const get = (n) => form.elements[n]?.value.trim() ?? "", status = form.querySelector("[role=status]"), button = form.querySelector("button");
  const choose = (topic) => { if ([...form.elements.topic.options].some((o) => o.value === topic)) form.elements.topic.value = topic; };
  /** What went wrong, and WhatsApp as the other way when the gym has it. What was typed stays. */
  const stop = (why) => { button.disabled = false; button.textContent = "Send"; status.replaceChildren(why, ...(site.phone ? [" ", make("a", { href: chat(written(get)), target: "_blank", rel: "noopener" }, "Send it on WhatsApp instead")] : [])); };
  const sent = () => {
    const digits = get("phone").replace(/\D/g, "").slice(-10);
    const done = make("div", { className: "sent", tabIndex: -1 }, make("h3", {}, `Sent. Thank you, ${get("name")}.`), make("p", {}, `${site.name} will contact you on ${digits.slice(0, 5)} ${digits.slice(5)}.`));
    if (site.phone) done.append(make("a", { className: "btn", href: chat(written(get)), target: "_blank", rel: "noopener" }, "Also send on WhatsApp"));
    document.getElementById("picked").textContent = ""; form.replaceWith(done); done.focus();
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); if (button.disabled) return;
    if (site.mode !== "live") { status.textContent = `${site.mode === "sample" ? "This is a sample." : "Nothing was sent."} On your ${site.mode === "sample" ? "" : "live "}website, this ${site.saves ? "comes to Enquiries in your GymScribe, with their name and number" : "opens your own WhatsApp with the message ready"}.`; return; }
    if (!site.saves) { open(chat(written(get)), "_blank", "noopener"); status.textContent = "WhatsApp opens with your message. Press send there."; return; }
    button.disabled = true; button.textContent = "Sending…"; status.textContent = "";
    try {
      const { url, key, slug } = site.send;
      const answer = await fetch(url, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ p_slug: slug, p_name: get("name"), p_phone: get("phone"), p_topic: get("topic"), p_plan: get("plan"), p_message: get("message") }) });
      if (answer.ok) return sent();
      const why = (await answer.text()).match(/ENQUIRY_\w+/)?.[0];
      stop({ ENQUIRY_INVALID: "Check your name and your 10-digit mobile number.", ENQUIRY_TOO_MANY: "The gym already has your message. Please wait for them to contact you." }[why] ?? "It wasn’t sent. Please try again.");
    } catch { stop("It wasn’t sent. Check your internet and try again."); }
  });
  // Tapping a price or a trainer puts that in the form. The link itself goes to the form.
  for (const link of $$("[data-plan]")) link.addEventListener("click", () => { form.elements.plan.value = link.dataset.plan; choose("Fees and joining"); document.getElementById("picked").textContent = `You chose ${link.dataset.plan}.`; });
  for (const link of $$("[data-topic]")) link.addEventListener("click", () => choose(link.dataset.topic));
}

let now, hear = () => {};
/** Starts the page. It never waits for the 3D, which is a much bigger file. */
export function page() { dress((next) => { now = next; hear(next); }); contact(); details(); }
/** Tells the 3D picture the gym's name and colour, now and whenever someone tries another. */
export function listen(change) { hear = change; change(now); }
/** Without 3D, the still picture stays. */
export const no3d = () => document.documentElement.classList.add("no3d");
