// What the 3D pictures share: the set-up, the equipment and the camera. A picture lives in the box at the top of the page.
import {
  ACESFilmicToneMapping, AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NormalBlending, PCFShadowMap, PMREMGenerator, Points, ShaderMaterial, Shape, SphereGeometry, Vector3, WebGLRenderer,
} from "three";
import { listen, no3d } from "./page.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const mix = (a, b, k) => a + (b - a) * k;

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
export function stage(canvas, gl, camera, { draw, resize, scene, finish }) {
  let began = performance.now(), sharp = Math.min(devicePixelRatio, 1.75), last = 0, slow = 0, going = false, shown = true, tired = false, held = false, rest = 0;
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    gl.setPixelRatio(Math.min(sharp, Math.max(1, Math.sqrt(1.6e6 / (w * h))))); // a big screen gets no more dots than a small laptop can draw
    gl.setSize(w, h, false); camera.aspect = w / h; resize?.(w, h, gl.domElement.height); camera.updateProjectionMatrix(); if (!going) draw(performance.now() / 1000, 0);
  };
  const frame = (now) => {
    if (!going) return; if (tired && !held && now > rest) { finish?.(); draw(now / 1000, 0); return void (going = false); }
    requestAnimationFrame(frame); const real = clamp((now - last) / 1000, 0, 0.25) /* the first frame can be dated before the start */, dt = Math.min(tired ? 0.1 : 0.05, real); last = now;
    // Too slow: fewer dots, then no shadows, and at last a still picture
    slow = mix(slow, real, 0.06); if (!tired && now - began > 2500 && slow > 0.034) { slow = 0; began = now - 1500; if (sharp > 1) { sharp = Math.max(1, sharp - 0.375); fit(); } else if (gl.shadowMap.enabled) { gl.shadowMap.enabled = false; scene?.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } else if (sharp > 0.7) { sharp = 0.7; fit(); } else { tired = true; going = held; finish?.(); } }
    draw(now / 1000, dt);
  };
  const go = () => { const on = shown && !document.hidden && !calm && (!tired || held); if (on && !going) { going = true; last = performance.now(); requestAnimationFrame(frame); } else if (!on) going = false; };
  new ResizeObserver(fit).observe(canvas); addEventListener("visibilitychange", go); fit(); go(); canvas.classList.add("on");
  new IntersectionObserver((all) => { shown = all.at(-1).isIntersecting; go(); }).observe(canvas);
  // A button someone holds must answer on every phone: a resting picture wakes for it, a still one shows the result
  const wake = (on) => { held = on; if (calm) draw(performance.now() / 1000, 1); else if (!on) rest = performance.now() + 1500; else go(); };
  return { wake, redraw: () => !going && draw(performance.now() / 1000, 1) };
}

export function pointer() {
  const p = { x: 0, y: 0, px: 0, py: 0, on: false, moved: 0 };
  addEventListener("pointermove", (e) => { p.px = e.clientX; p.py = e.clientY; p.x = (e.clientX / innerWidth) * 2 - 1; p.y = 1 - (e.clientY / innerHeight) * 2; p.on = true; p.moved = performance.now(); }, { passive: true });
  addEventListener("pointerdown", (e) => { p.px = e.clientX; p.py = e.clientY; p.x = (e.clientX / innerWidth) * 2 - 1; p.y = 1 - (e.clientY / innerHeight) * 2; p.on = true; p.moved = performance.now(); }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => (p.on = false)); return p;
}

// ------------------------------------------------------------------ the camera and the start
/** The pictures are composed for a box of 16 by 10. A narrower box sees as much from side to side. */
export const lens = (fov, w, h) => (Math.atan(Math.tan((fov * Math.PI) / 360) * Math.max(1, (1.6 * h) / w)) * 360) / Math.PI;
/** The camera's places, each [from, towards]. The website uses the first. The still pictures (stills.js) use the others too. */
export function route(camera, views, { fov = 32, sway = 0.6 } = {}) {
  const eye = new Vector3(), look = new Vector3(), a = new Vector3(), lean = { x: 0, y: 0 };
  return {
    look, size(w, h) { camera.fov = lens(fov, w, h); },
    go(at, dt, t, mouse) {
      const i = Math.min(views.length - 2, Math.floor(at)), k = at - i; eye.fromArray(views[i][0]).lerp(a.fromArray(views[i + 1][0]), k); look.fromArray(views[i][1]).lerp(a.fromArray(views[i + 1][1]), k);
      const ease = 1 - Math.exp(-dt * 3); lean.x = mix(lean.x, mouse?.x ?? 0, ease); lean.y = mix(lean.y, mouse?.y ?? 0, ease);
      camera.position.copy(eye); camera.position.x += lean.x * sway + Math.sin(t * 0.3) * sway * 0.25; camera.position.y += lean.y * sway * 0.6; camera.lookAt(look);
    },
  };
}
/** Starts a page with its 3D picture. Without 3D, the still picture under it stays. */
export async function launch(make, { font, extra } = {}) {
  const canvas = document.getElementById("scene"), look = {}; let world, show; const redraw = () => show?.redraw();
  listen((now) => { Object.assign(look, now); world?.dress(look.gym, look.color, redraw); redraw(); });
  if (font) await Promise.race([document.fonts.load(font, "AZaz"), new Promise((done) => setTimeout(done, 2500))]).catch(() => {});
  try { world = make(canvas, look); } catch { return no3d(); }
  // enter: how the picture starts, such as plates sliding onto the bar. finish: the same picture when that is over, for a phone too slow for it
  if (calm) extra?.calm?.(world); else world.enter?.();
  let at = 0; const mouse = pointer(), gone = () => { const box = canvas.getBoundingClientRect(); return clamp(-box.top / (box.height || 1)) * 0.35; }; // the camera moves on as the page is scrolled
  show = stage(canvas, world.gl, world.camera, { scene: world.scene, resize: world.resize, finish: world.finish, draw: (t, dt) => { at = calm ? 0 : mix(at, gone(), 1 - Math.exp(-dt * 6)); world.draw(t, dt, at, mouse); } });
  // A tap makes it move again
  let still = 0; if (!calm && world.tap) canvas.addEventListener("click", () => { clearTimeout(still); world.tap(); show.wake(true); still = setTimeout(() => show.wake(false), 2500); });
  extra?.after?.(world, canvas, show.wake);
}
/** Something that works while it is pressed. */
export function hold(el, change, wake) {
  const set = (on) => () => { if (on === el.classList.contains("held")) return; el.classList.toggle("held", on); change(on); wake(on); };
  el.addEventListener("pointerdown", set(true)); for (const e of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(e, set(false)); el.addEventListener("contextmenu", (e) => e.preventDefault());
}
