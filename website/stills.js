// Draws the still pictures used where 3D would be too heavy. See website/stills.mjs.
import { PerspectiveCamera, Scene } from "three";
import { light, makeGym, makeRenderer, plate } from "./gym.js";

window.still = async (width, height, phone, [right, up] = [0, 0]) => {
  await document.fonts.load("700 40px Lexend");
  const canvas = document.createElement("canvas");
  const gym = makeGym(canvas, { phone, preserveDrawingBuffer: true });
  gym.resize(width, height, 1);
  gym.camera.setViewOffset(width, height, -right, up, width, height);
  gym.draw(4);
  return canvas.toDataURL("image/webp", 0.82);
};
window.disc = async (color) => {
  await document.fonts.load("700 40px Lexend");
  const canvas = document.createElement("canvas");
  const renderer = makeRenderer(canvas, { alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(720, 720, false);
  const scene = new Scene();
  light(scene, renderer);
  renderer.toneMappingExposure = 0.42;
  const one = plate({ color, weight: "", hub: false });
  one.rotation.y = -Math.PI / 2;
  one.position.y = 2.25;
  scene.add(one);
  const camera = new PerspectiveCamera(20, 1, 0.1, 60);
  camera.position.set(0, 2.25, 13.2);
  camera.lookAt(0, 2.25, 0);
  renderer.render(scene, camera);
  return canvas.toDataURL("image/webp", 0.86);
};
