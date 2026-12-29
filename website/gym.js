// The 3D gym: a loaded barbell on a rubber floor, in chalk dust.
// Built into public/assets/scene.js with `npm run build:scene`.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight,
  Fog, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Points, RepeatWrapping, Scene, ShaderMaterial, SpotLight, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
  ACESFilmicToneMapping, WebGLRenderer, BoxGeometry, SplineCurve,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const HAZE = 0x1b232d;
const PLATE = 2.25; // plate radius; everything else is measured against it

export const texture = (w, h, draw) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  draw(canvas.getContext("2d"), w, h);
  const map = new CanvasTexture(canvas);
  map.anisotropy = 8;
  return map;
};

/** Words around the face of a plate, as they are moulded on real ones. */
const lettering = (weight, ink, name, font) => {
  const map = texture(1024, 1024, (c) => {
    c.translate(512, 512);
    c.fillStyle = ink;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const arc = (text, radius, middle, size, flip) => {
      c.font = `700 ${size}px ${font}, system-ui, sans-serif`;
      const widths = [...text].map((ch) => c.measureText(ch).width + size * 0.12);
      const total = widths.reduce((a, b) => a + b) / radius;
      let at = middle - (flip ? -1 : 1) * (total / 2);
      [...text].forEach((ch, i) => {
        const half = widths[i] / radius / 2;
        at += flip ? -half : half;
        c.save();
        c.rotate(at);
        c.translate(0, flip ? radius : -radius);
        c.fillText(ch, 0, 0);
        c.restore();
        at += flip ? -half : half;
      });
    };
    if (name) arc(name, 368, 0, Math.min(104, 1000 / Math.max(9, name.length)), false);
    arc(weight, 368, 0, 92, true);
  });
  map.colorSpace = SRGBColorSpace;
  return map;
};

const profile = (points) => points.map(([x, y]) => new Vector2(x * PLATE, y * PLATE));

/** One bumper plate, lying across the bar (its axis is x). */
export function plate({ color = 0x14181d, thick = 0.24, size = 1, weight = "20 KG", ink = "#e9eef5", hub = true, name = "GYMSCRIBE", font = "Lexend" } = {}) {
  const t = thick / 2;
  const group = new Group();
  const rubber = new MeshPhysicalMaterial({ color, roughness: 0.62, clearcoat: 0.18, clearcoatRoughness: 0.55, envMapIntensity: 0.75 });
  const inner = hub ? 0.13 : 0;
  const body = new Mesh(
    new LatheGeometry(profile([
      [inner, -t * 0.72], [0.4, -t * 0.72], [0.46, -t * 0.5], [0.83, -t * 0.5], [0.87, -t * 0.96], [0.9, -t], [0.965, -t], [0.99, -t * 0.88], [1, -t * 0.62],
      [1, t * 0.62], [0.99, t * 0.88], [0.965, t], [0.9, t], [0.87, t * 0.96], [0.83, t * 0.5], [0.46, t * 0.5], [0.4, t * 0.72], [inner, t * 0.72],
    ]), 128),
    rubber,
  );
  body.rotation.z = -Math.PI / 2;
  body.castShadow = body.receiveShadow = true;
  group.add(body);
  if (weight) {
    const face = new MeshStandardMaterial({ map: lettering(weight, ink, name, font), transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const side of [1, -1]) {
      const words = new Mesh(new CircleGeometry(PLATE * 0.9, 64), face);
      words.rotation.y = (side * Math.PI) / 2;
      words.position.x = side * PLATE * (t * 0.5 + 0.004);
      group.add(words);
    }
  }
  if (hub) {
    const steel = new MeshStandardMaterial({ color: 0xc9d1da, metalness: 1, roughness: 0.24 });
    const ring = new Mesh(new LatheGeometry(profile([[0.11, -t * 0.8], [0.27, -t * 0.8], [0.29, -t * 0.74], [0.29, t * 0.74], [0.27, t * 0.8], [0.11, t * 0.8]]), 64), steel);
    ring.rotation.z = -Math.PI / 2;
    group.add(ring);
  }
  group.scale.set(1, size, size);
  return group;
}

function barbell() {
  const group = new Group();
  const chrome = new MeshStandardMaterial({ color: 0xb9c2cc, metalness: 1, roughness: 0.22 });
  const grip = new MeshStandardMaterial({ color: 0x9aa4af, metalness: 1, roughness: 0.42 });
  grip.bumpMap = texture(64, 64, (c) => {
    c.fillStyle = "#777"; c.fillRect(0, 0, 64, 64);
    c.strokeStyle = "#111"; c.lineWidth = 7;
    for (let i = -64; i <= 128; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 64, 64); c.moveTo(i + 64, 0); c.lineTo(i, 64); c.stroke(); }
  });
  grip.bumpMap.wrapS = grip.bumpMap.wrapT = RepeatWrapping;
  grip.bumpMap.repeat.set(10, 110);
  grip.bumpScale = 1.4;
  const rod = (radius, length, x, material) => {
    const mesh = new Mesh(new CylinderGeometry(radius, radius, length, 48), material);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.x = x;
    mesh.castShadow = true;
    group.add(mesh);
  };
  rod(0.145, 13.2, 0, grip);
  for (const side of [1, -1]) {
    rod(0.36, 0.34, side * 6.65, chrome);
    rod(0.24, 3.9, side * 8.7, chrome);
    const blue = plate({ color: 0x1557b8, thick: 0.27 });
    blue.position.x = side * 7.15;
    const black = plate({ color: 0x15191e, thick: 0.22, weight: "15 KG" });
    black.position.x = side * 7.74;
    const small = plate({ color: 0x59636e, thick: 0.13, size: 0.5, weight: "5 KG" });
    small.position.x = side * 8.16;
    group.add(blue, black, small);
    rod(0.42, 0.42, side * 8.6, chrome);
    [blue, black, small].forEach((p, i) => (p.rotation.x = [0.5, -0.12, 0.35][i]));
  }
  return group;
}

