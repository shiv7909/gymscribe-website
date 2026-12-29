// Titan: marble weights on plinths in a quiet hall. Gold runs through the cracks, more of it for a longer plan.
import { BoxGeometry, Color, CylinderGeometry, Fog, Group, HemisphereLight, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, Shape, ShapeGeometry, SpotLight } from "three";
import { kettlebell, plate } from "../gym.js";
import { dumbbell, launch, mix, renderer, route, steel, surroundings } from "./kit.js";

const WALL = 0xd5d9d6;
/** Stone all the way through: the veins are worked out from the shape, so they never show a seam. */
function marble(uniforms, offset) {
  const material = new MeshPhysicalMaterial({ color: 0xe9e8e3, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { offset: { value: offset } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vStone;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvStone = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vStone; uniform float gold, offset; uniform vec3 metal; float leaf;
      float rnd(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float cloud(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(rnd(i), rnd(i + vec3(1,0,0)), f.x), mix(rnd(i + vec3(0,1,0)), rnd(i + vec3(1,1,0)), f.x), f.y), mix(mix(rnd(i + vec3(0,0,1)), rnd(i + vec3(1,0,1)), f.x), mix(rnd(i + vec3(0,1,1)), rnd(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      vec3 q = vStone + offset; q = vec3(q.x * .82 + q.y * .57, (q.y * .82 - q.x * .57) * .34, q.z * .8); vec3 bend = vec3(cloud(q * 1.9), cloud(q * 1.9 + 7.), cloud(q * 1.9 + 13.)) - .5;
      float rough = cloud(q * 5.3 + 3.) * .5 + cloud(q * 11. + 5.) * .25, vein = abs(cloud(q * 1.25 + bend * 1.6) + rough * .22 - .58) * 2., fine = abs(cloud(q * 2.9 + bend * 1.8 + 31.) + rough * .2 - .57) * 2.;
      diffuseColor.rgb *= mix(vec3(.34, .4, .41), vec3(1.), smoothstep(0., .26, vein)) * mix(vec3(.6, .64, .64), vec3(1.), smoothstep(0., .07, fine)) * (.93 + .07 * cloud(q * 3.));
      float crack = abs(cloud(q * .95 + bend * 1.3 + 57.) + rough * .26 - .6) * 2.; leaf = 1. - smoothstep(gold, gold + .012, crack);
      diffuseColor.rgb = mix(diffuseColor.rgb, metal, leaf);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .26, leaf);").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1., leaf);");
  };
  return material;
}

export function titanScene(canvas, { color = "#b8862b", gl: options } = {}) {
  const gl = renderer(canvas, options), scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.1, 140); gl.toneMappingExposure = 0.92; scene.background = new Color(WALL); scene.fog = new Fog(WALL, 34, 95); surroundings(gl, scene, 0.34);
  const uniforms = { gold: { value: 0.05 }, metal: { value: new Color(color) } }, stone = new MeshStandardMaterial({ color: 0xc3c9c5, roughness: 0.7 });
  const wall = new Mesh(new PlaneGeometry(200, 60), new MeshStandardMaterial({ color: 0xdde0dc, roughness: 0.95 })), ground = new Mesh(new PlaneGeometry(200, 90), new MeshStandardMaterial({ color: 0xb4bcb7, roughness: 0.42, metalness: 0.05 })); wall.position.set(20, 20, -7); ground.rotation.x = -Math.PI / 2; ground.position.x = 20; wall.receiveShadow = ground.receiveShadow = true;
  const key = new SpotLight(0xffefd6, 1750, 70, 0.62, 0.65); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.normalBias = 0.05; scene.add(key, key.target, new HemisphereLight(0xffffff, 0x7d8781, 0.42), wall, ground);

  // Three niches, a statue in each
  const niche = new Shape(); niche.moveTo(-3.6, 0); niche.lineTo(-3.6, 8.4); niche.absarc(0, 8.4, 3.6, Math.PI, 0, true); niche.lineTo(3.6, 0);
  const all = (thing, material) => { thing.traverse((o) => { if (!o.isMesh) return; if (o.material.map || o.material.transparent) o.visible = false; else o.material = material; o.castShadow = o.receiveShadow = true; }); return thing; };
  const bell = all(kettlebell(1.5), marble(uniforms, 3)), bar = all(dumbbell(steel(), 1.5), marble(uniforms, 11)), disc = all(plate({ name: "", weight: "", hub: true }), marble(uniforms, 23));
  bar.rotation.z = Math.PI / 2 - 0.0; bar.position.y = 2.42; disc.position.y = 2.3; disc.scale.setScalar(1.05);
  const statues = [bell, bar, disc].map((thing, i) => {
    const x = i * 13, spot = new Group(), back = new Mesh(new ShapeGeometry(niche, 40), new MeshStandardMaterial({ color: 0xbfc6c2, roughness: 1 })); back.position.set(x, 0, -6.98); back.receiveShadow = true;
    const foot = new Mesh(new BoxGeometry(4.3, 0.35, 4.3), stone), body = new Mesh(new CylinderGeometry(1.62, 1.75, 2, 64), stone), lid = new Mesh(new CylinderGeometry(1.95, 1.85, 0.28, 64), stone); foot.position.y = 0.17; body.position.y = 1.3; lid.position.y = 2.4;
    for (const part of [foot, body, lid]) { part.position.x = x; part.castShadow = part.receiveShadow = true; scene.add(part); } spot.position.set(x, 2.54, 0); spot.add(thing); scene.add(back, spot); return { spot, turn: [-0.5, 0.45, 0.5][i], spin: 0 };
  });
  const walk = route(camera,
    [[[0, 3.6, 21], [0, 5.4, 0]], [[10.6, 4, 15.5], [9.6, 4.6, 0]], [[21, 4.4, 16.5], [30.6, 4.5, 0]], [[10, 5, 31], [18.5, 4.6, 0]]],
    [[[0, 4, 25], [0, 4.1, 0]], [[13, 4.6, 24], [13, 1.7, 0]], [[25, 4.6, 24], [26, 1.4, 0]], [[13, 5, 40], [13, 0.5, 0]]], { fov: [30, 36] });
  let gold = 0.12, was = 0;
  return {
    gl, scene, camera, dress: (_, tint) => uniforms.metal.value.set(tint), plan: ({ months }) => (gold = 0.05 + 0.27 * Math.min(1, months / 12) ** 0.8), resize: (w, h) => walk.size(w, h),
    draw(t, dt, at = 0, mouse) {
      const ease = 1 - Math.exp(-dt * 2.2), near = Math.max(0, 1 - Math.abs(at - 2)); uniforms.gold.value = mix(uniforms.gold.value, mix(0.05, gold, Math.min(1, near * 1.6)), ease);
      const push = mouse?.on ? Math.max(-0.2, Math.min(0.2, mouse.x - was)) : 0; was = mouse?.x ?? 0; // a finger across the page turns the stone
      for (const s of statues) { s.spin = (s.spin + push * 2.4) * Math.exp(-dt * 1.6); s.turn += (0.12 + s.spin) * Math.min(dt, 0.05); s.spot.rotation.y = s.turn; }
      walk.go(at, dt, t, mouse); const x = Math.max(0, Math.min(26, walk.look.x)); key.position.set(x - 11, 15, 12); key.target.position.set(x, 3, -1); gl.render(scene, camera);
    },
  };
}
export const start = () => launch(titanScene);
