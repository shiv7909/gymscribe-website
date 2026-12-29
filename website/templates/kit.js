// What the gym website templates share: the 3D set-up, the equipment, and the small page behaviours.
import {
  ACESFilmicToneMapping, AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NormalBlending, PCFShadowMap, PMREMGenerator, Points, ShaderMaterial, Shape, SphereGeometry, Vector3, WebGLRenderer,
} from "three";
import { openNow } from "./open.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const mix = (a, b, k) => a + (b - a) * k;
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

// ------------------------------------------------------------------ 3D
export function renderer(canvas, options = {}) {
  const gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", ...options });
  gl.toneMapping = ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.setClearColor(0, 0);
  return gl;
}
export function surroundings(gl, scene, strength) {
  const maker = new PMREMGenerator(gl); scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = strength; maker.dispose();
}
export const gloss = (color, more = {}) => new MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.18, ...more });
export const steel = (color = 0xc3ccd6, roughness = 0.24) => new MeshStandardMaterial({ color, metalness: 1, roughness });
const solid = (group, geometry, material, x = 0, y = 0, z = 0) => { const mesh = new Mesh(geometry, material); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh; };

/** A hex dumbbell lying along x. */
export function dumbbell(material, size = 1) {
  const group = new Group(), hex = new Shape();
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; hex[i ? "lineTo" : "moveTo"](Math.cos(a) * 0.62, Math.sin(a) * 0.62); }
  const head = new ExtrudeGeometry(hex, { depth: 0.62, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 5 }); head.translate(0, 0, -0.31); head.rotateY(Math.PI / 2);
  for (const side of [1, -1]) { solid(group, head, material, side * 1.05); solid(group, new CylinderGeometry(0.3, 0.3, 0.08, 32).rotateZ(Math.PI / 2), steel(), side * 1.52); }
  solid(group, new CylinderGeometry(0.17, 0.17, 1.6, 32).rotateZ(Math.PI / 2), steel(0xaeb8c2, 0.36)); group.scale.setScalar(size); return group;
}
/** A rolled yoga mat lying along z. */
export function mat(material, length = 2.6, turns = 5) {
  const line = [], thick = 0.075, steps = turns * 40;
  for (let i = 0; i <= steps; i++) { const a = (i / 40) * Math.PI * 2, r = 0.12 + (a / (Math.PI * 2)) * 0.1; line.push([Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * (r + thick), Math.sin(a) * (r + thick)]); }
  const roll = new Shape(); line.forEach(([x, y], i) => roll[i ? "lineTo" : "moveTo"](x, y)); for (const [, , x, y] of line.toReversed()) roll.lineTo(x, y);
  const group = new Group(), geometry = new ExtrudeGeometry(roll, { depth: length, bevelEnabled: false, curveSegments: 1 }); geometry.translate(0, 0, -length / 2); solid(group, geometry, material); return group;
}
export const ball = (material, radius = 1) => { const group = new Group(); solid(group, new SphereGeometry(radius, 64, 48), material); return group; };

/** Specks that float up and round. */
export function specks(count, color, { size = 60, wide = 34, tall = 15, deep = 24, glow = true, speed = 1 } = {}) {
  const at = new Float32Array(count * 3), seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) { at.set([(Math.random() - 0.5) * wide, Math.random() * tall, (Math.random() - 0.5) * deep], i * 3); seed.set([Math.random(), Math.random()], i * 2); }
  const geometry = new BufferGeometry(); geometry.setAttribute("position", new BufferAttribute(at, 3)); geometry.setAttribute("seed", new BufferAttribute(seed, 2));
  const points = new Points(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: glow ? AdditiveBlending : NormalBlending,
    uniforms: { time: { value: 0 }, scale: { value: 1 }, color: { value: new Color(color) }, tall: { value: tall }, size: { value: size }, speed: { value: speed } },
    vertexShader: `attribute vec2 seed; uniform float time, scale, tall, size, speed; varying float glow;
      void main() { vec3 p = position; float t = time * speed; p.x += sin(t * .3 + seed.x * 40.) * 1.2; p.y = mod(p.y + t * (.12 + seed.y * .5), tall); p.z += cos(t * .25 + seed.y * 40.);
        vec4 view = modelViewMatrix * vec4(p, 1.); glow = (.25 + .75 * seed.x) * smoothstep(0., tall * .12, p.y) * smoothstep(tall, tall * .6, p.y);
        gl_PointSize = scale * size * (.25 + seed.y * seed.y) / -view.z; gl_Position = projectionMatrix * view; }`,
    fragmentShader: `uniform vec3 color; varying float glow; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(color, glow * smoothstep(.5, .1, d)); }`,
  }));
  points.frustumCulled = false; return points;
}

