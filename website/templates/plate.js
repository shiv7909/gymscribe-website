// Plate: weight plates with the gym's name moulded on them. Each longer plan rolls in one more.
import { Color } from "three";
import { plate } from "../gym.js";
import { launch, mix, route } from "./kit.js";
import { night, shown } from "./night.js";

const PLACES = [[0, 0, 1, { weight: "25 KG", thick: 0.3 }], [2.7, -1.5, 1, { weight: "20 KG", color: 0x25282c }], [-2.8, -1.7, 1, { weight: "20 KG", color: 0x767c83, ink: "#15181b" }], [4.9, -3.4, 0.84, { weight: "15 KG", color: 0xe4e1da, ink: "#17191c" }]];
export function plateScene(canvas, { gym = "", color = "#d42f26", gl: options } = {}) {
  const world = night(canvas, { dark: 0x1b1a19, color, options }), { gl, scene, camera } = world; let disks = [], worn, waiting = 0, tint = color, out = 4, height = 0, full = true, away = false, back = 0;
  const load = (name) => {
    worn = name; const old = disks; for (const d of old) { d.group.removeFromParent(); d.group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
    disks = PLACES.map(([x, z, size, kind], i) => { const group = plate({ color: new Color(tint), ink: "#fff", ...kind, size, name: name.toUpperCase(), font: "Archivo" }); group.rotation.order = "YXZ"; group.rotation.y = -Math.PI / 2 + [0.16, -0.1, 0.3, -0.22][i]; scene.add(group); return { group, i, x, z, r: 2.25 * size, at: old[i]?.at ?? 1 }; });
  };
  load(gym);
  const walk = route(camera, [[[-1.6, 3, 14], [0, 2.5, 0]], [[-3, 2.6, 12.5], [-4.4, 2.3, 0]], [[-1, 3, 15], [4.6, 2.5, 0]], [[-2, 3.6, 17], [-4.8, 2.8, 0]]], { fov: 32 });
  return {
    gl, scene, camera, resize(w, h, px) { height = px ?? h; return walk.size(w, h); }, plan: ({ i }) => (out = shown(i, PLACES.length)),
    // A new name is moulded once the typing stops; a new colour is only paint
    dress(name, next, done) { tint = next; world.tint(next); disks[0].group.children[0].material.color.set(next); clearTimeout(waiting); if (name !== worn) waiting = setTimeout(() => { load(name); done?.(); }, 350); },
    enter() { for (const d of disks) d.at = 0; }, finish() { away = false; for (const d of disks) d.at = 1; }, tap() { away = true; clearTimeout(back); back = setTimeout(() => (away = false), 900); },
    draw(t, dt, at = 0, mouse) {
      full = at < 0.6; for (const d of disks) { d.at = mix(d.at, !away && (full || d.i < out) ? 1 : 0, 1 - Math.exp(-dt * (2.6 - d.i * 0.25))); const off = (1 - d.at) * 15 * (d.i % 2 ? 1 : -1); d.group.visible = d.at > 0.01; d.group.position.set(d.x + off, d.r, d.z); d.group.rotation.x = (-off / d.r) + [0, 0.12, -0.1, 0.2][d.i] + (d.i ? 0 : (mouse?.x ?? 0) * 0.12); }
      walk.go(at, dt, t, mouse); world.tick(t, height); gl.render(scene, camera);
    },
  };
}
export const start = () => launch(plateScene, { font: "700 40px Archivo" });
