// Bloom: a lotus on still water, with loose petals on the wind.
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshPhysicalMaterial, PerspectiveCamera, PointLight, Scene, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import { clamp, launch, lens, mix, renderer, smooth, specks, surroundings } from "./kit.js";

/** One petal: narrow at the foot, full in the middle, a soft point, cupped like a hand. */
function petalShape(wide, long, cup) {
  const across = 14, along = 26, at = [], shade = [], index = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
    const v = j / along, u = (i / across) * 2 - 1, w = wide * Math.sin(Math.PI * (v * 0.96 + 0.04) ** 0.82) ** 0.78 * (1 - 0.25 * v), x = u * w * 0.5;
    at.push(x, v * long, cup * (u * u) * w * 0.85 - Math.sin(v * Math.PI * 0.85) * long * 0.2 + v * v * long * 0.14); shade.push(clamp(v * 1.15 - 0.1 + Math.abs(u) * 0.12));
  }
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("shade", new BufferAttribute(new Float32Array(shade), 1)); g.setIndex(index); g.computeVertexNormals(); return g;
}
export function bloomScene(canvas, { color = "#e0568f", gl: options } = {}) {
  const gl = renderer(canvas, options), scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.1, 80); scene.background = new Color(0x6a2a5c); gl.toneMappingExposure = 0.95; surroundings(gl, scene, 0.35);
  const sun = new DirectionalLight(0xffd9b0, 2.6); sun.position.set(5, 8, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.05; sun.shadow.radius = 6; Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  const back = new DirectionalLight(0xff9ec4, 1.8); back.position.set(-6, 4, -7); const heart = new PointLight(0xffc46b, 14, 7, 1.6); heart.position.y = 1.1; scene.add(sun, back, new HemisphereLight(0xffe9f2, 0x7a3a6a, 1), heart);

  const tint = { value: new Color(color) }, pale = { value: new Color("#fff0ea") }, skin = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.52, sheen: 0.7, sheenRoughness: 0.4, sheenColor: new Color("#ffd6e4"), side: DoubleSide, emissive: 0xffffff, emissiveIntensity: 1 });
  skin.onBeforeCompile = (s) => { s.uniforms.tint = tint; s.uniforms.pale = pale; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float shade; varying float vShade;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvShade = shade;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 tint, pale; varying float vShade;").replace("#include <color_fragment>", "diffuseColor.rgb = mix(pale, tint, smoothstep(.05, 1., vShade));").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = diffuseColor.rgb * .16;"); };
  const flower = new Group(), petals = []; scene.add(flower);
  [[6, 1.05, 1.75, 0.95, 0.04, 0.5], [8, 1.25, 2.15, 0.8, 0.1, 0.86], [9, 1.4, 2.5, 0.62, 0.16, 1.18], [10, 1.5, 2.75, 0.46, 0.24, 1.42]].forEach(([n, w, l, cup, shut, open], ring) => { const shape = petalShape(w, l, cup); for (let i = 0; i < n; i++) { const hinge = new Group(), leaf = new Mesh(shape, skin); leaf.castShadow = leaf.receiveShadow = true; leaf.position.z = 0.16 + ring * 0.08; leaf.rotation.order = "YXZ"; hinge.rotation.y = ((i + (ring % 2) / 2) / n) * Math.PI * 2; hinge.add(leaf); flower.add(hinge); petals.push({ leaf, ring, shut, open, i }); } });
  const gold = new MeshPhysicalMaterial({ color: 0xffc04a, roughness: 0.45, emissive: 0xff9a1f, emissiveIntensity: 0.35 }), pod = new Mesh(new SphereGeometry(0.3, 32, 20), gold); pod.scale.y = 0.75; pod.position.y = 0.42; flower.add(pod);
  for (let i = 0; i < 34; i++) { const a = i * 2.4, s = new Mesh(new SphereGeometry(0.035, 8, 6), gold); s.position.set(Math.cos(a) * 0.4, 0.62 + (i % 4) * 0.05, Math.sin(a) * 0.4); flower.add(s); }

  // Water: rings that spread from the flower, fading out to nothing at the edge
  const water = new Mesh(new CircleGeometry(16, 96), new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, light: { value: new Color("#ffd9e2") } },
    vertexShader: "varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 p; uniform float time; uniform vec3 light; void main() { float r = length(p); float w = sin(r * 5.2 - time * 1.5 + sin(p.x * 1.3 + time * .3) * .5) * .5 + .5; float ring = pow(w, 9.) * exp(-r * .2) * smoothstep(1.2, 2.6, r); float glow = exp(-r * .42) * .34; gl_FragColor = vec4(light, (ring * .38 + glow) * smoothstep(15., 6., r)); }` }));
  water.rotation.x = -Math.PI / 2; water.position.y = -0.1; scene.add(water);
  const air = specks(120, "#ffe3c2", { size: 26, wide: 18, tall: 9, deep: 14, speed: 0.6 }); scene.add(air);
  // Loose petals on the wind
  const small = petalShape(0.42, 0.62, 0.7), loose = Array.from({ length: 13 }, (_, i) => { const mesh = new Mesh(small, skin); scene.add(mesh); return { mesh, i }; });

  const views = [[[0, 4.4, 14.5], [0, 2.7, 0]], [[0.4, 6.2, 12.4], [0, -0.75, 0]], [[3.4, 7.4, 12.5], [3.1, 0.9, 0]]];
  let open = 0, shut = false, later = 0; const eye = new Vector3(), look = new Vector3(), a = new Vector3(), lean = { x: 0, y: 0 };
  return {
    gl, scene, camera, dress: (_, c) => tint.value.set(c), settle(n = 0.5) { open = n; },
    resize(w, h, px) { camera.fov = lens(30, w, h); air.material.uniforms.scale.value = px / 900; },
    finish() { shut = false; open = 0.5; }, tap() { shut = true; clearTimeout(later); later = setTimeout(() => (shut = false), 900); },
    draw(t, dt, at = 0, mouse = { x: 0, y: 0 }) {
      const ease = 1 - Math.exp(-dt * 2.4), goal = shut ? 0 : [0.5, 0.75, 1][Math.floor(at)] + (at % 1) * 0.25; if (dt) open = mix(open, goal, ease);
      for (const { leaf, ring, shut: closed, open: far, i } of petals) { const k = smooth(open * 1.5 - ring * -0.04 - (3 - ring) * 0.13); leaf.rotation.x = mix(closed, far, k) + Math.sin(t * 0.8 + i * 1.7 + ring) * 0.018; leaf.rotation.z = Math.sin(t * 0.6 + i * 2.3) * 0.012; }
      flower.rotation.y = t * 0.06 + at * 0.6; flower.position.y = Math.sin(t * 0.9) * 0.05; heart.intensity = 10 + open * 14; water.material.uniforms.time.value = t; air.material.uniforms.time.value = t;
      for (const { mesh, i } of loose) { const life = (t * 0.045 + i * 0.381) % 1, turn = i * 2.4 + t * 0.12; mesh.position.set(Math.sign(Math.cos(i * 2.4)) * (4.6 + (i % 4) * 1.1) + Math.sin(turn) * 0.7, 8.5 * (1 - life) - 0.3, Math.sin(turn * 1.7) * 1.6 - 1); mesh.rotation.set(t * 0.7 + i, t * 0.4 + i * 2, t * 0.5); mesh.scale.setScalar(smooth(life * 8) * smooth((1 - life) * 8)); }
      const i = Math.min(views.length - 2, Math.floor(at)), k = at - i; eye.fromArray(views[i][0]).lerp(a.fromArray(views[i + 1][0]), k); look.fromArray(views[i][1]).lerp(a.fromArray(views[i + 1][1]), k);
      lean.x = mix(lean.x, mouse.x, ease); lean.y = mix(lean.y, mouse.y, ease); eye.x += lean.x * 1.1; eye.y += lean.y * 0.5; camera.position.copy(eye); camera.lookAt(look); gl.render(scene, camera);
    },
  };
}

export const start = () => launch(bloomScene, { extra: { calm: (world) => world.settle(0.7) } });