/** Runs the picture: sizes it, stops it when it cannot be seen, and slows down on weak phones. */
export function stage(canvas, gl, camera, { draw, resize, scene }) {
  let began = performance.now(), sharp = Math.min(devicePixelRatio, 1.75), last = 0, slow = 0, going = false, shown = true, tired = false, held = false, rest = 0;
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    gl.setPixelRatio(sharp); gl.setSize(w, h, false); camera.aspect = w / h; resize?.(w, h, gl.domElement.height); camera.updateProjectionMatrix(); if (!going) draw(performance.now() / 1000, 0);
  };
  const frame = (now) => {
    if (!going) return; if (tired && !held && now > rest) return void (going = false);
    requestAnimationFrame(frame); const real = Math.min(0.25, (now - last) / 1000 || 0.016), dt = Math.min(tired ? 0.1 : 0.05, real); last = now;
    // Too slow: fewer dots, then no shadows, and at last a picture that only moves with the page
    slow = mix(slow, real, 0.06); if (!tired && now - began > 2500 && slow > 0.034) { slow = 0; began = now - 1500; if (sharp > 1) { sharp = Math.max(1, sharp - 0.375); fit(); } else if (gl.shadowMap.enabled) { gl.shadowMap.enabled = false; scene?.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } else if (sharp > 0.7) { sharp = 0.7; fit(); } else { tired = true; going = held; } }
    draw(now / 1000, dt);
  };
  const go = () => { const on = shown && !document.hidden && !calm && (!tired || held); if (on && !going) { going = true; last = performance.now(); requestAnimationFrame(frame); } else if (!on) going = false; };
  new ResizeObserver(fit).observe(canvas); addEventListener("visibilitychange", go); fit(); go(); canvas.classList.add("on");
  let asked = 0; addEventListener("scroll", () => { if ((calm || tired) && shown && !asked) asked = requestAnimationFrame(() => { asked = 0; draw(performance.now() / 1000, calm ? 1 : 0.05); }); }, { passive: true });
  // A button someone holds must answer on every phone: a resting picture wakes for it, a still one shows the result
  const wake = (on) => { held = on; if (calm) draw(performance.now() / 1000, 1); else if (!on) rest = performance.now() + 1500; else go(); };
  return { wake, show(on) { if (on !== shown) { shown = on; go(); } }, redraw: () => !going && draw(performance.now() / 1000, 1) };
}

/** Where the reader is among the [data-stop] sections: 0 at the first, 1 at the second, 1.5 half way to the third. */
export function stops() {
  const marks = $$("[data-stop]"), values = marks.map((m) => +m.dataset.stop); let middles = []; // a gym may leave a section out, so each says which place it is
  const measure = () => { middles = marks.map((m) => { const b = m.getBoundingClientRect(); return b.top + scrollY + Math.min(b.height, innerHeight * 1.2) / 2; }); };
  new ResizeObserver(measure).observe(document.body); measure();
  return () => {
    const at = scrollY + innerHeight / 2; let i = middles.findLastIndex((m) => m <= at); if (i < 0) return values[0]; if (i === middles.length - 1) return values[i];
    return mix(values[i], values[i + 1], smooth(((at - middles[i]) / (middles[i + 1] - middles[i]) - 0.15) / 0.7));
  };
}
export function pointer() {
  const p = { x: 0, y: 0, px: 0, py: 0, on: false, moved: 0 };
  addEventListener("pointermove", (e) => { p.px = e.clientX; p.py = e.clientY; p.x = (e.clientX / innerWidth) * 2 - 1; p.y = 1 - (e.clientY / innerHeight) * 2; p.on = true; p.moved = performance.now(); }, { passive: true });
  addEventListener("pointerdown", (e) => { p.px = e.clientX; p.py = e.clientY; p.x = (e.clientX / innerWidth) * 2 - 1; p.y = 1 - (e.clientY / innerHeight) * 2; p.on = true; p.moved = performance.now(); }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => (p.on = false)); return p;
}