export function kettlebell(scale, iron = new MeshStandardMaterial({ color: 0x1d2329, roughness: 0.5, metalness: 0.35 })) {
  const group = new Group();
  const outline = new SplineCurve([[0, 0], [0.6, 0], [0.86, 0.2], [1, 0.72], [0.93, 1.2], [0.66, 1.6], [0.36, 1.78], [0, 1.82]].map(([x, y]) => new Vector2(x, y)));
  const body = new Mesh(new LatheGeometry(outline.getPoints(40).map((p) => p.setX(Math.max(0, p.x))), 48), iron);
  const handle = new Mesh(new TorusGeometry(0.56, 0.15, 16, 48, Math.PI * 1.25), iron);
  handle.position.y = 2.02;
  handle.rotation.z = -Math.PI * 0.125;
  body.castShadow = handle.castShadow = true;
  group.add(body, handle);
  group.scale.setScalar(scale);
  return group;
}

export function floor() {
  const map = texture(512, 512, (c) => {
    c.fillStyle = "#20272f"; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = ["#2c3641", "#161b21", "#3a4754", "#27435f"][i % 4];
      const s = 1 + ((i * 7) % 3);
      c.fillRect((i * 193.7) % 512, (i * 71.3 + (i % 37) * 11) % 512, s, s);
    }
    c.strokeStyle = "#0e1216"; c.lineWidth = 3; c.strokeRect(0, 0, 512, 512);
  });
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(16, 16);
  const mesh = new Mesh(new PlaneGeometry(130, 130), new MeshStandardMaterial({ map, roughness: 0.82, metalness: 0.05, envMapIntensity: 0.35 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

/** A squat rack and dumbbells, only shapes in the haze. */
export function room() {
  const group = new Group();
  const steel = new MeshStandardMaterial({ color: 0x4b5a6b, roughness: 0.6, metalness: 0.3 });
  const box = (w, h, d, x, y, z) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), steel);
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  for (const x of [-4.2, 4.2]) { box(0.5, 15, 0.5, x, 7.5, 0); box(0.5, 15, 0.5, x, 7.5, -5); box(0.5, 0.5, 5, x, 14.6, -2.5); box(0.4, 0.4, 5, x, 4, -2.5); }
  box(8.4, 0.4, 0.4, 0, 14.6, 0);
  const bar = new Mesh(new CylinderGeometry(0.14, 0.14, 15, 12), steel);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 9.4, 0.5);
  group.add(bar);
  for (const x of [-6, 6]) {
    const disc = new Mesh(new CylinderGeometry(2, 2, 0.8, 40), steel);
    disc.rotation.z = Math.PI / 2;
    disc.position.set(x, 9.4, 0.5);
    group.add(disc);
  }
  return group;
}

