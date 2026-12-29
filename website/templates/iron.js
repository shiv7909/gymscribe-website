// Iron: the page is one lift. Every longer plan puts another plate on the bar.
import { Color, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, Mesh, PerspectiveCamera, Scene, SpotLight, Vector3 } from "three";
import { floor, plate, puff, room } from "../gym.js";
import { calm, choose, clamp, mix, pointer, dress, renderer, reveal, smooth, specks, stage, steel, stops, surroundings, trial } from "./kit.js";

const NIGHT = 0x17191c;
export function ironScene(canvas, { gym = "", color = "#ff6a2b", gl: options } = {}) {
  const gl = renderer(canvas, options), scene = new Scene(), camera = new PerspectiveCamera(32, 1, 0.1, 120);
  gl.toneMappingExposure = 0.95; scene.background = new Color(NIGHT); scene.fog = new Fog(NIGHT, 16, 52); surroundings(gl, scene, 0.34);
  const key = new SpotLight(0xfff1e0, 900, 60, 0.62, 0.7); key.position.set(17, 17, 13); key.target.position.set(7, 1, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04;
  const edge = new SpotLight(color, 1500, 50, 0.8, 0.9); edge.position.set(1, 9, -13); edge.target.position.set(8, 2, 0);
  const side = new DirectionalLight(color, 0.7); side.position.set(12, 3, -8);
  const ground = floor(); ground.material.color.set(0xb9b2aa); const rack = room(); rack.position.set(-4, 0, -13); rack.rotation.y = 0.25;
  scene.add(key, key.target, edge, edge.target, side, new HemisphereLight(0x8a94a3, 0x2a211b, 0.5), ground, rack);

  // The bar, with four plates waiting at each end
  const bar = new Group(), chrome = steel(0xb9c2cc, 0.22); scene.add(bar);
  const rod = (radius, length, x, material = chrome) => { const mesh = new Mesh(new CylinderGeometry(radius, radius, length, 48).rotateZ(Math.PI / 2), material); mesh.position.x = x; mesh.castShadow = true; bar.add(mesh); };
  rod(0.145, 13.2, 0, steel(0x9aa4af, 0.42)); for (const s of [1, -1]) { rod(0.36, 0.34, s * 6.65); rod(0.24, 4.6, s * 9.05); }
  const kinds = [{ thick: 0.27, weight: "20 KG" }, { thick: 0.27, weight: "20 KG", color: 0x23272c }, { thick: 0.24, weight: "20 KG", color: 0x6d757e, ink: "#15181b" }, { thick: 0.2, weight: "15 KG", size: 0.82, color: 0xe4e1da, ink: "#17191c" }];
  let plates = [], worn = null, waiting = 0;
  const load = (name, tint) => {
    worn = name; const old = plates; for (const p of old) { p.group.removeFromParent(); p.group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); } plates = []; let x = 7.14;
    kinds.forEach((kind, i) => { const deep = 2.25 * kind.thick; x += i ? deep / 2 + 0.03 : 0; for (const s of [1, -1]) { const group = plate({ color: new Color(tint), ink: "#fff", ...kind, name: name.toUpperCase(), font: "Archivo" }); const before = old.find((p) => p.i === i && p.s === s); plates.push({ group, i, s, home: s * x, turn: [0, -0.5, 0.35, -0.2][i], at: before?.at ?? 1, speed: 0 }); bar.add(group); } x += deep / 2; });
  };
  load(gym, color);
  const dust = specks(90, color, { size: 40, wide: 26, speed: 1.6 }), smoke = puff(); dust.position.x = 7; smoke.material.uniforms.centre.value.set(0, 0, 0); smoke.material.uniforms.spread.value = 7.6; scene.add(dust, smoke);

  // Where the camera stands at each stop: from, towards. Wide screens, then tall ones.
  const wide = [[[17.5, 3.1, 10.5], [5.7, 2.75, 0]], [[14.6, 2.3, 7.6], [4.6, 2.3, -1.2]], [[18.4, 4.4, 11.8], [6, 2.3, 0]], [[17, 3.4, 17], [2.4, 6.1, 0]]];
  const tall = [[[19, 4, 12.5], [8.3, 0.7, 0]], [[17, 3.2, 8.4], [8.3, 1, 0]], [[20.5, 5.2, 14.4], [8.7, -1.3, 0]], [[15.5, 2.6, 26], [2.5, 3.5, 0]]];
  let views = wide, want = 4, drop = 1, bounce = 0, hop = 0; const eye = new Vector3(), look = new Vector3(), a = new Vector3(), b = new Vector3(), lean = { x: 0, y: 0 };
  const api = {
    gl, scene, camera, set: (n) => (want = n), dress(name, tint, done) {
      // A new name is moulded once the typing stops; a new colour is only paint
      clearTimeout(waiting); if (name !== worn) waiting = setTimeout(() => { load(name, tint); done?.(); }, 350); for (const p of plates) if (!p.i) p.group.children[0].material.color.set(tint); edge.color.set(tint); side.color.set(tint); dust.material.uniforms.color.value.set(tint); },
    resize(w, h, px) { views = w / h > 0.95 ? wide : tall; camera.fov = w / h > 0.95 ? 32 : 40; dust.material.uniforms.scale.value = smoke.material.uniforms.scale.value = px / 900; },
    jump() { drop = 1; for (const p of plates) p.at = 0; bounce = hop = 0; },
    settle() { drop = 0; for (const p of plates) p.at = p.i < want ? 1 : 0; },
    draw(t, dt, at = 0, mouse = { x: 0, y: 0 }) {
      // Plates slide on one after another, from the inside out, and come off the other way
      for (const p of plates) {
        const on = p.i < want && drop <= 0.35, inner = plates.find((q) => q.s === p.s && q.i === p.i - 1), outer = plates.find((q) => q.s === p.s && q.i === p.i + 1), go = on ? !inner || inner.at > 0.55 : !outer || outer.at < 0.6, was = p.at;
        if (go) p.at = clamp(p.at + (on ? dt : -dt) * (on ? 2.1 : 2.8)); if (was < 1 && p.at === 1) { bounce = 1; smoke.material.uniforms.age.value = 0.4; }
        const k = 1 - (1 - p.at) ** 2.6; p.group.visible = p.at > 0.002; p.group.position.set(p.home + p.s * (1 - k) * 9, (1 - k) * 1.4, (1 - k) * -1.5); p.group.rotation.x = p.turn - (1 - k) * 7;
      }
      drop = Math.max(0, drop - dt * 1.15); bounce *= Math.exp(-dt * 5); hop = mix(hop, smooth(at - 2), 1 - Math.exp(-dt * 5));
      bar.position.y = 2.25 + (1 - (1 - drop) ** 0.5) * 5 + Math.sin(t * 34) * bounce * 0.035 + hop * (5.4 + Math.sin(t * 1.6) * 0.12); bar.rotation.z = Math.sin(t * 29) * bounce * 0.006 + hop * Math.sin(t * 1.1) * 0.012;
      const i = Math.min(views.length - 2, Math.floor(at)), k = at - i; eye.fromArray(views[i][0]).lerp(a.fromArray(views[i + 1][0]), k); look.fromArray(views[i][1]).lerp(b.fromArray(views[i + 1][1]), k);
      lean.x = mix(lean.x, mouse.x, 1 - Math.exp(-dt * 3)); lean.y = mix(lean.y, mouse.y, 1 - Math.exp(-dt * 3)); eye.x += lean.x * 0.9 + Math.sin(t * 0.3) * 0.25; eye.y += lean.y * 0.6; eye.z -= lean.x * 1.1;
      camera.position.copy(eye); camera.lookAt(look); dust.material.uniforms.time.value = t; smoke.material.uniforms.age.value += dt; gl.render(scene, camera);
    },
  };
  return api;
}

