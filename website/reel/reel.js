// Draws any moment of the reel: window.frame(seconds) returns a JPEG. Same time in, same picture out.
import {
  AmbientLight, CanvasTexture, Color, DepthTexture, DirectionalLight, ExtrudeGeometry, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  OrthographicCamera, PCFShadowMap, PlaneGeometry, Scene, ShaderMaterial, Shape, ShapeGeometry, SRGBColorSpace, UnsignedIntType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { captions, END, messages, notes, paid, phoneUp, rows, screens, speech, tags, tap } from "./cues.js";
import { barbell, buildWorld, cast, face, person, poses, strike } from "./world.js";

const W = 1080, H = 1920, WHITE = "#fff", INK = "#18222e", BLUE = "#1c69d4", GREEN = "#1f9d57";
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const swift = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2; };
const between = (t, a, b) => smooth((t - a) / (b - a));
const pop = (x) => { x = clamp(x); return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; }; // grows a little past full size
const track = (keys, t, ease = swift) => { let i = keys.findIndex((k) => k[0] > t); if (i < 0) return keys.at(-1).slice(1); if (!i) return keys[0].slice(1); const a = keys[i - 1], b = keys[i], k = ease((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, n) => v + (b[n + 1] - v) * k); };

// The signs in the street are painted with these, so they come first.
await Promise.all(["700 20px Lexend", "400 20px Lexend", "20px Kalam", "700 20px LexendRupee", "400 20px LexendRupee"].map((f) => document.fonts.load(f, "₹Aa")));
const pictures = Object.fromEntries(await Promise.all(["home", "members", "member", "renewals", "reports"].map(async (name) => { const image = new Image(); image.src = `/screens/${name}.jpg`; await image.decode(); return [name, image]; })));

const gl = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
gl.setSize(W, H, false); gl.setClearColor(0, 0);
gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap;
const scene = new Scene(), sky = new Color("#b9e0ea");
scene.fog = new Fog(sky, 75, 125);
const sun = new DirectionalLight("#fff0d2", 2.5);
sun.position.set(-9, 20, 15); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5;
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 70 });
const lights = [sun, new HemisphereLight("#ffffff", "#c9b18f", 1.75), new AmbientLight("#ffffff", 0.25)];
for (const light of lights) { light.layers.enable(1); scene.add(light); }
const NEAR = 1, FAR = 160, camera = new OrthographicCamera(-1, 1, 1, -1, NEAR, FAR);