// ------------------------------------------------------------------ the page
const KEY = "gymscribe-website-preview";
const saved = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const keep = (more) => { try { sessionStorage.setItem(KEY, JSON.stringify({ ...saved(), ...more })); } catch { /* private window: nothing is kept */ } };

/** What the server says about this page: see page() in src/lib/website/html.ts. */
const site = JSON.parse(document.documentElement.dataset.site ?? "{}");

/** Dresses the page. A sample also gets the strip where an owner tries their own name and colour; a real website never does. */
export function dress(change) {
  const { template, name, colors } = site;
  if (site.mode !== "sample") return change({ gym: name, color: colors[site.color][1] });
  const asked = new URLSearchParams(location.search).get("gym")?.slice(0, 28).trim(); if (asked) keep({ gym: asked });
  const now = { gym: saved().gym || name, color: saved()[template] ?? 0 }; if (!colors[now.color]) now.color = 0;
  const bar = document.createElement("aside");
  const paint = () => {
    for (const el of $$("[data-gym]")) { el.textContent = now.gym; el.style.setProperty("--word", Math.max(...now.gym.split(/\s+/).map((w) => w.length))); el.style.setProperty("--all", now.gym.length); }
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

/** Things come in as they are reached. Without script, or with less motion, they are simply there. */
export function reveal() {
  // Today, in the week’s classes
  const today = document.querySelector(`[data-day="${(new Date().getDay() + 6) % 7}"]`); if (today) { today.classList.add("today"); const list = document.querySelector(".week"); list.scrollLeft = today.offsetLeft - list.offsetLeft - 16; }
  for (const el of $$("[data-hours]")) { const now = openNow(el.dataset.hours, el.dataset.sunday); if (now) { el.textContent = now.text; el.classList.toggle("open", now.open); el.hidden = false; } }
  for (const link of $$("[data-video]")) link.addEventListener("click", (e) => { e.preventDefault(); const film = Object.assign(document.createElement("iframe"), { src: `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1&rel=0`, title: "Video of the gym", allow: "autoplay; encrypted-media; fullscreen; picture-in-picture", allowFullscreen: true }); link.replaceWith(film); film.focus(); });
  if (calm) return; document.documentElement.classList.add("moving");
  const seen = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }, { rootMargin: "0px 0px -12% 0px" });
  for (const el of $$("[data-in]")) seen.observe(el);
  const count = new IntersectionObserver((all) => { for (const { isIntersecting, target } of all) { if (!isIntersecting) continue; count.unobserve(target); const end = +target.dataset.count, start = performance.now(); const step = (n) => { const k = clamp((n - start) / 1400); target.textContent = Math.round(end * (1 - (1 - k) ** 4)).toLocaleString("en-IN"); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); } });
  for (const el of $$("[data-count]")) count.observe(el);
}

/** The free trial form writes the WhatsApp message as it is filled in. */
export function trial() {
  const form = document.getElementById("trial"), out = form.querySelector("output"), get = (n) => form.elements[n]?.value.trim();
  const write = () => { const name = get("name"); out.textContent = `Hi! ${name ? `I’m ${name}. ` : ""}I’d like ${site.trial ? "a free trial" : "to visit"}${get("goal") ? ` for ${get("goal")}` : ""}${site.trial || get("goal") ? "," : ""} ${get("when")}.${get("plan") ? ` I’m looking at the ${get("plan")} plan.` : ""}`; };
  form.addEventListener("input", write); form.addEventListener("submit", (e) => {
    e.preventDefault(); if (site.mode === "live" && site.phone) { const to = `https://wa.me/91${site.phone}?text=${encodeURIComponent(out.textContent)}`; open(to, "_blank", "noopener"); form.querySelector("[role=status]").textContent = "WhatsApp opens with your message. Press send there."; return; }
    form.querySelector("[role=status]").textContent = "This is a sample. On your website, this opens your own WhatsApp with the message ready.";
  }); write(); return (plan) => { form.elements.plan.value = plan; write(); };
}
/** Tabs or cards where one is chosen. */
export function choose(group, then) {
  if (!group) return; // the gym left this part out
  const all = $$("button", group); const pick = (i, first) => { all.forEach((b, n) => b.setAttribute("aria-pressed", n === i)); then(i, all[i], first); };
  all.forEach((b, i) => b.addEventListener("click", () => pick(i))); pick(Math.max(0, all.findIndex((b) => b.getAttribute("aria-pressed") === "true")), true); return pick;
}

