// Steel: two black dumbbells. The weight on them is the plan: longer is heavier.
import { CanvasTexture, CircleGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, SRGBColorSpace } from "three";
import { dumbbell, gloss, launch, mix, route, smooth } from "./kit.js";
import { night } from "./night.js";

const WEIGHTS = [10, 20, 30, 40, 50, 60];
export function steelScene(canvas, { color = "#3f8cff", gl: options } = {}) {
  const world = night(canvas, { dark: 0x11151b, lamp: 0xeaf2ff, color, options }), { gl, scene, camera } = world;
  const art = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }), face = new CanvasTexture(art); face.colorSpace = SRGBColorSpace; face.anisotropy = 8; let tint = color, kilos = 30;
  const paint = () => { const c = art.getContext("2d"); c.fillStyle = tint; c.fillRect(0, 0, 512, 512); c.fillStyle = "#0c0f13"; c.beginPath(); c.arc(256, 256, 206, 0, 7); c.fill(); c.fillStyle = "#f4f6f8"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = '400 290px "League Gothic", Impact, sans-serif'; c.fillText(kilos, 256, 236); c.font = '400 92px "League Gothic", Impact, sans-serif'; c.fillText("KG", 256, 394); face.needsUpdate = true; };
  const rubber = gloss(0x1c2025, { roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.5 }), cap = new MeshStandardMaterial({ map: face, roughness: 0.45 });
  const pair = [[0, 0, 0.62, 2.15], [1.5, -3.9, 0.3, 2.15]].map(([x, z, turn, size]) => { const bell = dumbbell(rubber, size); for (const s of [1, -1]) { const disc = new Mesh(new CircleGeometry(0.5, 64), cap); const rim = new Mesh(new CylinderGeometry(0.5, 0.5, 0.12, 64).rotateZ(Math.PI / 2), rubber); rim.position.x = s * 1.505; bell.add(rim); disc.position.x = s * 1.568; disc.rotation.y = s * Math.PI / 2; bell.add(disc); } bell.position.set(x, 1.38, z); bell.rotation.y = turn; scene.add(bell); return { bell, turn, size }; });
  const walk = route(camera,
    [[[-5.6, 3.3, 12.5], [-3.9, 2.3, 0]], [[-7, 2.4, 9.5], [-3.9, 1.8, 0]], [[-4.4, 3.4, 11.5], [-3.9, 1.9, 0]], [[-6, 4.2, 14], [4.6, 2.6, 0]]],
    [[[-7, 4.2, 20], [0.1, 0, 0]], [[-7, 3.4, 13], [0.2, -1.5, 0]], [[-6.4, 3.6, 13.5], [0.2, -1.8, 0]], [[-6, 4.6, 16], [0.2, -2.2, 0]]], { fov: [32, 40] });
  let want = 1, size = 1, drop = 1, speed = 0, height = 0; paint();
  return {
    gl, scene, camera, resize(w, h, px) { height = px ?? h; return walk.size(w, h); }, dress(_, next) { tint = next; world.tint(next); paint(); },
    plan({ i }) { kilos = WEIGHTS[Math.min(i, WEIGHTS.length - 1)]; want = 0.82 + Math.min(i, 4) * 0.07; paint(); drop = 0.35; speed = 0; },
    draw(t, dt, at = 0, mouse) {
      const step = Math.min(dt, 0.05); speed += 14 * step; drop -= speed * step; if (drop < 0) { drop = 0; speed = speed > 1.2 ? -speed * 0.28 : 0; } if (dt >= 1) drop = 0;
      size = mix(size, mix(1, want, smooth(1 - Math.abs(at - 2))), 1 - Math.exp(-dt * 6)); pair.forEach(({ bell, turn, size: own }, n) => { bell.scale.setScalar(own * size); bell.position.y = 0.64 * own * size + drop * (n ? 0 : 1.6); bell.rotation.y = turn + (n ? 0 : drop * 0.25); });
      walk.go(at, dt, t, mouse); world.tick(t, height); gl.render(scene, camera);
    },
  };
}
export const start = () => launch(steelScene, { font: '40px "League Gothic"' });