// Soft dark in the corners: the scene's depth, then a look at what is close by and in the way.
const depth = new WebGLRenderTarget(W, H, { depthTexture: new DepthTexture(W, H, UnsignedIntType) });
const corners = new ShaderMaterial({
  uniforms: { map: { value: depth.depthTexture }, view: { value: new Vector2() } },
  vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }",
  fragmentShader: `uniform sampler2D map; uniform vec2 view; varying vec2 at;
    vec3 point(vec2 p) { return vec3((p - 0.5) * view, -texture2D(map, p).x * ${(FAR - NEAR).toFixed(1)}); }
    void main() {
      vec3 here = point(at); vec3 up = normalize(cross(dFdx(here), dFdy(here)));
      float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, dark = 0.0;
      for (int i = 0; i < 28; i++) { float k = (float(i) + 0.5) / 28.0, turn = spin + float(i) * 2.39996; vec3 to = point(at + vec2(cos(turn), sin(turn)) * sqrt(k) * 0.55 / view) - here; float d = dot(to, to); dark += max(0.0, dot(to, up) - 0.02) / (d + 0.02) * smoothstep(0.9, 0.0, d); }
      gl_FragColor = vec4(vec3(clamp(1.0 - dark / 28.0 * 1.5, 0.45, 1.0)), 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
const flat = new Scene(); flat.add(new Mesh(new PlaneGeometry(1, 1), corners)); flat.children[0].frustumCulled = false;

const world = buildWorld(scene);
const people = Object.fromEntries(Object.entries(cast).map(([name, o]) => [name, person(scene, o)]));
people.host = person(scene, cast.owner); people.host.book.visible = false;
people.lifter = person(scene, { skin: "#8f5a38", hair: "#191210", top: "#2f7f52", bottom: "#26303b", shorts: "#26303b", build: 1.2 });
people.lifter.g.position.set(-3.4, 0.1, -2.5); barbell(people.lifter.chest, 0, 0.62, -0.16);
people.runner = person(scene, { skin: "#c98d62", hair: "#2a1c16", top: "#34a0a4", bottom: "#26303b", build: 0.9, shoes: "#c4483c" }); people.runner.g.position.set(0.6, 0.33, -2.85);
people.walker = person(scene, { skin: "#a5683f", hair: "#191210", top: "#c4483c", bottom: "#4a4f63", shorts: "#4a4f63" }); people.walker.g.position.set(2.4, 0.33, -2.85);
people.puncher = person(scene, { skin: "#b97a50", hair: "#1d1512", top: "#7a62c9", bottom: "#26303b", build: 0.95 }); people.puncher.g.position.set(4.6, 0.08, -1.1); people.puncher.g.rotation.y = 0.9;
people.chaiwala = person(scene, { skin: "#a5683f", hair: "#d9d4cc", top: "#fbf3e4", bottom: "#5b6773", belly: true }); people.chaiwala.g.position.set(10.1, 0, 4.1); people.chaiwala.g.rotation.y = 0.1;

// The phone: a real thing in front of the camera, with a painted screen
const PX = 2.4, SW = 350, SH = 690, PW = 4.5, PH = (PW * SH) / SW;
const glass = Object.assign(document.createElement("canvas"), { width: SW * PX, height: SH * PX }), s = glass.getContext("2d");
const rounded = (w, h, r) => { const q = new Shape(), x = w / 2, y = h / 2; q.moveTo(-x + r, -y); q.lineTo(x - r, -y); q.quadraticCurveTo(x, -y, x, -y + r); q.lineTo(x, y - r); q.quadraticCurveTo(x, y, x - r, y); q.lineTo(-x + r, y); q.quadraticCurveTo(-x, y, -x, y - r); q.lineTo(-x, -y + r); q.quadraticCurveTo(-x, -y, -x + r, -y); return q; };
const phone = new Group(), shine = new CanvasTexture(glass); shine.colorSpace = SRGBColorSpace; shine.anisotropy = 16; scene.add(phone);
const body = new Mesh(new ExtrudeGeometry(rounded(PW + 0.3, PH + 0.3, 0.72), { depth: 0.32, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 14 }), new MeshLambertMaterial({ color: "#2a3441" }));
body.position.z = -0.4; phone.add(body);
const front = new ShapeGeometry(rounded(PW, PH, 0.56), 14), uv = front.attributes.uv, spot3 = front.attributes.position;
for (let i = 0; i < uv.count; i++) uv.setXY(i, spot3.getX(i) / PW + 0.5, spot3.getY(i) / PH + 0.5);
const pane = new Mesh(front, new MeshBasicMaterial({ map: shine, fog: false })); pane.position.z = 0.0; phone.add(pane);
for (const thing of [phone, people.host.g]) thing.traverse((o) => { o.layers.set(1); if (o.isMesh) o.castShadow = thing === people.host.g; if (o.material && thing === phone) o.material.fog = false; });

const row = { owner: -3.7, bro: -1.5, sir: 0.6, didi: 2.7, newbie: 4.8 };
const members = ["bro", "sir", "didi", "newbie"];
const gym = { bro: [-2.7, 0.5, 0.9, poses.curl], sir: [2, 2.9, 0.8, poses.stretch], didi: [2.7, 0.2, 0.8, poses.stretch], newbie: [-0.9, 3.1, 0.7, poses.curl] };
const FACE = Math.PI / 4; // towards the camera

// Camera: time, the point looked at, how many metres fit top to bottom, and the angle round.
const shots = [
  [0, 2.4, 3, 0.4, 31, 0.16], [1.7, 1.2, 2.4, 2.4, 20, 0], [2.4, -3.4, 1.85, 6.6, 6.4, 0], [3.8, -3.3, 1.8, 6.6, 6, 0.03],
  ...members.flatMap((name, i) => [[4.4 + i * 2, row[name], 1.75, 6.6, 5.6, i % 2 ? 0.07 : -0.07], [5.8 + i * 2, row[name], 1.7, 6.6, 5.1, i % 2 ? 0.03 : -0.03]]),
  [12.4, -3.7, 0.45, 6.6, 5.5, 0], [14.7, -3.7, 0.35, 6.6, 5, 0.04], [15.7, -1, 1.2, 0, 13, 0.05], [20, 0.6, 1.2, -0.4, 12.4, -0.05],
  [20.5, -0.4, 1.7, 0.1, 15, -0.04], [23.3, -0.2, 1.7, 0.1, 14, 0.04], [24, 0.6, 1.4, 0, 12, 0.05], [30, 1.6, 1.4, 0.6, 12, -0.06],
  [30.6, 1.5, 4.9, 6.4, 13, -0.03], [34.8, 1.5, 4.8, 6.4, 12.6, 0.03], [35.6, 0, 1.4, 0, 12, 0.06], [41, 1.4, 1.4, 0.4, 12, -0.04],
  [41.3, row.bro - 0.2, 1.6, 6.4, 6.6, -0.04], [42.15, row.bro, 1.6, 6.4, 6.4, -0.04], [42.5, row.sir - 0.2, 1.6, 6.4, 6.6, 0.03], [43.05, row.sir, 1.6, 6.4, 6.4, 0.03], [43.4, row.didi - 0.2, 1.6, 6.4, 6.6, -0.03], [43.95, row.didi, 1.6, 6.4, 6.4, -0.03], [44.3, row.newbie - 0.2, 1.6, 6.4, 6.6, 0.03], [45, row.newbie, 1.6, 6.4, 6.4, 0.03], [45.6, 6.4, 1.9, 4.6, 10.6, 0], [48, 6, 1.9, 4.2, 9.6, 0.05], [49, 5, 1.5, 3, 15, 0.1], [51, 2, 1.5, 2, 20, 0.12],
];
const look = new Vector3(), right = new Vector3(), up = new Vector3(), near = new Vector3();
let height = 10;
function aim(t) {
  const [x, y, z, h, turn] = track(shots, t); height = h;
  Object.assign(camera, { top: h / 2, bottom: -h / 2, left: (-h * W) / H / 2, right: (h * W) / H / 2 }); camera.updateProjectionMatrix();
  const angle = FACE + turn; look.set(x, y, z); camera.position.set(x + Math.sin(angle) * 50, y + 38, z + Math.cos(angle) * 50); camera.lookAt(look); camera.updateMatrixWorld();
  camera.matrixWorld.extractBasis(right, up, near);
}
/** 0 to 1: how far the phone has come up. */
const raised = (t) => { for (const [from, to] of phoneUp) if (t > from && t < to) return Math.min(pop((t - from) / 0.6), 1 - between(t, to - 0.3, to)); return 0; };

const talks = (who, t) => speech.some(([from, to, name]) => name === who && t > from + 0.1 && t < to - 0.35);
function act(t) {
  const { owner, host, lifter, runner, walker, puncher, chaiwala } = people;
  world.auto.position.set(((-20 + t * 6 + 40) % 80) - 40, -0.08, 13); world.auto2.position.set(((26 - t * 4.6 + 400) % 80) - 40, -0.08, 16.2); world.auto2.rotation.y = Math.PI;
  world.dog.scale.y = 0.6 + 0.03 * Math.sin(t * 2.4);
  strike(lifter, poses.squat(t)); strike(runner, poses.run(t)); strike(walker, poses.walk(t + 0.4, 6)); strike(puncher, poses.punch(t)); strike(chaiwala, poses.ask(t * 0.7));

  const seated = t > 45;
  owner.g.visible = t < 15.6 || t > 40.5; owner.g.position.set(seated ? 7.4 : row.owner, 0, seated ? 6.18 : 6.4); owner.g.rotation.y = seated ? 0.2 : FACE + 0.25;
  owner.book.visible = t < 15; owner.cup.visible = seated;
  if (seated) strike(owner, poses.sit(t));
  else if (t < 12) strike(owner, poses.idle(t), poses.ask(t), between(t, 2.1, 2.5) - between(t, 3.9, 4.4) * 0.6);
  else if (t < 20) strike(owner, poses.idle(t), poses.palm(t), between(t, 12.1, 12.7) - between(t, 14.8, 15.2));
  else strike(owner, poses.proud(t));

  members.forEach((name, i) => {
    const p = people[name], start = 4 + i * 2, act1 = { bro: poses.flex, sir: poses.watch, didi: poses.phone, newbie: poses.swear }[name];
    p.g.visible = true;
    const train = () => { const [x, z, turn, pose] = gym[name]; p.g.position.set(x, 0.08, z); p.g.rotation.y = turn; strike(p, pose(t + i)); };
    if (t < 2) { // everyone walks in from the right
      const k = between(t, 0, 1.75 + i * 0.05); p.g.position.set(row[name] + (1 - k) * 6, 0, 6.4 + (1 - k) * 0.8);
      p.g.rotation.y = -Math.PI / 2 + (FACE + Math.PI / 2) * between(t, 1.5, 2); strike(p, poses.walk(t + i * 0.3, 10), poses.idle(t + i), between(t, 1.4, 1.85));
    } else if (t < 15.5) {
      p.g.position.set(row[name], 0, 6.4); p.g.rotation.y = FACE;
      const gone = between(t, 12, 14.4); // off they go
      if (t > 12) { p.g.position.x += gone * 12; p.g.rotation.y = Math.PI / 2; strike(p, poses.walk(t + i)); p.g.visible = gone < 0.98; }
      else strike(p, poses.idle(t + i * 1.7), act1(t), between(t, start + 0.1, start + 0.5) - between(t, start + 1.8, start + 2.3));
    } else if (t < 30.2 || (t > 35 && t < 41)) train();
    else if (t < 35) { // their phones ring
      const ping = messages[i][0] + 0.15; p.g.position.set(row[name] - 0.3 + i * 0.05, 0, 6.6); p.g.rotation.y = FACE; strike(p, poses.idle(t + i), poses.phone(t), between(t, ping, ping + 0.3)); p.g.position.y = Math.max(0, Math.sin(clamp((t - ping) / 0.35) * Math.PI)) * 0.25;
    } else if (t < 45) {
      const back = paid[i]; p.g.position.set(row[name] - 0.2, 0, 6.4); p.g.rotation.y = FACE;
      strike(p, poses.phone(t), t < back + 1 ? poses.joy(t) : poses.proud(t), between(t, back - 0.1, back + 0.2));
    } else train();
  });

  // The phone and the owner beside it, held in front of the camera
  const k = raised(t); phone.visible = host.g.visible = k > 0;
  if (k) {
    phone.position.copy(look).addScaledVector(near, 14).addScaledVector(right, 0.35).addScaledVector(up, -0.75 - (1 - k) * 12 + 0.05 * Math.sin(t * 1.7));
    phone.quaternion.copy(camera.quaternion); phone.rotateY(0.13 * Math.sin(t * 0.9) - 0.05 + (1 - k) * 0.9); phone.rotateX(0.04 * Math.sin(t * 1.3)); phone.rotateZ(-0.012);
    host.g.position.copy(look).addScaledVector(near, 20).addScaledVector(right, -2.4 - (1 - k) * 2).addScaledVector(up, -6.7 - (1 - k) * 3); host.g.scale.setScalar(1.75); host.g.rotation.y = FACE + 0.12;
    const busy = notes.some(([from, to]) => t > from - 0.2 && t < to); strike(host, poses.explain(t), poses.point(t), busy ? 0.85 : 0.1);
  }
  for (const [name, p] of Object.entries(people)) face(p, t + name.length, talks(name, t) || (name === "host" && k > 0.9 && Math.sin(t * 2.3) > -0.4), name === "host" || (members.includes(name) && (t > paid[members.indexOf(name)] || (t > 15.5 && t < 30))) || (name === "owner" && t > 40));
}

// ---------------------------------------------------------------- drawing helpers
const page = Object.assign(document.createElement("canvas"), { width: W, height: H }), c = page.getContext("2d");
const small = Object.assign(document.createElement("canvas"), { width: W / 3, height: H / 3 }), sc = small.getContext("2d");
let d = c; // where the helpers draw
const font = (size, weight = 700) => { d.font = `${weight} ${size}px Lexend, LexendRupee, sans-serif`; };
const shape = (x, y, w, h, r, fill) => { d.beginPath(); d.roundRect(x, y, w, h, r); if (fill) { d.fillStyle = fill; d.fill(); } };
const text = (words, x, y, size, color, weight = 700, align = "left") => { font(size, weight); d.fillStyle = color; d.textAlign = align; d.textBaseline = "middle"; d.fillText(words, x, y); };
const shadow = (on) => { d.shadowColor = on ? "rgb(16 24 34 / .3)" : "transparent"; d.shadowBlur = on ? 34 : 0; d.shadowOffsetY = on ? 12 : 0; };
const tick = (x, y, size, color = WHITE) => { d.strokeStyle = color; d.lineWidth = size * 0.42; d.lineCap = d.lineJoin = "round"; d.beginPath(); d.moveTo(x - size, y); d.lineTo(x - size * 0.25, y + size * 0.7); d.lineTo(x + size, y - size * 0.75); d.stroke(); };
/** Draw something about a point, grown and faded in and out. */
function show(t, from, to, x, y, draw, fast = 0.28) {
  if (t < from || t > to) return;
  d.save(); d.globalAlpha *= Math.min(clamp((t - from) / 0.12), clamp((to - t) / 0.16)); d.translate(x, y); const size = pop((t - from) / fast); d.scale(size, size); draw(); d.restore();
}
const at = new Vector3();
const place = (v) => { v.project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; };
const over = (who, lift = 0.62) => { people[who].head.getWorldPosition(at); at.y += lift; return place(at); };

function logo(x, y, size, ink, blue) {
  d.save(); d.translate(x, y); d.scale(size / 76, size / 76); d.fillStyle = ink; d.fill(new Path2D("M64 2H0V74H64V52H50V60H14V16H64Z")); d.fillStyle = blue; d.fill(new Path2D("M32 24H40V34H62V24H70V34H76V42H70V52H62V42H40V52H32V42H26V34H32Z")); d.restore();
}
// ---------------------------------------------------------------- the phone's screen, in css pixels
function receipt(t) {
  shape(0, 0, SW, SH, 0, "#dfe5ec"); shadow(true); shape(16, 56, SW - 32, 580, 9, WHITE); shadow(false); shape(16, 56, SW - 32, 8, 0, BLUE);
  shape(36, 92, 58, 58, 13, INK); for (const [x, h] of [[45, 19], [52, 30], [73, 30], [80, 19]]) { d.fillStyle = "#f2b51d"; d.fillRect(x, 121 - h / 2, 5, h); } d.fillRect(45, 119, 40, 4);
  text("Receipt", SW - 36, 104, 14, "#667", 400, "right"); text("R-7F3A21C9", SW - 36, 126, 14, INK, 600, "right");
  text("Iron Temple Fitness", 36, 178, 22, INK); text("42 Example Street, Bengaluru", 36, 206, 14, "#556", 400);
  text("Received from", 36, 250, 14, "#667", 400); text("Aditya Rao", 36, 274, 20, INK, 600);
  d.fillStyle = "#d8dee5"; d.fillRect(36, 304, SW - 72, 1.5); text("6 Months", 36, 330, 17, INK, 600); text("₹5,400", SW - 36, 330, 17, INK, 600, "right"); d.fillRect(36, 356, SW - 72, 1.5);
  text("Paid", 36, 398, 23, INK); text("₹5,400", SW - 36, 398, 32, GREEN, 700, "right");
  const k = clamp((t - 36.3) / 0.7); d.save(); d.beginPath(); d.rect(180, 490, 140 * k, 90); d.clip(); d.font = "32px Kalam"; d.fillStyle = "#24438f"; d.textAlign = "left"; d.textBaseline = "middle"; d.fillText("R. Kumar", 186, 548); d.restore();
  d.fillStyle = "#d8dee5"; d.fillRect(180, 574, 134, 1.5); text("Authorized signature", 247, 592, 12, "#667", 400, "center");
}
function paint(t) {
  d = s; s.setTransform(PX, 0, 0, PX, 0, 0); shape(0, 0, SW, SH, 0, "#11181f");
  for (const [from, name, keys] of screens) {
    if (t < from - 0.05) continue; const k = from === 15 ? 1 : swift((t - from + 0.05) / 0.35); s.save(); s.translate((1 - k) * SW, 0);
    if (name === "receipt") receipt(t); else { const [y] = track(keys, t); s.drawImage(pictures[name], 0, y * PX, SW * PX, SH * PX, 0, 0, SW, SH); if (y > 8) s.drawImage(pictures[name], 0, 0, SW * PX, 60 * PX, 0, 0, SW, 60); }
    s.restore();
  }
  const [when, x, y] = tap, ring = clamp((t - when) / 0.35); if (ring > 0 && ring < 1) { s.beginPath(); s.arc(x, y - 330 + 0, 14 + ring * 40, 0, 7); s.fillStyle = `rgb(125 180 255 / ${0.5 * (1 - ring)})`; s.fill(); }
  d.beginPath(); d.arc(SW / 2, 17, 7, 0, 7); d.fillStyle = "#000"; d.fill(); d = c; shine.needsUpdate = true;
}
const onPhone = (x, y) => place(phone.localToWorld(at.set((x / SW - 0.5) * PW, (0.5 - y / SH) * PH, 0.02)));
function pointers(t) {
  if (raised(t) < 0.97) return;
  const now = screens.filter(([from]) => t >= from).at(-1), [scroll] = now[1] === "receipt" ? [0] : track(now[2], t);
  for (const [from, to, x, y, words, side] of notes) {
    if (t < from || t > to) continue; const [px, py] = onPhone(x, y - scroll), k = (t - from) % 0.9 / 0.9;
    d.strokeStyle = `rgb(242 181 29 / ${1 - k})`; d.lineWidth = 7; d.beginPath(); d.arc(px, py, 26 + k * 46, 0, 7); d.stroke();
    font(44); const w = d.measureText(words).width + 64;
    if (side) { show(t, from, to, px + 62, py, () => { shadow(true); d.beginPath(); d.moveTo(12, -18); d.lineTo(12, 18); d.lineTo(-18, 0); d.fillStyle = "#f2b51d"; d.fill(); shape(6, -44, w, 88, 26, "#f2b51d"); shadow(false); text(words, 6 + w / 2, 2, 44, INK, 700, "center"); }); continue; }
    const shift = Math.min(Math.max(px, w / 2 + 30), W - w / 2 - 30) - px;
    show(t, from, to, px, py - 40, () => { shadow(true); d.beginPath(); d.moveTo(-18, -20); d.lineTo(18, -20); d.lineTo(0, 12); d.fillStyle = "#f2b51d"; d.fill(); shape(shift - w / 2, -106, w, 88, 26, "#f2b51d"); shadow(false); text(words, shift, -60, 44, INK, 700, "center"); });
  }
}

// ---------------------------------------------------------------- words over the picture
function caption(t) {
  for (const [from, to, words] of captions) show(t, from, to, W / 2, 262, () => {
    font(60); const size = Math.min(60, (60 * 880) / d.measureText(words).width); font(size); const w = d.measureText(words).width + 92;
    shadow(true); shape(-w / 2, -60, w, 120, 32, BLUE); shadow(false); text(words, 0, 3, size, WHITE, 700, "center");
  });
}
function bubbles(t) {
  for (const [from, to, who, words] of speech) {
    if (t < from || t > to) continue;
    const [x, y] = over(who, who === "host" ? 1.05 : 0.62); font(54); const w = d.measureText(words).width + 80, shift = Math.min(Math.max(x, w / 2 + 40), W - w / 2 - 40) - x;
    show(t, from, to, x, y, () => { shadow(true); d.beginPath(); d.moveTo(-22, -26); d.lineTo(22, -26); d.lineTo(0, 16); d.fillStyle = WHITE; d.fill(); shape(shift - w / 2, -134, w, 112, 34, WHITE); shadow(false); text(words, shift, -76, 54, INK, 700, "center"); });
  }
  if (t > 41 && t < 45.1) members.forEach((name, i) => { const p = people[name].g.position; const [x, y] = place(at.set(p.x, 0, p.z)); show(t, paid[i] + 0.15, 45, x, y + 74, () => { shadow(true); shape(-124, -42, 248, 84, 42, GREEN); shadow(false); tick(-84, 0, 15); text("₹1,200", 24, 2, 42, WHITE, 700, "center"); }); });
}
/** Member tracking: a card over each person in the gym. */
function cards(t) {
  if (t < 20.2 || t > 23.7) return;
  [["lifter", "Imran", "Active", GREEN], ["bro", "Vikram", "3 din baaki", "#d98200"], ["runner", "Ananya", "Active", GREEN], ["didi", "Neha", "₹800 baaki", "#d98200"], ["newbie", "Arjun", "Aaj khatam", "#cf3b3b"], ["sir", "Rao sir", "2 din overdue", "#cf3b3b"]].forEach(([who, name, status, color], i) => {
    const [x, y] = over(who, 0.5); font(36); const w = Math.max(d.measureText(status).width, d.measureText(name).width) + 122;
    show(t, tags[i], 23.6, Math.min(Math.max(x, w / 2 + 16), W - w / 2 - 16), y, () => {
      shadow(true); shape(-w / 2, -136, w, 122, 26, WHITE); d.beginPath(); d.moveTo(-16, -18); d.lineTo(16, -18); d.lineTo(0, 6); d.fill(); shadow(false);
      d.beginPath(); d.arc(-w / 2 + 50, -75, 32, 0, 7); d.fillStyle = color; d.fill(); text(name[0], -w / 2 + 50, -73, 36, WHITE, 700, "center");
      text(name, -w / 2 + 94, -101, 36, INK, 700); text(status, -w / 2 + 94, -56, 34, color, 600);
    });
  });
}
function register(t) {
  if (t < 12.2 || t > 15.4) return; const rise = pop((t - 12.2) / 0.45), away = between(t, 14.9, 15.4);
  d.save(); d.translate(W / 2 + away * 900, 1320 + (1 - rise) * 900 - away * 500); d.rotate(-0.035 + away * 1.6);
  shadow(true); shape(-450, -290, 900, 660, 18, "#8f1f28"); shadow(false); shape(-425, -272, 865, 625, 10, "#fbfaf4");
  d.strokeStyle = "#b9d3ea"; d.lineWidth = 3; for (let i = 0; i < 5; i++) { d.beginPath(); d.moveTo(-425, -165 + i * 118); d.lineTo(440, -165 + i * 118); d.stroke(); } d.strokeStyle = "#e58a8a"; d.beginPath(); d.moveTo(-350, -272); d.lineTo(-350, 353); d.stroke();
  d.textAlign = "left"; d.textBaseline = "alphabetic"; d.font = "62px Kalam"; d.fillStyle = "#24438f"; d.fillText("December fees", -325, -195);
  [["Vikram", "kal dega, pakka??"], ["Rao sir", "salary ke baad??"], ["Neha", "800 baaki… ya 600?"], ["Arjun", "de diya?? pooch lo"]].forEach(([name, note], i) => {
    const k = clamp((t - rows[i]) / 0.4), y = -78 + i * 118; if (!k) return; d.save(); d.beginPath(); d.rect(-340, y - 80, 790 * k, 118); d.clip(); d.font = "58px Kalam"; d.fillStyle = "#24438f"; d.fillText(name, -325, y); d.fillStyle = "#b3202c"; d.fillText(note, -95, y); d.restore();
  });
  d.restore();
}
function whatsapp(t) {
  if (t < 30.3 || t > 35) return;
  messages.forEach(([from, title, words], i) => {
    if (t < from) return; const k = pop((t - from) / 0.4), out = between(t, 34.65 + i * 0.03, 34.95 + i * 0.03), x = (1 - k) * (i % 2 ? 1000 : -1000) + out * 1100, y = 372 + i * 158;
    shadow(true); shape(80 + x, y, 920, 140, 34, "#ffffff"); shadow(false); shape(104 + x, y + 24, 92, 92, 28, "#25b35f");
    d.beginPath(); d.arc(150 + x, y + 68, 27, 0, 7); d.lineWidth = 7; d.strokeStyle = WHITE; d.stroke(); d.beginPath(); d.moveTo(128 + x, y + 82); d.lineTo(121 + x, y + 101); d.lineTo(142 + x, y + 93); d.fillStyle = WHITE; d.fill(); tick(150 + x, y + 68, 11);
    text(title, 222 + x, y + 48, 44, INK, 700); text(words, 222 + x, y + 98, 35, "#56636f", 400); text("Sent", 920 + x, y + 48, 30, GREEN, 600, "right"); tick(950 + x, y + 47, 11, GREEN);
  });
  members.forEach((name, i) => { const k = clamp((t - messages[i][0] - 0.15) / 0.7); if (k <= 0 || k >= 1) return; const [x, y] = over(name, 0.1); d.strokeStyle = `rgb(37 179 95 / ${1 - k})`; d.lineWidth = 9; d.beginPath(); d.arc(x, y + 20, 60 + k * 90, 0, 7); d.stroke(); });
}
function card(t) {
  if (t < END) return; const k = between(t, END, END + 0.5);
  d.save(); d.beginPath(); d.arc(W / 2, H / 2, k * 1150, 0, 7); d.clip(); d.fillStyle = BLUE; d.fillRect(0, 0, W, H);
  show(t, END + 0.25, 99, W / 2, 560, () => logo(-115, -115, 230, WHITE, INK), 0.4);
  show(t, END + 0.4, 99, W / 2, 775, () => text("GymScribe", 0, 0, 128, WHITE, 700, "center"));
  ["Members", "Renewals", "Receipts", "Reports"].forEach((word, i) => show(t, END + 0.65 + i * 0.1, 99, W / 2 + (i % 2 ? 205 : -205), 930 + Math.floor(i / 2) * 118, () => { shape(-190, -46, 380, 92, 30, "#1757b0"); tick(-140, 0, 15); text(word, 24, 2, 44, WHITE, 600, "center"); }));
  show(t, END + 1.15, 99, W / 2, 1225, () => { shadow(true); shape(-345, -74, 690, 148, 74, WHITE); shadow(false); text("7 din free try karo", 0, 3, 62, BLUE, 700, "center"); });
  show(t, END + 1.4, 99, W / 2, 1380, () => text("gymscribe.in", 0, 0, 76, WHITE, 700, "center"));
  d.restore();
}

window.frame = (t) => {
  aim(t); act(t);
  // The street, then the corner shading over it
  camera.layers.set(0); scene.background = sky; gl.setRenderTarget(null); gl.render(scene, camera); c.drawImage(gl.domElement, 0, 0);
  gl.setRenderTarget(depth); gl.render(scene, camera); gl.setRenderTarget(null); corners.uniforms.view.value.set(camera.right * 2, camera.top * 2); gl.render(flat, camera);
  c.globalCompositeOperation = "multiply"; c.filter = "blur(2.5px)"; c.drawImage(gl.domElement, 0, 0); c.filter = "none"; c.globalCompositeOperation = "source-over";
  // Out of focus: the top and bottom like a miniature, or everything behind the phone
  const k = clamp(raised(t)), tilt = (1 - k) * between(height, 8, 13), soft = Math.max(k, tilt);
  if (soft > 0.02) {
    sc.globalCompositeOperation = "source-over"; sc.filter = `blur(${(k > tilt ? 3.2 : 2.4) * soft}px)`; const grow = k > tilt ? 8 : 0; sc.drawImage(page, -grow, -grow * 1.78, W / 3 + grow * 2, H / 3 + grow * 3.56); sc.filter = "none";
    if (k <= tilt) { const g = sc.createLinearGradient(0, 0, 0, H / 3); g.addColorStop(0, "#000"); g.addColorStop(0.3, "transparent"); g.addColorStop(0.66, "transparent"); g.addColorStop(1, "#000"); sc.globalCompositeOperation = "destination-in"; sc.fillStyle = g; sc.fillRect(0, 0, W / 3, H / 3); }
    c.globalAlpha = k > tilt ? clamp(k * 1.5) : 1; c.drawImage(small, 0, 0, W, H); c.globalAlpha = 1; sc.clearRect(0, 0, W / 3, H / 3);
    c.fillStyle = `rgb(16 26 38 / ${k * 0.32})`; c.fillRect(0, 0, W, H);
  }
  register(t);
  if (k > 0) { paint(t); camera.layers.set(1); scene.background = null; gl.render(scene, camera); shadow(true); c.drawImage(gl.domElement, 0, 0); shadow(false); pointers(t); }
  whatsapp(t); cards(t); bubbles(t); if (t < END) caption(t); card(t);
  return new Promise((done) => page.toBlob(done, "image/jpeg", 0.95));
};
window.save = async (t, name) => { await fetch(`/save/${name}`, { method: "POST", body: await window.frame(t) }); };
window.ready = true;
