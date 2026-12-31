const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// The moving pictures run when they come into view, and again the next time.
const seen = (box, show, hide, much = 0.45) => new IntersectionObserver((all) => all.forEach((one) => {
  if (one.intersectionRatio >= much) show();
  else if (!one.isIntersecting) hide();
}), { threshold: [0, much] }).observe(box);
if (!still) for (const box of document.querySelectorAll("[data-play]")) {
  box.classList.add("set");
  seen(box, () => box.classList.add("go"), () => { box.classList.remove("set", "go"); void box.offsetWidth; box.classList.add("set"); });
}

// The six messages: goes from day to day by itself, once, until someone chooses a day.
const auto = document.querySelector(".auto"), days = [...auto.querySelectorAll(".days button")], bubbles = [...auto.querySelectorAll(".bubble")];
let timer, chosen = false;
function day(at) {
  auto.style.setProperty("--at", at);
  days.forEach((button, i) => { button.setAttribute("aria-pressed", i === at); button.classList.toggle("done", i < at); });
  bubbles.forEach((bubble, i) => bubble.classList.toggle("later", i > at));
}
days.forEach((button, i) => button.addEventListener("click", () => { chosen = true; clearInterval(timer); day(i); }));
auto.classList.add("on");
day(still ? days.length - 1 : 0);
if (!still) seen(auto, () => {
  if (chosen || timer) return;
  let at = 0;
  day(at);
  timer = setInterval(() => { day(++at); if (at === days.length - 1) clearInterval(timer); }, 1500);
}, () => { clearInterval(timer); timer = undefined; }, 0.35);
