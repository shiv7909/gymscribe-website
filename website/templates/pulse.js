// Pulse: bright, weightless equipment that drifts about, bumps, and moves out of the way of a finger.
import { DirectionalLight, HemisphereLight, Mesh, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShadowMaterial, Vector3 } from "three";
import { kettlebell, plate } from "../gym.js";
import { ball, calm, choose, dumbbell, gloss, mix, pointer, dress, renderer, reveal, smooth, stage, stops, surroundings, trial } from "./kit.js";

const DEEP = 0x1b2333;
export function pulseScene(canvas, { color = "#3a45ff", gl: options } = {}) {
  const gl = renderer(canvas, options), scene = new Scene(), camera = new PerspectiveCamera(28, 1, 0.1, 80); camera.position.set(0, 0, 26); gl.toneMappingExposure = 0.86; surroundings(gl, scene, 0.42);
  const key = new DirectionalLight(0xffffff, 2.6); key.position.set(-6, 11, 12); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 9; key.shadow.normalBias = 0.05; Object.assign(key.shadow.camera, { left: -17, right: 17, top: 12, bottom: -12, near: 1, far: 50 });
  const wall = new Mesh(new PlaneGeometry(80, 50), new ShadowMaterial({ color: 0x20305c, opacity: 0.16 })); wall.position.z = -4; wall.receiveShadow = true; scene.add(key, new HemisphereLight(0xffffff, 0xc4d0ea, 0.9), wall);

  const main = gloss(color), coral = gloss(0xff5a30), mint = gloss(0x07a06f), sun = gloss(0xffb412), ink = gloss(DEEP);
  const centred = (thing, y, size = 1) => { thing.children.forEach((c) => (c.position.y -= y)); thing.scale.setScalar(size); return thing; };
  const bell = (m, s) => centred(kettlebell(1, m), 1.25, s), disc = (m, s) => { const p = plate({ weight: "", hub: true }); p.children[0].material = m; p.scale.setScalar(s); return p; };
  // Each thing: its shape, its size, which goal it belongs to, and where it likes to be (wide screen, tall screen; half screens from the middle)
  const things = [
    [bell(main, 1.18), 1.75, 1, [0.5, 0.02], [0.42, 0.3]], [dumbbell(coral, 1.05), 1.55, 0, [0.86, 0.5], [-0.5, 0.62]], [disc(ink, 0.72), 1.5, 1, [0.2, 0.62], [0.95, 0.66]], [ball(sun, 1.25), 1.25, 2, [0.88, -0.3], [-0.98, 0.32]],
    [bell(mint, 0.72), 1.1, 0, [0.52, 0.8], [0.35, 0.86]], [dumbbell(ink, 0.8), 1.2, 1, [0.24, -0.62], [1, -0.02]], [ball(coral, 0.62), 0.62, 2, [0.32, 0.24], [-0.15, 0.42]], [disc(main, 0.42), 0.95, 0, [1.02, 0.1], [-0.85, 0.9]],
    [dumbbell(sun, 0.6), 0.9, 2, [0.6, -0.6], [0.02, 0.12]], [ball(mint, 0.42), 0.42, 2, [0.08, 0.14], [0.68, 0.02]], [bell(ink, 0.5), 0.75, 0, [-0.06, 0.86], [-0.42, 0.98]], [ball(main, 0.34), 0.34, 2, [0.72, 0.28], [0.72, 0.94]],
  ].map(([mesh, r, goal, home, small], i) => { mesh.traverse((o) => (o.castShadow = true)); mesh.rotation.set(i * 1.3, i * 0.9, i * 0.5); scene.add(mesh); return { mesh, r, goal, home, small, at: new Vector3(((i * 7) % 11) - 5, 14 + i * 1.5, 0), v: new Vector3(), spin: new Vector3(Math.sin(i) * 0.3, Math.cos(i * 2) * 0.35, Math.sin(i * 3) * 0.25), grow: 1 }; });
  let half = [10, 6], tall = false, goal = 0, lastScroll = 0; const to = new Vector3(), d = new Vector3(), finger = new Vector3(), was = new Vector3(), turn = new Quaternion(), axis = new Vector3();
  const homeOf = (thing, i, at, t) => {
    const [hx, hy] = tall ? thing.small : thing.home, [w, h] = half, drift = [Math.sin(t * 0.5 + i * 2) * 0.35, Math.cos(t * 0.42 + i * 1.7) * 0.35]; to.set(hx * w + drift[0], hy * h * 0.86 + drift[1], 0);
    const near = smooth(1 - Math.abs(at - 1)), ring = smooth(at - 1); // stop 1 is the goals, stop 2 the trial
    if (near > 0) { const mine = thing.goal === goal, same = things.filter((o) => o.goal === thing.goal), n = same.indexOf(thing); d.set(mine ? (tall ? [0.05, 0.62, -0.62, 0.35][n] : [0.5, 0.82, 0.24, 0.62][n]) * w : (i % 2 ? 1.5 : tall ? -1.5 : 0.9) * w, mine ? (tall ? [0.52, 0.76, 0.76, 0.3][n] : [0, 0.52, 0.5, -0.58][n]) * h : (i % 2 ? 0.2 : 1.7) * h, 0); to.lerp(d, near); }
    if (ring > 0) { const a = (i / things.length) * Math.PI * 2 + t * 0.12, rx = tall ? w * 1.02 : w * 0.88, ry = tall ? h * 0.92 : h * 0.86; d.set(Math.cos(a) * rx, Math.sin(a) * ry, 0); to.lerp(d, ring); }
    return to;
  };
  const step = (dt, t, at, mouse) => {
    const jump = scrollY - lastScroll; lastScroll = scrollY;
    if (mouse?.on) { const r = canvas.getBoundingClientRect(); finger.set((((mouse.px - r.left) / r.width) * 2 - 1) * half[0], (1 - ((mouse.py - r.top) / r.height) * 2) * half[1], 0); } else finger.set(999, 999, 0);
    const fast = was.distanceTo(finger) < 8 ? was.distanceTo(finger) / Math.max(dt, 0.008) : 0; was.copy(finger);
    things.forEach((o, i) => {
      const want = o.goal === goal ? 1.22 : 1, near = smooth(1 - Math.abs(at - 1)); o.grow = mix(o.grow, mix(1, want, near) * (tall ? 0.62 : 1), 1 - Math.exp(-dt * 6)); o.mesh.scale.setScalar(1).multiplyScalar(o.size ??= o.mesh.userData.size ?? 1);
      homeOf(o, i, at, t); o.v.addScaledVector(d.subVectors(to, o.at), dt * 5.5); o.v.y += Math.max(-60, Math.min(60, jump)) * 0.02; o.v.multiplyScalar(Math.exp(-dt * 2.1));
      d.subVectors(o.at, finger); d.z = 0; const far = d.length(), reach = o.r * o.grow + 1.1; if (far < reach) { const push = (reach - far) * (26 + Math.min(fast, 40) * 1.6); o.v.addScaledVector(d.normalize(), push * dt); o.spin.x += d.y * push * dt * 0.35; o.spin.y -= d.x * push * dt * 0.35; }
    });
    for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) { const a = things[i], b = things[j]; d.subVectors(b.at, a.at); const gap = a.r * a.grow + b.r * b.grow + 0.12 - d.length(); if (gap <= 0) continue; d.normalize(); const share = b.r / (a.r + b.r); a.at.addScaledVector(d, -gap * share * 0.35); b.at.addScaledVector(d, gap * (1 - share) * 0.35); const hit = a.v.dot(d) - b.v.dot(d); if (hit > 0) { a.v.addScaledVector(d, -hit * share * 1.5); b.v.addScaledVector(d, hit * (1 - share) * 1.5); a.spin.z += hit * 0.05; b.spin.z -= hit * 0.05; } }
    for (const o of things) { o.at.addScaledVector(o.v, dt); o.mesh.position.copy(o.at); o.mesh.scale.setScalar(o.size * o.grow); o.spin.multiplyScalar(Math.exp(-dt * 0.5)); axis.copy(o.spin); const speed = axis.length() + 0.12; if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0); o.mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.normalize(), speed * dt)); }
  };
  things.forEach((o) => (o.size = o.mesh.scale.x));
  return {
    gl, scene, camera, goal: (n) => (goal = n), dress: (tint) => main.color.set(tint),
    resize(w, h) { tall = w / h < 0.95; const y = Math.tan((camera.fov * Math.PI) / 360) * 26; half = [y * (w / h), y]; },
    settle(at = 0) { for (let i = 0; i < 400; i++) step(0.03, 1, at); }, draw(t, dt, at = 0, mouse) { if (dt >= 1) this.settle(at); else if (dt) step(dt, t, at, mouse); gl.render(scene, camera); },
  };
}

