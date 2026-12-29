// The gym's name, typed once, shows everywhere on the page and goes along into the samples.
const all = (s) => [...document.querySelectorAll(s)], one = (s) => document.querySelector(s), KEY = "gymscribe-website-preview", FIRST = "Balaji Power Gym";
let kept = {}; try { kept = JSON.parse(sessionStorage.getItem(KEY)) ?? {}; } catch { /* nothing kept */ }
const name = one("#site-gym"), order = one("#o-gym");
function show(from) {
  const typed = (from ?? name).value.trim(); for (const box of [name, order]) if (box !== from) box.value = (from ?? name).value;
  const gym = typed || FIRST; for (const el of all("[data-name]")) el.textContent = gym;
  const slug = gym.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "") || "yourgym"; for (const el of all("[data-slug]")) el.textContent = slug;
  for (const link of all("[data-open]")) link.search = typed ? new URLSearchParams({ gym: typed }) : "";
  kept.gym = typed; try { sessionStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private window */ }
}
name.value = kept.gym ?? ""; for (const box of [name, order]) { box.addEventListener("input", () => show(box)); } show(name);

const asks = all(".questions button"), replies = all("[data-reply]");
asks.forEach((b, i) => b.addEventListener("click", () => { asks.forEach((o, n) => o.setAttribute("aria-pressed", n === i)); replies.forEach((r, n) => (r.hidden = n !== i)); if (innerWidth < 960) one(".replies").scrollIntoView({ block: "nearest" }); }));

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { const looks = all(".reel .mini"); let i = 0; setInterval(() => { if (document.hidden) return; looks[i].classList.remove("on"); i = (i + 1) % looks.length; looks[i].classList.add("on"); }, 3600); }
