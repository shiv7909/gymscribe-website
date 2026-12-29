// Pictures for the samples' photo walls, drawn from the same equipment, so no real gym's photos are used.
import { Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, SpotLight, Vector3 } from "three";
import { floor, kettlebell, plate, room } from "../gym.js";
import { ironScene } from "./iron.js";
import { pulseScene } from "./pulse.js";
import { bloomScene } from "./bloom.js";
import { titanScene } from "./titan.js";
import { ropeScene } from "./rope.js";
import { bellScene } from "./bell.js";
import { plateScene } from "./plate.js";
import { steelScene } from "./steel.js";
import { ball, dumbbell, gloss, mat, renderer, surroundings } from "./kit.js";

const shoot = (gl, scene, camera, w, h, quality = 0.8) => { gl.setPixelRatio(1); gl.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); gl.render(scene, camera); return gl.domElement.toDataURL("image/webp", quality); };
const matte = (color, roughness = 0.6) => new MeshStandardMaterial({ color, roughness });
function set({ back, ground, exposure = 1, env = 0.5, sun = 0xffffff, power = 3, from = [6, 10, 6], edge, fov = 30, eye, look, fog = [14, 44] }) {
  const gl = renderer(document.createElement("canvas"), { preserveDrawingBuffer: true }), scene = new Scene(), camera = new PerspectiveCamera(fov, 1, 0.1, 100); gl.toneMappingExposure = exposure;
  scene.background = new Color(back); scene.fog = new Fog(back, ...fog); surroundings(gl, scene, env);
  const key = new DirectionalLight(sun, power); key.position.set(...from); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = 0.04; Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 }); scene.add(key, new HemisphereLight(0xffffff, ground ?? 0x333333, 0.5));
  if (edge) { const rim = new SpotLight(edge, 900, 50, 0.8, 0.9); rim.position.set(-6, 7, -10); scene.add(rim, rim.target); }
  if (ground) { const mesh = new Mesh(new PlaneGeometry(120, 120), matte(ground, 0.75)); mesh.rotation.x = -Math.PI / 2; mesh.receiveShadow = true; scene.add(mesh); } else scene.add(floor());
  camera.position.set(...eye); camera.lookAt(new Vector3(...look)); return { gl, scene, camera, put(o, x, y, z, ry = 0, rx = 0, rz = 0) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); scene.add(o); return o; } };
}
const dark = { back: 0x17191c, exposure: 1.1, env: 0.3, sun: 0xfff0dd, power: 3.4, edge: 0xff6a2b };
const light = { back: 0xe6ebf3, ground: 0xdfe5ee, exposure: 0.95, env: 0.6, power: 2.6, fov: 28 };
const dawn = { back: 0xf6cdbf, ground: 0xf0bfb0, exposure: 0.95, env: 0.5, sun: 0xffe2c0, power: 3, from: [-7, 7, 5], fov: 28 };