// ------------------------------------------------------------------ the newer templates
/** Moves the camera between the places of the page. Each view is [from, towards]; phones held upright have their own. */
export function route(camera, wide, tall, { fov = [32, 40], sway = 0.6 } = {}) {
  let views = wide; const eye = new Vector3(), look = new Vector3(), a = new Vector3(), lean = { x: 0, y: 0 };
  return {
    look, size(w, h) { const flat = w / h > 0.95; views = flat ? wide : tall; camera.fov = flat ? fov[0] : fov[1]; return !flat; },
    go(at, dt, t, mouse) {
      const i = Math.min(views.length - 2, Math.floor(at)), k = at - i; eye.fromArray(views[i][0]).lerp(a.fromArray(views[i + 1][0]), k); look.fromArray(views[i][1]).lerp(a.fromArray(views[i + 1][1]), k);
      const ease = 1 - Math.exp(-dt * 3); lean.x = mix(lean.x, mouse?.x ?? 0, ease); lean.y = mix(lean.y, mouse?.y ?? 0, ease);
      camera.position.copy(eye); camera.position.x += lean.x * sway + Math.sin(t * 0.3) * sway * 0.25; camera.position.y += lean.y * sway * 0.6; camera.lookAt(look);
    },
  };
}
/** Starts a page: the scene, the choices on the page that move it, and the trial form. */
export async function launch(make, { font, extra } = {}) {
  if (font) await Promise.race([document.fonts.load(font, "AZaz"), new Promise((done) => setTimeout(done, 2500))]).catch(() => {});
  const canvas = document.getElementById("scene"), root = document.documentElement, look = {}; let world, show; const redraw = () => show?.redraw();
  dress((now) => { Object.assign(look, now); world?.dress(look.gym, look.color, redraw); redraw(); });
  const say = trial(); reveal();
  try { world = make(canvas, look); } catch { root.classList.add("no3d"); }
  const texts = $$("[data-offer]"), chosen = document.getElementById("chosen");
  choose(document.getElementById("offer"), (i, b) => { texts.forEach((p, n) => (p.hidden = n !== i)); world?.offer?.(i, b.textContent); redraw(); });
  choose(document.getElementById("plan"), (i, b, first) => { const { plan: name, months, price } = b.dataset; world?.plan?.({ i, name, months: Math.max(1, +months || 1), price }); redraw(); if (!first) { chosen.textContent = name; say(name); } });
  if (!world) return;
  const where = stops(), mouse = pointer(); show = stage(canvas, world.gl, world.camera, { scene: world.scene, resize: world.resize, draw: (t, dt) => world.draw(t, dt, where(), mouse) });
  const covered = new Map(), cover = new IntersectionObserver((all) => { for (const e of all) covered.set(e.target, e.boundingClientRect.top <= 0 && e.boundingClientRect.bottom >= innerHeight); show.show(![...covered.values()].some(Boolean)); }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }); $$(".cover").forEach((c) => cover.observe(c));
  extra?.(world, redraw, show.wake);
}
/** A button that works while it is held, with a finger or the keyboard. */
export function hold(button, change, wake) {
  const set = (on) => () => { if (on === button.classList.contains("held")) return; button.classList.toggle("held", on); change(on); wake(on); };
  button.addEventListener("pointerdown", set(true)); for (const e of ["pointerup", "pointercancel", "pointerleave", "blur"]) button.addEventListener(e, set(false));
  button.addEventListener("keydown", (e) => (e.key === " " || e.key === "Enter") && !e.repeat && set(true)()); button.addEventListener("keyup", set(false)); button.addEventListener("contextmenu", (e) => e.preventDefault());
}