export function start() {
  const canvas = document.getElementById("scene"), root = document.documentElement; let world, show; const look = {};
  dress(({ color }) => { look.color = color; world?.dress(color); show?.redraw(); });
  const say = trial(); reveal();
  try { world = pulseScene(canvas, look); } catch { root.classList.add("no3d"); }
  const goals = [...document.querySelectorAll("[data-goal]")];
  choose(document.getElementById("goals"), (i) => { goals.forEach((g, n) => (g.hidden = n !== i)); world?.goal(i % 3); show?.redraw(); });
  const picked = document.getElementById("picked"), form = document.getElementById("trial"); document.querySelectorAll("[data-plan]").forEach((b) => b.addEventListener("click", () => { picked.textContent = `You chose ${b.dataset.plan}.`; say(b.dataset.plan); form.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" }); }));
  if (!world) return; const where = stops(), mouse = pointer(); if (calm) world.settle();
  show = stage(canvas, world.gl, world.camera, { scene: world.scene, resize: world.resize, draw: (t, dt) => world.draw(t, dt, where(), mouse) });
  const covered = new Map(), cover = new IntersectionObserver((all) => { for (const e of all) covered.set(e.target, e.boundingClientRect.top <= 0 && e.boundingClientRect.bottom >= innerHeight); show.show(![...covered.values()].some(Boolean)); }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }); document.querySelectorAll(".cover").forEach((c) => cover.observe(c));
}