const views = {
  "iron-hero": () => { const w = ironScene(document.createElement("canvas"), { gl: { preserveDrawingBuffer: true } }); w.resize(1600, 1000, 1000); w.settle(); w.camera.aspect = 1.6; w.gl.setSize(1600, 1000, false); w.camera.updateProjectionMatrix(); w.draw(1, 0); return w.gl.domElement.toDataURL("image/webp", 0.8); },
  "iron-1": () => { const v = set({ ...dark, eye: [-9, 2.4, 11], look: [0, 2.6, -2] }); const rack = room(); rack.position.set(0, 0, -4); v.scene.add(rack); for (const [x, c] of [[-5, 0xff6a2b], [-4.35, 0x23272c], [3, 0x6d757e]]) v.put(plate({ color: c, weight: "20 KG", name: "STRONG" }), x, 2.25, 1.5); return shoot(v.gl, v.scene, v.camera, 1200, 900); },
  "iron-2": () => { const v = set({ ...dark, eye: [5.2, 2.7, 4.6], look: [0, 2.3, 0.5], fov: 34 }); v.put(plate({ color: 0xe4e1da, ink: "#17191c", weight: "15 KG", name: "STRONG" }), 0.3, 2.25, 0, 0, 0.4); v.put(plate({ color: 0xff6a2b, name: "STRONG" }), -0.5, 2.25, 0); v.put(plate({ color: 0x23272c, name: "STRONG" }), -1.2, 2.25, 0); return shoot(v.gl, v.scene, v.camera, 900, 1200); },
  "iron-3": () => { const v = set({ ...dark, eye: [-5.5, 2.6, 8], look: [0.6, 1.1, 0] }); for (let i = 0; i < 6; i++) v.put(kettlebell(0.8 + i * 0.08), -3.6 + i * 2.1, 0, -i * 0.3, 0.3); return shoot(v.gl, v.scene, v.camera, 1200, 900); },
  "iron-4": () => { const v = set({ ...dark, eye: [5, 4.2, 8], look: [0, 0.4, 0] }); const m = matte(0x24282d, 0.5); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) v.put(dumbbell(i === 2 && j === 1 ? matte(0xff6a2b, 0.5) : m, 0.95), -5 + i * 2.9 + j * 0.3, 0.55, 1.6 - j * 1.9, 0.25); return shoot(v.gl, v.scene, v.camera, 1200, 900); },
  "pulse-hero": () => { const w = pulseScene(document.createElement("canvas"), { gl: { preserveDrawingBuffer: true } }); w.gl.setSize(1600, 1000, false); w.camera.aspect = 1.6; w.resize(1600, 1000); w.camera.updateProjectionMatrix(); w.settle(); w.scene.background = new Color(0xe9eef6); w.draw(1, 0); return w.gl.domElement.toDataURL("image/webp", 0.82); },
  "pulse-1": () => { const v = set({ ...light, eye: [-6, 4.4, 11], look: [0, 0.9, 0] }); [0x3a45ff, 0xff7452, 0x12b886, 0xffc63d, 0x1b2333].forEach((c, i) => v.put(kettlebell(0.95, gloss(c)), -4.6 + i * 2.35, 0, Math.sin(i) * 0.6, 0.4)); return shoot(v.gl, v.scene, v.camera, 1200, 900); },
  "pulse-2": () => { const v = set({ ...light, eye: [4, 6.5, 8], look: [0, 0.6, 0] }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) v.put(dumbbell(gloss([0x3a45ff, 0x1b2333, 0xff7452, 0x1b2333][(i + j) % 4]), 0.9), -5 + i * 3.3, 0.55, 3 - j * 2, 0.5); return shoot(v.gl, v.scene, v.camera, 900, 1200); },
  "pulse-3": () => { const v = set({ ...light, eye: [0, 3, 12], look: [0, 1.6, 0] }); v.put(ball(gloss(0x3a45ff, { roughness: 0.4 }), 1.9), -2.3, 1.9, 0); v.put(ball(gloss(0xff7452, { roughness: 0.4 }), 1.35), 1.4, 1.35, 1); v.put(ball(gloss(0x12b886, { roughness: 0.4 }), 1), 3.7, 1, -0.4); v.put(dumbbell(gloss(0x1b2333), 0.8), 3.8, 0.45, 2.2, 0.6); return shoot(v.gl, v.scene, v.camera, 1200, 900); },
  "bloom-hero": () => { const w = bloomScene(document.createElement("canvas"), { gl: { preserveDrawingBuffer: true } }); w.gl.setSize(1600, 1000, false); w.camera.aspect = 1.6; w.resize(1600, 1000, 1000); w.camera.updateProjectionMatrix(); w.settle(0.55); w.scene.background = new Color(0x6a2a5c); w.draw(1, 0); return w.gl.domElement.toDataURL("image/webp", 0.82); },
  "bloom-1": () => { const v = set({ ...dawn, eye: [-5, 3.6, 10.5], look: [0.2, 1, 0] }); [0xb23a6e, 0xf07f6a, 0x7b4bb0, 0xf6b454].forEach((c, i) => v.put(mat(matte(c, 0.8), 3), -3.2 + i * 1.5, 0.75, 0, 0.5)); v.put(mat(matte(0x3a9188, 0.8), 3), -1.7, 1.95, 0, 0.5); return shoot(v.gl, v.scene, v.camera, 1200, 900); },
  "bloom-2": () => { const v = set({ ...dawn, eye: [5, 3.2, 10], look: [0, 2, 0], fov: 34 }); v.put(ball(gloss(0xb23a6e, { roughness: 0.5, clearcoat: 0.3 }), 2.2), -0.6, 2.2, -0.6); v.put(mat(matte(0xf6b454, 0.8), 3), 2.2, 0.75, 1.8, 0.9); v.put(dumbbell(gloss(0x7b4bb0, { roughness: 0.5 }), 0.55), -1.4, 0.32, 2.6, 0.5); return shoot(v.gl, v.scene, v.camera, 900, 1200); },
  "bloom-3": () => { const v = set({ ...dawn, eye: [-3, 4.6, 9], look: [0, 0.2, 0] }); const g = new Group(); [0xb23a6e, 0xf07f6a, 0x7b4bb0].forEach((c, i) => { for (const s of [0, 1]) { const d = dumbbell(gloss(c, { roughness: 0.45 }), 0.75 - i * 0.08); d.position.set(-3 + i * 3 + s * 0.3, 0.45 - i * 0.04, s * 1.5 - 0.4); d.rotation.y = 0.5; g.add(d); } }); v.scene.add(g); return shoot(v.gl, v.scene, v.camera, 1200, 900); },
};
// The newer templates: the hero and three photos of each, all from its own scene. `set` moves things first; `cam` is [from, towards, lens].
const take = (make, { at = 0, gym = "Strong", set, cam, w = 1200, h = 900 } = {}) => () => {
  const world = make(document.createElement("canvas"), { gym, gl: { preserveDrawingBuffer: true } }); world.gl.setPixelRatio(1); world.gl.setSize(w, h, false); world.camera.aspect = w / h; world.resize(w, h); world.camera.updateProjectionMatrix(); set?.(world);
  if (cam) { world.camera.lookAt = () => {}; const real = Object.getPrototypeOf(Object.getPrototypeOf(world.camera)).lookAt, render = world.gl.render.bind(world.gl); world.gl.render = (s, c) => { c.position.set(...cam[0]); real.call(c, ...cam[1]); c.fov = cam[2]; c.updateProjectionMatrix(); render(s, c); }; }
  for (let i = 0; i < 60; i++) world.draw(3 + i * 0.05, 0.05, at); return world.gl.domElement.toDataURL("image/webp", 0.8);
};
const hero = { w: 1600, h: 1000 }, year = (w) => w.plan({ i: 3, name: "12 months", months: 12, price: "₹12,000" });
Object.assign(views, {
  "titan-hero": take(titanScene, { ...hero, cam: [[-1, 4.2, 15], [0, 4.2, 0], 32] }), "titan-1": take(titanScene, { cam: [[-5, 3.4, 11], [0, 4.2, 0], 34] }), "titan-2": take(titanScene, { at: 2, set: year, w: 900, h: 1200, cam: [[9, 5.4, 9], [13, 4.8, 0], 34] }), "titan-3": take(titanScene, { at: 2, set: year, cam: [[21, 4.6, 10], [26, 4.8, 0], 34] }),
  "rope-hero": take(ropeScene, { ...hero, set: (w) => w.shake(true) }), "rope-1": take(ropeScene, { cam: [[-5, 2.4, 3], [0, 0.6, -5], 40] }), "rope-2": take(ropeScene, { set: (w) => w.shake(true), w: 900, h: 1200, cam: [[2.6, 2, 4], [-0.4, 0.8, -8], 44] }), "rope-3": take(ropeScene, { set: (w) => w.shake(true), cam: [[8, 2.2, -1], [0, 0.8, -4], 40] }),
  "steel-hero": take(steelScene, { ...hero, gym: "Strong Gym", cam: [[-4.6, 3.2, 14.5], [-3.6, 2.3, 0], 32] }), "steel-1": take(steelScene, { cam: [[-5, 2.2, 7], [0.4, 1.4, 0], 34] }), "steel-2": take(steelScene, { w: 900, h: 1200, cam: [[-6.5, 2.2, 7.2], [-1.6, 1.5, 1.2], 30] }), "steel-3": take(steelScene, { cam: [[1, 5.5, 9], [0, 1, 0], 32] }),
  "plate-hero": take(plateScene, { ...hero, gym: "Strong Gym", cam: [[-1.6, 3, 14], [0, 2.5, 0], 32] }), "plate-1": take(plateScene, { gym: "Strong Gym", cam: [[-6, 2.6, 8.5], [0.2, 2.1, 0], 34] }), "plate-2": take(plateScene, { gym: "Strong Gym", w: 900, h: 1200, cam: [[1.6, 2.8, 8.5], [0.4, 2.4, 0], 36] }), "plate-3": take(plateScene, { gym: "Strong Gym", cam: [[6.5, 1.6, 8], [1, 2.1, -1], 34] }),
  "bell-hero": take(bellScene, { ...hero, cam: [[-1, 3.2, 14], [0.2, 2.1, 0], 32] }), "bell-1": take(bellScene, { cam: [[-6, 2.2, 7.5], [0.4, 1.5, 0], 34] }), "bell-2": take(bellScene, { w: 900, h: 1200, cam: [[1, 2.6, 8], [0.2, 1.9, 0], 34] }), "bell-3": take(bellScene, { cam: [[5, 4.6, 8], [0, 1.1, 0], 34] }),
});
window.names = Object.keys(views); window.still = async (name) => { await Promise.all(["700 40px Archivo", "40px \"League Gothic\"", "italic 700 40px Kanit"].map((f) => document.fonts.load(f))); return views[name](); };
