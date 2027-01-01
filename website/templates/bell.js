// Bell: iron kettlebells on a dark floor. A longer plan puts more of them down, and each one lands.
import { CanvasTexture, CylinderGeometry, DoubleSide, Mesh, MeshStandardMaterial, SRGBColorSpace } from "three";
import { kettlebell, puff } from "../gym.js";
import { gloss, launch, route } from "./kit.js";
import { night, shown } from "./night.js";

const PLACES = [[0, 0.4, 1.95, 32, 0.15], [-3.6, -0.9, 1.6, 24, 0.5], [3.7, -0.7, 1.7, 28, -0.35], [1.7, -4, 1.45, 20, 0.2]];
export function bellScene(canvas, { color = "#f7c51e", gl: options } = {}) {
  const world = night(canvas, { dark: 0x131415, color, options }), { gl, scene, camera } = world, painted = gloss(color, { roughness: 0.42, clearcoat: 0.6 }), iron = () => new MeshStandardMaterial({ color: 0x24272b, roughness: 0.52, metalness: 0.4 }), smoke = puff(); smoke.material.uniforms.centre.value.set(0, 0, 0); smoke.material.uniforms.spread.value = 4.5; scene.add(smoke);
  const label = (kilos, ink) => { const art = Object.assign(document.createElement("canvas"), { width: 512, height: 256 }), c = art.getContext("2d"); c.fillStyle = ink; c.font = "italic 700 190px Kanit, Archivo, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(kilos, 200, 140); c.font = "italic 700 84px Kanit, Archivo, sans-serif"; c.fillText("KG", 400, 178); const map = new CanvasTexture(art); map.colorSpace = SRGBColorSpace; map.anisotropy = 8; return new Mesh(new CylinderGeometry(1.02, 1.02, 0.5, 48, 1, true, -0.5, 1), new MeshStandardMaterial({ map, transparent: true, side: DoubleSide, roughness: 0.6 })); };
  const bells = PLACES.map(([x, z, size, kilos, turn], i) => { const group = kettlebell(size, i ? iron() : painted), mark = label(kilos, i ? "#f0eee9" : "#15140f"); mark.position.y = 0.76; group.add(mark); group.position.set(x, 0, z); group.rotation.y = turn; scene.add(group); return { group, i, y: i && 1 + i * 0.7, v: 0 }; });
  const walk = route(camera, [[[-1, 3.2, 14], [0.2, 2.1, 0]], [[-3.4, 2.4, 12], [-3.9, 2.2, 0]], [[-2, 3.2, 14], [4.4, 2.3, 0]], [[-2, 4, 17], [4.8, 2.8, 0]]], { fov: 32 });
  let out = 4, height = 0, hum = 0;
  return {
    gl, scene, camera, resize(w, h, px) { height = px ?? h; smoke.material.uniforms.scale.value = height / 900; return walk.size(w, h); }, dress(_, tint) { painted.color.set(tint); world.tint(tint); }, plan: ({ i }) => (out = shown(i, PLACES.length)),
    enter() { for (const b of bells) { b.y = 6 + b.i * 3; b.v = 0; } }, finish() { for (const b of bells) b.y = b.v = 0; }, tap() { for (const b of bells) if (!b.y) { b.y = 0.01; b.v = 8 + b.i * 1.5; } },
    draw(t, dt, at = 0, mouse) {
      const step = Math.min(dt, 0.05); hum *= Math.exp(-dt * 7);
      for (const b of bells) {
        const down = at < 0.6 || b.i < out; if (dt >= 1) b.y = down ? 0 : 14;
        else if (down) { if (b.y > 0) { b.v -= 30 * step; b.y += b.v * step; if (b.y <= 0) { if (b.v < -6) { hum = 1; smoke.material.uniforms.age.value = 0.4; } b.y = 0; b.v = 0; } } } else { b.v = 0; b.y = Math.min(14, b.y + step * (6 + b.y * 4)); }
        b.group.visible = b.y < 13; b.group.position.y = Math.max(0, b.y) + Math.sin(t * 34) * hum * 0.015;
      }
      smoke.material.uniforms.age.value += dt; walk.go(at, dt, t, mouse); world.tick(t, height); gl.render(scene, camera);
    },
  };
}
export const start = () => launch(bellScene, { font: "italic 700 40px Kanit" });
