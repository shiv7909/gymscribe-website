// Rope: two battle ropes from a far anchor to the visitor's hands. What the hands did a moment ago is now further down the rope.
import { Color, CylinderGeometry, DataTexture, DirectionalLight, DoubleSide, FloatType, Fog, HemisphereLight, LinearFilter, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, TorusGeometry, BoxGeometry } from "three";
import { kettlebell } from "../gym.js";
import { ball, gloss, hold, launch, mix, renderer, route, smooth, steel, surroundings } from "./kit.js";

const WALL = 0xbfe6d3, PAST = 160, RATE = 60;
export function ropeScene(canvas, { color = "#f2601f", gl: options } = {}) {
  const gl = renderer(canvas, options), scene = new Scene(), camera = new PerspectiveCamera(36, 1, 0.1, 90); gl.toneMappingExposure = 0.95; scene.background = new Color(WALL); scene.fog = new Fog(WALL, 22, 60); surroundings(gl, scene, 0.55);
  const sun = new DirectionalLight(0xffffff, 2.6); sun.position.set(-8, 14, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 6; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 }); scene.add(sun, new HemisphereLight(0xffffff, 0x9ccab4, 1));
  const ground = new Mesh(new PlaneGeometry(120, 70), new MeshStandardMaterial({ color: 0x74cba6, roughness: 0.85 })), wall = new Mesh(new PlaneGeometry(120, 40), new MeshStandardMaterial({ color: 0x9adfc0, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = wall.receiveShadow = true; wall.position.set(0, 20, -17.5); scene.add(ground, wall);
  const dark = gloss(0x17342b), main = gloss(color), put = (o, x, y, z, turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; o.traverse((m) => (m.castShadow = true)); scene.add(o); return o; };
  put(new Mesh(new CylinderGeometry(0.34, 0.34, 3.4, 32), dark), 0, 1.7, -14.6); put(new Mesh(new CylinderGeometry(1.25, 1.35, 0.22, 48), dark), 0, 0.11, -14.6); put(new Mesh(new TorusGeometry(0.42, 0.09, 12, 32), steel()), 0, 0.62, -14.15);
  put(kettlebell(1.35, main), -6.6, 0, -13, 0.4); put(kettlebell(0.95, dark), -4.2, 0, -12.4, -0.3); put(ball(gloss(0xffffff, { roughness: 0.35 }), 1.5), 6.6, 1.5, -13.4); const step = put(new Mesh(new BoxGeometry(3.4, 2.4, 2.6), main), 10.6, 1.2, -13.6, -0.3);

  const past = new Float32Array(PAST * 4), hands = new DataTexture(past, PAST, 1, RGBAFormat, FloatType); hands.minFilter = hands.magFilter = LinearFilter;
  const shared = { hands: { value: hands }, part: { value: 0 }, tint: { value: new Color(color) }, narrow: { value: 1 }, fogColor: { value: new Color(WALL) } };
  const rope = (side, flat) => {
    const mesh = new Mesh(new PlaneGeometry(1, 1, 420, flat ? 1 : 14), new ShaderMaterial({
      uniforms: { ...shared, side: { value: side } }, side: DoubleSide, transparent: flat, depthWrite: !flat,
      vertexShader: `uniform sampler2D hands; uniform float side, part, narrow; varying vec3 n, w; varying vec2 vUv; varying float up;
        vec3 mid(float u) { float ago = (1. - u) * .97; vec4 h = texture2D(hands, vec2(1. - ago - part, .5)); float y = side < 0. ? h.r : h.g, x = side < 0. ? h.b : h.a, free = smoothstep(0., .12, u), keep = .35 + .65 * u;
          float rise = smoothstep(.62, 1., u) * 1.15; return vec3(side * mix(.12, 2.15 * narrow, pow(u, .8)) + x * free * keep, max(.17, .17 + rise + y * free * keep) + .45 * (1. - free), mix(-14.1, 10.5, u)); }
        void main() { vUv = uv; vec3 c = mid(uv.x), t = normalize(mid(uv.x + .004) - mid(uv.x - .004)), a = normalize(cross(vec3(0., 1., 0.), t)), b = cross(t, a); float turn = uv.y * 6.28318; up = c.y;
          ${flat ? "vec3 p = vec3(c.x + (c.y - .17) * .55 + (uv.y - .5) * (.5 + c.y * .35), .012, c.z - (c.y - .17) * .3); n = vec3(0., 1., 0.);" : "n = a * cos(turn) + b * sin(turn); vec3 p = c + n * .165 * (1. + .13 * abs(sin(uv.y * 9.42478 + uv.x * 210.)));"}
          w = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: flat ? `varying vec2 vUv; varying float up; void main() { float a = smoothstep(0., .5, vUv.y) * smoothstep(1., .5, vUv.y); gl_FragColor = vec4(.05, .22, .16, a * .42 / (1. + up * .9)); }`
        : `uniform vec3 tint, fogColor; varying vec3 n, w; varying vec2 vUv; void main() { float strand = abs(sin(vUv.y * 9.42478 + vUv.x * 210.)); vec3 m = normalize(n + .0), v = normalize(cameraPosition - w); float sun = max(0., dot(m, normalize(vec3(-.5, .85, .4)))), rim = pow(1. - max(0., dot(m, v)), 3.);
          vec3 base = mix(tint, tint * .3, step(vUv.x, .0)); float wrap = step(.955, vUv.x); base = mix(base, vec3(.07, .16, .13), wrap); vec3 c = base * (.34 + sun * .95) * mix(.45, 1.08, smoothstep(0., .55, strand)) + rim * .16; float far = smoothstep(16., 44., length(cameraPosition - w)); gl_FragColor = vec4(mix(c, fogColor, far), 1.);
#include <colorspace_fragment>
        }` })); mesh.frustumCulled = false; mesh.renderOrder = flat ? 1 : 2; scene.add(mesh); };
  for (const s of [-1, 1]) { rope(s, true); rope(s, false); }
  const walk = route(camera, [[[-0.6, 3.5, 9.6], [-4.4, 1.75, -5]], [[-3.6, 3, 8.6], [-4.6, 1.7, -4]], [[4, 3.3, 8.6], [2.6, 1.7, -5]], [[-2.4, 5, 11], [-4.8, 1.6, -5]]], [[[0, 4, 11.4], [0, 4.7, -5]], [[0, 4.4, 11], [0, -0.9, -4]], [[0, 4.4, 11], [0, -1.2, -4]], [[0, 6, 13], [0, -2.4, -4]]], { fov: [38, 48], sway: 0.5 });
  let style = 0, power = 0.5, shake = false, strong = 0, beat = 0, owed = 0, before = [0, 0]; const now = [0, 0, 0, 0];
  const tick = (dt, near, mouse) => {
    const moved = mouse?.on ? Math.min(1, Math.hypot(mouse.x - before[0], mouse.y - before[1]) / dt / 5) : 0; if (mouse) before = [mouse.x, mouse.y];
    strong = mix(strong, Math.max(shake ? 1.25 : 0, moved, near.plan * power, near.goal * 0.62, 0.2), 1 - Math.exp(-dt * (shake || moved ? 7 : 1.6))); beat += dt * (5.2 + strong * 5.5); const s = Math.sin(beat), mode = near.goal > 0.3 ? style % 3 : 0;
    const aim = mode === 1 ? [Math.abs(s) * 1.5 - 0.3, Math.abs(s) * 1.5 - 0.3, 0, 0] : mode === 2 ? [0.1, 0.1, s * 1.05, -s * 1.05] : [s, -s, 0, 0]; for (let i = 0; i < 4; i++) now[i] = mix(now[i], aim[i] * strong * 1.15, 1 - Math.exp(-dt * 16)); past.copyWithin(0, 4); past.set(now, (PAST - 1) * 4);
  };
  const run = (dt, near, mouse) => { owed += dt * RATE; let any = false; while (owed >= 1) { owed -= 1; tick(1 / RATE, near, any ? null : mouse); any = true; } if (any) hands.needsUpdate = true; };
  return {
    gl, scene, camera, dress(_, tint) { shared.tint.value.set(tint); main.color.set(tint); }, offer: (i) => (style = i), plan: ({ months }) => (power = 0.4 + 0.75 * Math.min(1, months / 12)), shake: (on) => (shake = on), resize(w, h) { shared.narrow.value = walk.size(w, h) ? 0.72 : 1; step.visible = w / h > 0.95; },
    draw(t, dt, at = 0, mouse) { const near = { goal: smooth(1 - Math.abs(at - 1)), plan: smooth(1 - Math.abs(at - 2)) }; if (dt >= 1) { owed = 0; for (let i = 0; i < PAST; i++) run(1 / RATE + 1e-6, near); } else run(dt, near, mouse); walk.go(at, dt, t, mouse); gl.render(scene, camera); },
  };
}
export const start = () => launch(ropeScene, { extra: (world, _, wake) => hold(document.getElementById("shake"), world.shake, wake) });