function chalk(count) {
  const at = new Float32Array(count * 3), seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    at.set([(Math.random() - 0.5) * 34, Math.random() * 15, (Math.random() - 0.5) * 24], i * 3);
    seed.set([Math.random(), Math.random()], i * 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(at, 3));
  geometry.setAttribute("seed", new BufferAttribute(seed, 2));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { time: { value: 0 }, scale: { value: 1 } },
    vertexShader: `
      attribute vec2 seed; uniform float time, scale; varying float glow;
      void main() {
        vec3 p = position;
        p.x += sin(time * .12 + seed.x * 40.) * 1.4 + time * .05;
        p.y = mod(p.y + time * (.05 + seed.y * .16), 15.);
        p.z += cos(time * .1 + seed.y * 40.) * 1.2;
        p.x = mod(p.x + 17., 34.) - 17.;
        vec4 view = modelViewMatrix * vec4(p, 1.);
        glow = (.2 + .7 * seed.x * seed.x) * smoothstep(0., 2., p.y) * smoothstep(15., 11., p.y);
        gl_PointSize = scale * (22. + 70. * seed.y * seed.y) / -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying float glow;
      void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.82, .89, 1.), glow * smoothstep(.5, .05, d)); }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** The cloud that jumps up when the weights land. */
export function puff() {
  const count = 90;
  const seed = new Float32Array(count * 4), at = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) seed.set([Math.random() * Math.PI * 2, Math.random(), Math.random(), i % 2 ? 1 : -1], i * 4);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(at, 3));
  geometry.setAttribute("seed", new BufferAttribute(seed, 4));
  const points = new Points(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { age: { value: 9 }, scale: { value: 1 }, centre: { value: new Vector3() }, spread: { value: 7.4 } },
    vertexShader: `
      attribute vec4 seed; uniform float age, scale, spread; uniform vec3 centre; varying float fade;
      void main() {
        float go = 1. - exp(-age * 2.4);
        vec3 p = centre + vec3(seed.w * spread, 0., 0.);
        p += vec3(cos(seed.x), 0., sin(seed.x)) * go * (1.2 + seed.y * 3.2);
        p.y += .15 + go * seed.z * 1.9 + age * .16;
        vec4 view = modelViewMatrix * vec4(p, 1.);
        fade = .16 * smoothstep(0., .08, age) * smoothstep(2.8, .3, age);
        gl_PointSize = scale * (150. + 520. * go * seed.z) / -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying float fade;
      void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.78, .84, .92), fade * smoothstep(.5, 0., d)); }`,
  }));
  points.frustumCulled = false;
  return points;
}

/** Soft light falling from a high window. */
function beam() {
  const map = texture(128, 256, (c) => {
    const down = c.createLinearGradient(0, 0, 0, 256);
    down.addColorStop(0, "rgba(170,200,240,.6)");
    down.addColorStop(1, "rgba(170,200,240,0)");
    c.fillStyle = down; c.fillRect(0, 0, 128, 256);
    c.globalCompositeOperation = "destination-in";
    const across = c.createLinearGradient(0, 0, 128, 0);
    across.addColorStop(0, "rgba(0,0,0,0)"); across.addColorStop(0.5, "#000"); across.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = across; c.fillRect(0, 0, 128, 256);
  });
  const group = new Group();
  [[0, 7, 0.2], [5, 5, 0.13], [-5.5, 4, 0.1]].forEach(([x, w, opacity]) => {
    const mesh = new Mesh(new PlaneGeometry(w, 30), new MeshBasicMaterial({ map, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, fog: false }));
    mesh.position.x = x;
    group.add(mesh);
  });
  group.rotation.z = -0.5;
  return group;
}

export function makeRenderer(canvas, options = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", ...options });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  return renderer;
}

export function light(scene, renderer) {
  const maker = new PMREMGenerator(renderer);
  scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  maker.dispose();
  const key = new SpotLight(0xdce9ff, 1150, 60, 0.55, 0.9, 1.7);
  key.position.set(7, 21, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  const rim = new DirectionalLight(0x5f9bff, 2.2);
  rim.position.set(-9, 6, -10);
  const fill = new DirectionalLight(0xffd9b0, 0.5);
  fill.position.set(-8, 5, 12);
  scene.add(key, key.target, rim, fill);
}

export function makeGym(canvas, { phone = false, ...options } = {}) {
  const renderer = makeRenderer(canvas, options);
  const scene = new Scene();
  scene.background = new Color(HAZE);
  scene.fog = new Fog(HAZE, 15, 44);
  light(scene, renderer);

  const bar = barbell();
  const dust = chalk(phone ? 110 : 240);
  const cloud = puff();
  const lying = new Group(); // the bar and what follows it
  lying.add(bar, cloud);
  lying.rotation.y = 0.62;
  const rack = room();
  rack.position.set(11, 0, -19);
  rack.rotation.y = -0.3;
  const bells = new Group();
  [[7.6, -4.6, 1.05], [10.4, -3.4, 0.82], [-9.5, -9, 1.15]].forEach(([x, z, s], i) => {
    const bell = kettlebell(s);
    bell.position.set(x, 0, z);
    bell.rotation.y = i + 0.4;
    bells.add(bell);
  });
  const shaft = beam();
  shaft.position.set(3, 12, -13);
  scene.add(floor(), lying, rack, bells, shaft, dust);

  const camera = new PerspectiveCamera(30, 1, 0.1, 90);
  const look = new Vector3();
  const state = { x: 0, y: 0, scroll: 0, height: 0, spin: 0 };

  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    dust.material.uniforms.scale.value = cloud.material.uniforms.scale.value = (height * ratio) / 900;
  }

  function draw(time) {
    const tall = camera.aspect < 0.9;
    const { x, y, scroll } = state;
    lying.position.set(tall ? 3.3 : 2.2, PLATE + state.height, (tall ? -1 : -0.5) - scroll * 1.6);
    bar.rotation.x = -(scroll * 1.6) / PLATE + state.spin;
    cloud.material.uniforms.centre.value.y = -PLATE - state.height;
    camera.position.set((tall ? -5.5 : -5) + x * 1.1, 4.7 - y * 0.6 + scroll * 3.2, (tall ? 25 : 18.5) - scroll * 2);
    look.set((tall ? -0.6 : 1.6) + x * 0.35, (tall ? 4.6 : 5.3) - y * 0.2 - scroll * 1.5, 0);
    camera.lookAt(look);
    dust.material.uniforms.time.value = time;
    renderer.render(scene, camera);
  }

  return { renderer, scene, camera, cloud, bar, state, resize, draw };
}