export async function start() {
  await document.fonts.load("700 40px Archivo", "AZ");
  const canvas = document.getElementById("scene"), chosen = document.getElementById("chosen"), root = document.documentElement; let world, show;
  dress(({ gym, color }) => { world?.dress(gym, color, () => show?.redraw()); show?.redraw(); start.look = [gym, color]; });
  const say = trial(); reveal();
  try { world = ironScene(canvas, { gym: start.look[0], color: start.look[1] }); } catch { root.classList.add("no3d"); }
  choose(document.getElementById("plans"), (i, button, first) => {
    world?.set(Math.min(4, i + 1)); show?.redraw(); if (!first) { chosen.textContent = button.dataset.plan; say(button.dataset.plan); }
  });
  if (!world) return; if (calm) world.settle(); else world.jump();
  const where = stops(), mouse = pointer(); let full = true;
  show = stage(canvas, world.gl, world.camera, { scene: world.scene, resize: world.resize, draw(t, dt) { const at = where(); if (full && at < 0.3) world.set(4); else if (at > 0.5 && full) { full = false; const buttons = [...document.querySelectorAll("#plans button")]; if (buttons.length) world.set(Math.min(4, buttons.findIndex((b) => b.getAttribute("aria-pressed") === "true") + 1)); } world.draw(t, dt, at, mouse); } });
  const cover = new IntersectionObserver((all) => { for (const e of all) covered.set(e.target, e.intersectionRatio > 0.001 && e.boundingClientRect.top <= 0 && e.boundingClientRect.bottom >= innerHeight); show.show(![...covered.values()].some(Boolean)); }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }), covered = new Map(); document.querySelectorAll(".cover").forEach((c) => cover.observe(c));
}
