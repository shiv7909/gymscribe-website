// The dark room Steel, Plate and Bell share: one warm lamp, one lamp in the gym's colour from behind, a rubber floor and a rack far back.
import { Color, DirectionalLight, Fog, HemisphereLight, PerspectiveCamera, Scene, SpotLight } from "three";
import { floor, room } from "../gym.js";
import { renderer, specks, surroundings } from "./kit.js";

export function night(canvas, { dark, lamp = 0xfff1e0, color, options }) {
  const gl = renderer(canvas, options), scene = new Scene(), camera = new PerspectiveCamera(32, 1, 0.1, 120); gl.toneMappingExposure = 1; scene.background = new Color(dark); scene.fog = new Fog(dark, 17, 48); surroundings(gl, scene, 0.36);
  const key = new SpotLight(lamp, 950, 60, 0.6, 0.75); key.position.set(-8, 15, 13); key.target.position.set(0, 1, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04;
  const edge = new SpotLight(color, 1500, 50, 0.8, 0.9); edge.position.set(6, 9, -12); edge.target.position.set(0, 1.5, 0); const side = new DirectionalLight(color, 0.8); side.position.set(9, 3, -7);
  const ground = floor(); ground.material.color.set(0xb9b6b2); const rack = room(); rack.position.set(5, 0, -15); rack.rotation.y = -0.3; const dust = specks(70, color, { size: 36, wide: 24, speed: 1.4 });
  scene.add(key, key.target, edge, edge.target, side, new HemisphereLight(0x8a94a3, 0x231f1b, 0.5), ground, rack, dust);
  return { gl, scene, camera, tint(c) { edge.color.set(c); side.color.set(c); dust.material.uniforms.color.value.set(c); }, tick(t, height) { dust.material.uniforms.time.value = t; if (height) dust.material.uniforms.scale.value = height / 900; } };
}
/** How many of the things are out for a plan: as many as its place in the list, up to all of them. */
export const shown = (i, all) => Math.min(all, i + 1);
