// Iron: the page is one lift. Every longer plan puts another plate on the bar.
import { Color, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, Mesh, PerspectiveCamera, Scene, SpotLight, Vector3 } from "three";
import { floor, plate, puff, room } from "../gym.js";
import { clamp, launch, lens, mix, renderer, smooth, specks, steel, surroundings } from "./kit.js";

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

  // Where the camera stands: from, towards. The website uses the first
  const views = [[[17.5, 3.1, 10.5], [5.7, 2.75, 0]], [[14.6, 2.3, 7.6], [4.6, 2.3, -1.2]], [[18.4, 4.4, 11.8], [6, 2.3, 0]], [[17, 3.4, 17], [2.4, 6.1, 0]]];
  let back = 0, want = 4, bounce = 0, hop = 0; const eye = new Vector3(), look = new Vector3(), a = new Vector3(), b = new Vector3(), lean = { x: 0, y: 0 };
  const api = {
    gl, scene, camera, set: (n) => (want = n), dress(name, tint, done) {
      // A new name is moulded once the typing stops; a new colour is only paint
      clearTimeout(waiting); if (name !== worn) waiting = setTimeout(() => { load(name, tint); done?.(); }, 350); for (const p of plates) if (!p.i) p.group.children[0].material.color.set(tint); edge.color.set(tint); side.color.set(tint); dust.material.uniforms.color.value.set(tint); },
    resize(w, h, px) { camera.fov = lens(32, w, h); dust.material.uniforms.scale.value = smoke.material.uniforms.scale.value = px / 900; },
    enter() { for (const p of plates) p.at = 0; }, finish() { want = 4; for (const p of plates) p.at = 1; },
    tap() { want = 0; clearTimeout(back); back = setTimeout(() => (want = 4), 1100); },
    settle() { for (const p of plates) p.at = p.i < want ? 1 : 0; },
    draw(t, dt, at = 0, mouse = { x: 0, y: 0 }) {
      // Plates slide on one after another, from the inside out, and come off the other way
      for (const p of plates) {
        const on = p.i < want, inner = plates.find((q) => q.s === p.s && q.i === p.i - 1), outer = plates.find((q) => q.s === p.s && q.i === p.i + 1), go = on ? !inner || inner.at > 0.55 : !outer || outer.at < 0.6, was = p.at;
        if (go) p.at = clamp(p.at + (on ? dt : -dt) * (on ? 2.1 : 2.8)); if (was < 1 && p.at === 1) { bounce = 1; smoke.material.uniforms.age.value = 0.4; }
        const k = 1 - (1 - p.at) ** 2.6; p.group.visible = p.at > 0.002; p.group.position.set(p.home + p.s * (1 - k) * 9, (1 - k) * 1.4, (1 - k) * -1.5); p.group.rotation.x = p.turn - (1 - k) * 7;
      }
      bounce *= Math.exp(-dt * 5); hop = mix(hop, smooth(at - 2), 1 - Math.exp(-dt * 5));
      bar.position.y = 2.25 + Math.sin(t * 34) * bounce * 0.035 + hop * (5.4 + Math.sin(t * 1.6) * 0.12); bar.rotation.z = Math.sin(t * 29) * bounce * 0.006 + hop * Math.sin(t * 1.1) * 0.012;
      const i = Math.min(views.length - 2, Math.floor(at)), k = at - i; eye.fromArray(views[i][0]).lerp(a.fromArray(views[i + 1][0]), k); look.fromArray(views[i][1]).lerp(b.fromArray(views[i + 1][1]), k);
      lean.x = mix(lean.x, mouse.x, 1 - Math.exp(-dt * 3)); lean.y = mix(lean.y, mouse.y, 1 - Math.exp(-dt * 3)); eye.x += lean.x * 0.9 + Math.sin(t * 0.3) * 0.25; eye.y += lean.y * 0.6; eye.z -= lean.x * 1.1;
      camera.position.copy(eye); camera.lookAt(look); dust.material.uniforms.time.value = t; smoke.material.uniforms.age.value += dt; gl.render(scene, camera);
    },
  };
  return api;
}

export const start = () => launch(ironScene, { font: "700 40px Archivo" });
