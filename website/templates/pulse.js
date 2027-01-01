// Pulse: bright, weightless equipment that drifts about, bumps, and moves out of the way of a finger.
import { Color, DirectionalLight, HemisphereLight, Mesh, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShadowMaterial, Vector3 } from "three";
import { kettlebell, plate } from "../gym.js";
import { ball, dumbbell, gloss, launch, lens, renderer, surroundings } from "./kit.js";

const DEEP = 0x1b2333;
export function pulseScene(canvas, { color = "#3a45ff", gl: options } = {}) {
  const gl = renderer(canvas, options), scene = new Scene(), camera = new PerspectiveCamera(28, 1, 0.1, 80); camera.position.set(0, 0, 26); scene.background = new Color(0xe9eef6); gl.toneMappingExposure = 0.86; surroundings(gl, scene, 0.42);
  const key = new DirectionalLight(0xffffff, 2.6); key.position.set(-6, 11, 12); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 9; key.shadow.normalBias = 0.05; Object.assign(key.shadow.camera, { left: -17, right: 17, top: 12, bottom: -12, near: 1, far: 50 });
  const wall = new Mesh(new PlaneGeometry(80, 50), new ShadowMaterial({ color: 0x20305c, opacity: 0.16 })); wall.position.z = -4; wall.receiveShadow = true; scene.add(key, new HemisphereLight(0xffffff, 0xc4d0ea, 0.9), wall);

  const main = gloss(color), coral = gloss(0xff5a30), mint = gloss(0x07a06f), sun = gloss(0xffb412), ink = gloss(DEEP);
  const centred = (thing, y, size = 1) => { thing.children.forEach((c) => (c.position.y -= y)); thing.scale.setScalar(size); return thing; };
  const bell = (m, s) => centred(kettlebell(1, m), 1.25, s), disc = (m, s) => { const p = plate({ weight: "", hub: true }); p.children[0].material = m; p.scale.setScalar(s); return p; };
  // Each thing: its shape, its size, and where it likes to be, in halves of the picture from the middle
  const things = [
    [bell(main, 1.18), 1.75, [-0.03, 0.02]], [dumbbell(coral, 1.05), 1.55, [0.6, 0.5]], [disc(ink, 0.72), 1.5, [-0.55, 0.62]], [ball(sun, 1.25), 1.25, [0.64, -0.3]],
    [bell(mint, 0.72), 1.1, [0.01, 0.8]], [dumbbell(ink, 0.8), 1.2, [-0.48, -0.62]], [ball(coral, 0.62), 0.62, [-0.34, 0.24]], [disc(main, 0.42), 0.95, [0.89, 0.1]],
    [dumbbell(sun, 0.6), 0.9, [0.15, -0.6]], [ball(mint, 0.42), 0.42, [-0.76, 0.14]], [bell(ink, 0.5), 0.75, [-1.01, 0.86]], [ball(main, 0.34), 0.34, [0.36, 0.28]],
  ].map(([mesh, r, home], i) => { mesh.traverse((o) => (o.castShadow = true)); mesh.rotation.set(i * 1.3, i * 0.9, i * 0.5); scene.add(mesh); return { mesh, r, home, at: new Vector3(((i * 7) % 11) - 5, 14 + i * 1.5, 0), v: new Vector3(), spin: new Vector3(Math.sin(i) * 0.3, Math.cos(i * 2) * 0.35, Math.sin(i * 3) * 0.25) }; });
  let half = [10, 6], lastScroll = 0; const to = new Vector3(), d = new Vector3(), finger = new Vector3(), was = new Vector3(), turn = new Quaternion(), axis = new Vector3();
  const step = (dt, t, mouse) => {
    const jump = scrollY - lastScroll; lastScroll = scrollY;
    if (mouse?.on) { const r = canvas.getBoundingClientRect(); finger.set((((mouse.px - r.left) / r.width) * 2 - 1) * half[0], (1 - ((mouse.py - r.top) / r.height) * 2) * half[1], 0); } else finger.set(999, 999, 0);
    const fast = was.distanceTo(finger) < 8 ? was.distanceTo(finger) / Math.max(dt, 0.008) : 0; was.copy(finger);
    things.forEach((o, i) => {
      to.set(o.home[0] * half[0] + Math.sin(t * 0.5 + i * 2) * 0.35, o.home[1] * half[1] * 0.86 + Math.cos(t * 0.42 + i * 1.7) * 0.35, 0);
      o.v.addScaledVector(d.subVectors(to, o.at), dt * 5.5); o.v.y += Math.max(-60, Math.min(60, jump)) * 0.02; o.v.multiplyScalar(Math.exp(-dt * 2.1));
      d.subVectors(o.at, finger); d.z = 0; const far = d.length(), reach = o.r + 1.1; if (far < reach) { const push = (reach - far) * (26 + Math.min(fast, 40) * 1.6); o.v.addScaledVector(d.normalize(), push * dt); o.spin.x += d.y * push * dt * 0.35; o.spin.y -= d.x * push * dt * 0.35; }
    });
    for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) { const a = things[i], b = things[j]; d.subVectors(b.at, a.at); const gap = a.r + b.r + 0.12 - d.length(); if (gap <= 0) continue; d.normalize(); const share = b.r / (a.r + b.r); a.at.addScaledVector(d, -gap * share * 0.35); b.at.addScaledVector(d, gap * (1 - share) * 0.35); const hit = a.v.dot(d) - b.v.dot(d); if (hit > 0) { a.v.addScaledVector(d, -hit * share * 1.5); b.v.addScaledVector(d, hit * (1 - share) * 1.5); a.spin.z += hit * 0.05; b.spin.z -= hit * 0.05; } }
    for (const o of things) { o.at.addScaledVector(o.v, dt); o.mesh.position.copy(o.at); o.spin.multiplyScalar(Math.exp(-dt * 0.5)); axis.copy(o.spin); const speed = axis.length() + 0.12; if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0); o.mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.normalize(), speed * dt)); }
  };
  return {
    gl, scene, camera, dress: (_, tint) => main.color.set(tint),
    resize(w, h) { camera.fov = lens(28, w, h); const y = Math.tan((camera.fov * Math.PI) / 360) * 26; half = [y * (w / h), y]; },
    tap() { things.forEach((o, i) => { o.v.x += Math.sin(i * 2.1) * 9; o.v.y += 7 + (i % 4) * 2; o.spin.x += 2; }); },
    settle() { for (let i = 0; i < 400; i++) step(0.03, 1); }, draw(t, dt, at, mouse) { if (dt >= 1) this.settle(); else if (dt) step(dt, t, mouse); gl.render(scene, camera); },
  };
}
export const start = () => launch(pulseScene, { extra: { calm: (world) => world.settle() } });
