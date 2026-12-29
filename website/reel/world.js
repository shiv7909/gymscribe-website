// A small Indian street with a gym that is open at the front, and the people in the story.
import {
  BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, Mesh,
  MeshLambertMaterial, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, SphereGeometry, TorusGeometry,
} from "three";

const materials = new Map();
const mat = (color) => {
  if (!materials.has(color)) materials.set(color, new MeshLambertMaterial({ color: new Color(color), flatShading: true }));
  return materials.get(color);
};
const put = (parent, geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const mesh = new Mesh(geometry, typeof color === "string" ? mat(color) : color);
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};
const box = (parent, w, h, d, color, ...at) => put(parent, new BoxGeometry(w, h, d), color, ...at);
const rod = (parent, top, bottom, h, color, ...at) => put(parent, new CylinderGeometry(top, bottom, h, 8), color, ...at);
const group = (parent, x = 0, y = 0, z = 0, ry = 0) => { const g = new Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };

export function board(parent, w, h, draw, x, y, z, ry = 0) {
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(w * 200), height: Math.round(h * 200) });
  draw(canvas.getContext("2d"), canvas.width, canvas.height);
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map }));
  mesh.position.set(x, y, z); mesh.rotation.y = ry; parent.add(mesh);
}
const words = (back, ink, lines, size) => (c, w, h) => {
  c.fillStyle = back; c.fillRect(0, 0, w, h);
  c.fillStyle = ink; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `700 ${size}px Lexend`;
  lines.forEach((line, i) => c.fillText(line, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.15));
};

const BLUE = "#1c69d4", NAVY = "#18222e", WALL = "#f0dcc0", STEEL = "#8b97a3", RUBBER = "#39424d", WOOD = "#a9693a";

function barbell(parent, x, y, z, plate = BLUE, width = 2.1) {
  const g = group(parent, x, y, z);
  put(g, new CylinderGeometry(0.03, 0.03, width, 8), "#cfd6dd", 0, 0, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    put(g, new CylinderGeometry(0.3, 0.3, 0.09, 14), plate, s * width * 0.42, 0, 0, 0, 0, Math.PI / 2);
    put(g, new CylinderGeometry(0.22, 0.22, 0.07, 14), "#f2b51d", s * width * 0.46, 0, 0, 0, 0, Math.PI / 2);
  }
  return g;
}
function palm(parent, x, z, h = 4.4) {
  const g = group(parent, x, 0, z, x);
  for (let i = 0; i < 6; i++) rod(g, 0.13, 0.17, h / 6 + 0.03, i % 2 ? "#a0774d" : "#8d6640", Math.sin(i * 0.35) * 0.18, (i + 0.5) * (h / 6), 0);
  for (let i = 0; i < 8; i++) {
    const leaf = group(g, 0.17, h, 0, (i * Math.PI) / 4);
    box(leaf, 0.42, 0.05, 1.1, i % 2 ? "#3f9a5c" : "#2f8450", 0, 0.12, 0.5, -0.15);
    box(leaf, 0.3, 0.05, 1, i % 2 ? "#3f9a5c" : "#2f8450", 0, -0.12, 1.4, 0.65);
  }
}
function tree(parent, x, z, s = 1) {
  const g = group(parent, x, 0, z, z); g.scale.setScalar(s);
  rod(g, 0.14, 0.22, 1.6, "#8d6640", 0, 0.8, 0);
  for (const [a, b, c, r] of [[0, 2.3, 0, 1.05], [0.7, 1.9, 0.2, 0.7], [-0.6, 2, -0.3, 0.75]]) put(g, new IcosahedronGeometry(r, 0), "#4aa364", a, b, c, r, a);
}
function house(parent, x, z, w, d, h, color, trim) {
  const g = group(parent, x, 0, z);
  box(g, w, h, d, color, 0, h / 2, 0);
  box(g, w + 0.2, 0.25, d + 0.2, trim, 0, h, 0);
  for (let i = 0; i < Math.floor(w / 1.6); i++) for (let j = 0; j < Math.floor(h / 1.9); j++) {
    box(g, 0.8, 0.95, 0.08, trim, -w / 2 + 1 + i * 1.6, 1.3 + j * 1.9, d / 2 + 0.02);
    box(g, 0.62, 0.77, 0.1, "#5f8fa8", -w / 2 + 1 + i * 1.6, 1.3 + j * 1.9, d / 2 + 0.03);
  }
  rod(g, 0.55, 0.55, 1, "#222b35", -w / 4, h + 0.65, -d / 5); // the black water tank on every roof
  return g;
}

export function rickshaw(parent) {
  const g = group(parent);
  box(g, 1.9, 0.62, 1.3, "#2f9e5b", 0, 0.65, 0);
  box(g, 1.75, 0.12, 1.36, "#f2b51d", -0.1, 1.72, 0);
  box(g, 0.5, 0.95, 1.3, "#f2b51d", -0.72, 1.25, 0);
  for (const s of [-1, 1]) { box(g, 0.07, 0.8, 0.07, NAVY, 0.7, 1.3, s * 0.58); box(g, 0.75, 0.14, 0.03, "#fff", -0.35, 0.72, s * 0.66); }
  box(g, 0.55, 0.5, 0.75, "#2f9e5b", 1.12, 0.62, 0, 0, 0, -0.25);
  box(g, 0.05, 0.6, 1.05, "#bfe0ea", 0.8, 1.3, 0, 0, 0, 0.12);
  put(g, new SphereGeometry(0.1, 8, 6), "#fff4c2", 1.4, 0.72, 0);
  for (const [x, z] of [[1.2, 0], [-0.55, 0.6], [-0.55, -0.6]]) put(g, new CylinderGeometry(0.27, 0.27, 0.14, 12), "#20262d", x, 0.27, z, Math.PI / 2);
  return g;
}

export function buildWorld(scene) {
  const world = {};
  const s = group(scene);
  box(s, 90, 0.2, 90, "#9ccb86", 0, -0.22, 0);
  box(s, 90, 0.2, 7, "#e9d3b4", 0, -0.1, 7); // pavement
  for (let i = -22; i < 22; i++) box(s, 0.03, 0.01, 6.9, "#d9bf9b", i * 2, 0.005, 7).castShadow = false;
  for (const z of [5.2, 7, 8.8]) box(s, 90, 0.01, 0.03, "#d9bf9b", 0, 0.005, z).castShadow = false;
  for (const [x, color] of [[-5.4, "#d8487f"], [-2.6, "#f2b51d"], [0.4, "#d8487f"], [2, "#f2b51d"], [5.6, "#d8487f"]]) { // flower pots
    const pot = group(s, x, 0, 4.72, x); rod(pot, 0.2, 0.14, 0.3, "#b85c38", 0, 0.15, 0); put(pot, new IcosahedronGeometry(0.25, 0), "#3f9a5c", 0, 0.47, 0);
    for (let i = 0; i < 6; i++) put(pot, new IcosahedronGeometry(0.06, 0), color, Math.sin(i) * 0.2, 0.55 + (i % 3) * 0.07, Math.cos(i) * 0.2);
  }
  box(s, 90, 0.22, 0.3, "#d8dde2", 0, -0.05, 10.6);
  box(s, 90, 0.1, 7.6, "#59636e", 0, -0.13, 14.5);
  for (let i = -14; i < 14; i++) box(s, 1.6, 0.02, 0.16, "#f3efe2", i * 3.2, -0.07, 14.5).castShadow = false;
  box(s, 90, 0.2, 9, "#e9d3b4", 0, -0.1, 23);

  // The gym
  const g = group(s);
  box(g, 12.4, 0.12, 8.9, RUBBER, 0, 0.02, -0.2);
  box(g, 4.4, 0.03, 3, WOOD, -3.4, 0.1, -2.2); // lifting platform
  box(g, 12.4, 3.7, 0.25, WALL, 0, 1.85, -4.6); box(g, 0.25, 3.7, 8.9, "#e4cba9", -6.1, 1.85, -0.2);
  box(g, 12.7, 0.25, 0.45, BLUE, 0, 3.75, -4.6); box(g, 0.45, 0.25, 9.1, BLUE, -6.1, 3.75, -0.2);
  box(g, 12.4, 0.5, 0.05, BLUE, 0, 0.6, -4.45); box(g, 0.05, 0.5, 8.9, BLUE, -5.96, 0.6, -0.2);
  const glass = new MeshLambertMaterial({ color: 0xbfe6f2, transparent: true, opacity: 0.22, side: DoubleSide });
  for (const [x, w] of [[-1.75, 8.7], [5.3, 1.8]]) { box(g, w, 0.55, 0.25, BLUE, x, 0.3, 4.2); box(g, w, 1, 0.05, glass, x, 1.05, 4.2).castShadow = false; }
  box(g, 0.25, 0.55, 8.6, BLUE, 6.1, 0.3, -0.1); box(g, 0.05, 1, 8.6, glass, 6.1, 1.05, -0.1).castShadow = false;
  box(g, 2, 0.05, 1, "#c4483c", 3.5, 0.03, 5); // door mat
  // Sign on the roof
  for (const x of [-3.2, 3.2]) box(g, 0.14, 1.4, 0.14, NAVY, x, 4.3, -4.6);
  box(g, 8.2, 1.7, 0.3, NAVY, 0, 5.4, -4.6);
  board(g, 8, 1.5, (c, w, h) => {
    c.fillStyle = NAVY; c.fillRect(0, 0, w, h); c.textBaseline = "middle"; c.textAlign = "left";
    c.fillStyle = "#fff"; c.font = "700 138px Lexend"; c.fillText("IRON TEMPLE", 330, 118);
    c.fillStyle = "#f2b51d"; c.font = "700 74px Lexend"; c.fillText("FITNESS GYM", 336, 224);
    c.fillStyle = "#4d93f5"; for (const [x, a] of [[70, 150], [105, 200], [215, 200], [250, 150]]) c.fillRect(x, h / 2 - a / 2, 28, a); c.fillRect(60, h / 2 - 11, 230, 22);
  }, 0, 5.4, -4.44);
  // Posters, mirror, window, clock
  board(g, 1.5, 1.1, words("#f2b51d", NAVY, ["EK AUR", "REP!"], 66), -4.7, 2.5, -4.44);
  board(g, 1.5, 1.1, words("#c4483c", "#fff", ["NO CHAI,", "NO LIFT"], 56), 5, 2.5, -4.44);
  box(g, 2.8, 1.5, 0.06, "#fff", 1.9, 2.35, -4.46); box(g, 2.6, 1.3, 0.08, "#a8d8e6", 1.9, 2.35, -4.45); box(g, 0.07, 1.3, 0.1, "#fff", 1.9, 2.35, -4.43);
  box(g, 0.06, 1.9, 4.6, "#fff", -5.95, 2.05, -0.6); box(g, 0.08, 1.7, 4.4, "#b7d6e0", -5.94, 2.05, -0.6);
  put(g, new CylinderGeometry(0.36, 0.36, 0.08, 20), "#fff", -0.8, 2.8, -4.42, Math.PI / 2);
  box(g, 0.04, 0.24, 0.03, NAVY, -0.8, 2.9, -4.36); box(g, 0.18, 0.04, 0.03, NAVY, -0.72, 2.8, -4.36);
  // Power rack
  for (const x of [-4.5, -2.3]) for (const z of [-3.2, -1.9]) box(g, 0.1, 2.5, 0.1, "#c4483c", x, 1.3, z);
  for (const z of [-3.2, -1.9]) box(g, 2.3, 0.1, 0.1, "#c4483c", -3.4, 2.5, z);
  for (const x of [-4.5, -2.3]) box(g, 0.1, 0.1, 1.3, "#c4483c", x, 2.5, -2.55);
  // Dumbbells along the mirror
  for (const y of [0.45, 0.95]) {
    box(g, 0.55, 0.06, 3.8, NAVY, -5.5, y, 0);
    for (let i = 0; i < 7; i++) for (const d of [-0.16, 0.16]) box(g, 0.18, 0.2, 0.26, ["#1c69d4", "#f2b51d", "#c4483c"][(i + (y > 0.5 ? 1 : 0)) % 3], -5.5 + d, y + 0.14, -1.6 + i * 0.53);
  }
  for (const z of [-1.8, 1.8]) box(g, 0.5, 1, 0.07, NAVY, -5.5, 0.5, z);
  // Treadmills
  for (const x of [0.6, 2.4]) {
    box(g, 0.95, 0.2, 2.1, NAVY, x, 0.2, -2.7); box(g, 0.7, 0.03, 1.9, "#5a6672", x, 0.32, -2.7);
    for (const d of [-0.42, 0.42]) box(g, 0.07, 1.15, 0.07, STEEL, x + d, 0.85, -1.75, 0.12);
    box(g, 0.95, 0.42, 0.1, NAVY, x, 1.45, -1.68, 0.4); box(g, 0.6, 0.24, 0.02, "#62d08d", x, 1.47, -1.74, 0.4);
  }
  // Bench with a bar
  box(g, 0.5, 0.13, 1.7, "#c4483c", -1.2, 0.55, 1); box(g, 0.12, 0.5, 1.3, NAVY, -1.2, 0.27, 1);
  for (const d of [-0.62, 0.62]) box(g, 0.08, 1.15, 0.08, STEEL, -1.2 + d, 0.6, 0.35);
  barbell(g, -1.2, 1.18, 0.35, "#2f9e5b");
  // Lat pulldown
  box(g, 1, 0.1, 1.5, NAVY, 5, 0.14, -2.6); for (const d of [-0.4, 0.4]) box(g, 0.1, 2.5, 0.1, STEEL, 5 + d, 1.35, -3.2);
  box(g, 0.9, 0.1, 0.9, STEEL, 5, 2.6, -2.9); box(g, 0.62, 1.1, 0.25, "#20262d", 5, 0.8, -3.2); box(g, 0.5, 0.12, 0.6, "#c4483c", 5, 0.65, -2.2);
  rod(g, 0.02, 0.02, 0.6, "#dfe5ea", 5, 2.25, -2.5); rod(g, 0.03, 0.03, 1.1, "#dfe5ea", 5, 1.95, -2.5, 0, 0, Math.PI / 2);
  // Kettlebells, mats, clay water pot
  [[1, 0.24, "#f2b51d"], [1.55, 0.2, BLUE], [2, 0.17, "#c4483c"]].forEach(([x, r, color]) => { put(g, new IcosahedronGeometry(r, 1), color, x, r + 0.08, 0.6); put(g, new TorusGeometry(r * 0.55, 0.035, 6, 10), NAVY, x, r * 2 + 0.12, 0.6); });
  box(g, 0.7, 0.6, 0.7, WOOD, -5.3, 0.38, 3.2); put(g, new SphereGeometry(0.36, 10, 8), "#c86b3f", -5.3, 1, 3.2); rod(g, 0.17, 0.22, 0.16, "#c86b3f", -5.3, 1.36, 3.2); rod(g, 0.24, 0.24, 0.05, "#dfe5ea", -5.3, 1.46, 3.2);
  // Lamps on a wire, and a marigold string over the way in
  for (let i = 0; i < 9; i++) { const x = -5.4 + i * 1.35, y = 3.35 - Math.sin((i / 8) * Math.PI) * 0.35; put(g, new SphereGeometry(0.09, 8, 6), new MeshBasicMaterial({ color: "#ffe08a" }), x, y, -4.3).castShadow = false; }
  for (const x of [2.55, 4.45]) box(g, 0.12, 2.5, 0.12, NAVY, x, 1.25, 4.2); box(g, 2.02, 0.12, 0.12, NAVY, 3.5, 2.5, 4.2);
  for (let i = 0; i < 15; i++) { const q = i / 14, y = 2.42 - Math.sin(q * Math.PI * 3) ** 2 * 0.28; put(g, new IcosahedronGeometry(0.085, 0), i % 2 ? "#ff8a1f" : "#ffc21f", 2.6 + q * 1.8, y, 4.3, i); }
  for (const x of [2.55, 4.45]) for (let i = 0; i < 6; i++) put(g, new IcosahedronGeometry(0.08, 0), i % 2 ? "#ff8a1f" : "#ffc21f", x, 2.3 - i * 0.15, 4.3, i);
  // Exercise bike and a stack of plates
  box(g, 0.2, 0.08, 1.2, NAVY, 5.1, 0.14, -0.3); put(g, new CylinderGeometry(0.34, 0.34, 0.1, 16), BLUE, 5.1, 0.5, 0.15, 0, 0, Math.PI / 2); rod(g, 0.04, 0.04, 0.8, STEEL, 5.1, 0.6, -0.55, -0.15); box(g, 0.26, 0.09, 0.34, "#20262d", 5.1, 1.02, -0.6); rod(g, 0.035, 0.035, 0.9, STEEL, 5.1, 0.85, 0.25, 0.15); rod(g, 0.03, 0.03, 0.5, "#20262d", 5.1, 1.3, 0.3, 0, 0, Math.PI / 2);
  [["#c4483c", 0.42], [BLUE, 0.42], ["#f2b51d", 0.36], ["#2f9e5b", 0.3]].forEach(([color, radius], i) => put(g, new CylinderGeometry(radius, radius, 0.12, 18), color, -4.9, 0.14 + i * 0.12, 1.9 + (i % 2) * 0.03));
  // Reception
  box(g, 2, 1.02, 0.7, "#f7efe2", 4.6, 0.58, 1.4); box(g, 2.15, 0.1, 0.85, WOOD, 4.6, 1.12, 1.4); box(g, 2.02, 0.2, 0.72, BLUE, 4.6, 0.3, 1.4);
  box(g, 0.62, 0.05, 0.42, "#8f1f28", 4.3, 1.2, 1.4, 0, 0.2); box(g, 0.56, 0.03, 0.36, "#fbfaf5", 4.3, 1.24, 1.4, 0, 0.2);

  // Street
  house(s, -11.5, -2, 7, 7, 6.2, "#e58f73", "#f7e6d0"); house(s, -4, -13, 9, 6, 7.6, "#7fb5c4", "#eef5f5"); house(s, 8, -13, 8, 6, 5.4, "#f0c25e", "#fff3d8"); house(s, 14, -4.5, 7, 6, 6.8, "#a99bd0", "#f0ecfa"); house(s, 24, -6, 8, 8, 5, "#e58f73", "#f7e6d0"); house(s, -21, -5, 8, 8, 8, "#f0c25e", "#fff3d8");
  const shop = (x, text, color, z = 1.6) => { box(s, 4.4, 1, 0.2, color, x, 3, z); board(s, 4.2, 0.85, words(color, "#fff", [text], 92), x, 3, z + 0.11); };
  shop(-11.5, "PROTEIN SHOP", "#8f1f28"); shop(14, "KIRANA STORE", "#2f7f52", -1.4);
  palm(s, -7.4, 8.6); palm(s, 12.6, 3.2, 5); palm(s, -16, 8.6, 4.8); tree(s, 7.9, -6.5, 1.3); tree(s, -8.6, -8, 1.4); tree(s, 19, 5, 1.2); tree(s, 17, 22, 1.3); tree(s, -6, 22.5, 1.2); palm(s, 5, 22, 4.6);
  for (const x of [-9, 15.5]) { rod(s, 0.06, 0.09, 5, NAVY, x, 2.5, 10.1); box(s, 0.12, 0.1, 1.3, NAVY, x, 5, 9.6); box(s, 0.22, 0.08, 0.5, "#fff4c2", x, 4.92, 9.2); }
  // Chai stall
  const chai = group(s, 10, 0, 5.2);
  box(chai, 2.4, 0.95, 1.1, "#d9573f", 0, 0.65, 0); box(chai, 2.6, 0.09, 1.3, WOOD, 0, 1.16, 0);
  board(chai, 2.2, 0.7, words("#d9573f", "#fff3d8", ["GARAM CHAI"], 66), 0, 0.68, 0.56);
  rod(chai, 0.04, 0.04, 2.6, STEEL, 0, 1.9, -0.3);
  put(chai, new ConeGeometry(1.9, 0.75, 8), "#f2b51d", 0, 3.3, -0.1); put(chai, new ConeGeometry(1.2, 0.5, 8), "#fff3d8", 0, 3.52, -0.1);
  rod(chai, 0.24, 0.3, 0.34, "#c3ccd4", -0.7, 1.38, 0); put(chai, new ConeGeometry(0.2, 0.14, 8), STEEL, -0.7, 1.6, 0);
  for (let i = 0; i < 4; i++) rod(chai, 0.07, 0.055, 0.16, "#c98a4b", 0.1 + i * 0.24, 1.3, 0.25);
  // The street dog, asleep by the stall as always
  const dog = group(s, 8.9, 0, 7.9, 0.5); const body = put(dog, new IcosahedronGeometry(0.3, 1), "#c98f5a", 0, 0.17, 0); body.scale.set(1.35, 0.6, 0.8); put(dog, new IcosahedronGeometry(0.17, 1), "#c98f5a", 0.42, 0.17, 0.12);
  put(dog, new ConeGeometry(0.06, 0.13, 4), "#7a5230", 0.4, 0.34, 0.03); put(dog, new ConeGeometry(0.06, 0.13, 4), "#7a5230", 0.4, 0.34, 0.2); put(dog, new SphereGeometry(0.03, 6, 5), "#1c1410", 0.59, 0.16, 0.15); rod(dog, 0.035, 0.02, 0.4, "#c98f5a", -0.45, 0.1, 0.15, 0.9, 0, 1.2); world.dog = body;
  // Bench
  const bench = group(s, 7.6, 0, 6.2);
  for (const z of [-0.18, 0.06]) box(bench, 2, 0.08, 0.2, WOOD, 0, 0.5, z);
  box(bench, 2, 0.22, 0.07, WOOD, 0, 0.92, -0.34, -0.12); for (const x of [-0.8, 0.8]) { box(bench, 0.09, 0.48, 0.4, NAVY, x, 0.24, -0.06); box(bench, 0.07, 0.6, 0.07, NAVY, x, 0.75, -0.32); }
  // Scooter by the kerb
  const scooter = group(s, -5.6, 0, 9.2, 0.5);
  for (const x of [-0.55, 0.6]) put(scooter, new CylinderGeometry(0.24, 0.24, 0.12, 12), "#20262d", x, 0.24, 0, Math.PI / 2);
  box(scooter, 0.75, 0.42, 0.34, "#34a0a4", -0.42, 0.55, 0); box(scooter, 0.72, 0.1, 0.3, "#20262d", -0.4, 0.82, 0); box(scooter, 0.6, 0.08, 0.32, "#34a0a4", 0.12, 0.3, 0); box(scooter, 0.1, 0.8, 0.34, "#34a0a4", 0.48, 0.62, 0, 0, 0, 0.2); rod(scooter, 0.025, 0.025, 0.6, "#20262d", 0.38, 1.06, 0, Math.PI / 2);

  world.auto = rickshaw(s); world.auto2 = rickshaw(s);
  return world;
}

// ---------------------------------------------------------------- people

/** Limb bones hang down from their joint. A negative x turn swings them forward. */
export function person(scene, o) {
  const p = { g: group(scene), o };
  const w = o.build ?? 1, skin = o.skin;
  p.body = group(p.g, 0, 0.9, 0);
  p.legs = [1, -1].map((side) => {
    const hip = group(p.body, side * 0.115 * w, 0, 0);
    rod(hip, 0.1 * w, 0.08, 0.44, o.shorts ?? o.bottom, 0, -0.21, 0);
    const knee = group(hip, 0, -0.43, 0);
    rod(knee, 0.075, 0.055, 0.42, o.shorts ? skin : o.bottom, 0, -0.19, 0);
    box(knee, 0.13, 0.09, 0.29, o.shoes ?? "#f6f2e8", 0, -0.425, 0.055);
    return [hip, knee];
  });
  p.chest = group(p.body, 0, 0, 0);
  box(p.chest, 0.36 * w, 0.18, 0.23 * w, o.long ? o.top : o.bottom ?? o.shorts, 0, 0.03, 0);
  const torso = put(p.chest, new CylinderGeometry(0.265 * w, 0.185 * (o.belly ? w * 1.25 : w), 0.52, 6), o.top, 0, 0.34, 0, 0, Math.PI / 6);
  torso.scale.z = 0.66;
  if (o.belly) put(p.chest, new IcosahedronGeometry(0.2, 1), o.top, 0, 0.2, 0.09);
  if (o.long) put(p.chest, new CylinderGeometry(0.2 * w, 0.3 * w, 0.46, 6), o.top, 0, -0.12, 0, 0, Math.PI / 6).scale.z = 0.7;
  p.arms = [1, -1].map((side) => {
    const shoulder = group(p.chest, side * 0.275 * w, 0.54, 0);
    put(shoulder, new IcosahedronGeometry(0.088 * w, 1), o.tank ? skin : o.top);
    rod(shoulder, 0.075 * w, 0.06 * w, 0.3, o.tank ? skin : o.top, 0, -0.15, 0);
    const elbow = group(shoulder, 0, -0.3, 0);
    rod(elbow, 0.056 * w, 0.042, 0.27, o.sleeves ? o.top : skin, 0, -0.13, 0);
    put(elbow, new IcosahedronGeometry(0.058, 1), skin, 0, -0.3, 0);
    return [shoulder, elbow, group(elbow, 0, -0.32, 0)];
  });
  rod(p.chest, 0.065, 0.075, 0.14, skin, 0, 0.64, 0);
  p.head = group(p.chest, 0, 0.69, 0); p.head.scale.setScalar(1.3);
  const face = put(p.head, new IcosahedronGeometry(0.172, 2), skin, 0, 0.14, 0); face.scale.set(0.92, 1.1, 0.98);
  for (const s of [1, -1]) {
    const eye = put(p.head, new SphereGeometry(0.029, 10, 8), "#1c1410", s * 0.064, 0.165, 0.148); eye.scale.set(0.85, 1.15, 0.6);
    (p.eyes ??= []).push(eye); put(p.head, new SphereGeometry(0.008, 6, 5), "#ffffff", s * 0.064 + 0.009, 0.179, 0.167).castShadow = false;
    box(p.head, 0.062, 0.014, 0.02, o.hair, s * 0.066, 0.226, 0.15, 0, 0, s * (o.brow ?? -0.1));
    put(p.head, new SphereGeometry(0.034, 6, 5), skin, s * 0.16, 0.13, 0);
  }
  box(p.head, 0.036, 0.06, 0.05, skin, 0, 0.125, 0.175, 0.25);
  p.mouth = box(p.head, 0.07, 0.02, 0.02, "#7a2f2a", 0, 0.045, 0.157); // opens wide and white when happy
  p.smile = put(p.head, new CylinderGeometry(0.055, 0.055, 0.012, 14, 1, false, -Math.PI / 2, Math.PI), "#fff", 0, 0.067, 0.163, Math.PI / 2);
  p.smile.visible = false;
  const cap = put(p.head, new IcosahedronGeometry(0.185, 1), o.hair, 0, 0.195, -0.035); cap.scale.set(0.97, 0.88, 0.95);
  o.extras?.(p, { box, rod, put, group, board, words });
  return p;
}

const zero = { a: [0, 0], b: [0, 0], ea: 0, eb: 0, h: [0, 0], k: [0, 0], hz: 0, lean: 0, twist: 0, nod: 0, turn: 0, y: 0 };
/** a and b are the arms: [forward, outward]. ea and eb bend the elbows. h and k are hips and knees. */
export const poses = {
  idle: (t) => ({ a: [-0.05, 0.13], b: [-0.05, 0.13], ea: -0.25, eb: -0.25, hz: 0.05, lean: 0.015 * Math.sin(t * 2.2), turn: 0.12 * Math.sin(t * 0.9), y: 0.004 * Math.sin(t * 2.2) }),
  walk: (t, s = 8.5) => { const q = Math.sin(t * s); return { a: [q * 0.6, 0.08], b: [-q * 0.6, 0.08], ea: -0.5, eb: -0.5, h: [-q * 0.55, q * 0.55], k: [Math.max(0, Math.cos(t * s)) * 0.8, Math.max(0, -Math.cos(t * s)) * 0.8], lean: 0.06, twist: q * 0.08, y: Math.abs(Math.cos(t * s)) * 0.03 - 0.02 }; },
  run: (t) => { const q = Math.sin(t * 12), c = Math.cos(t * 12); return { a: [q * 0.9, 0.1], b: [-q * 0.9, 0.1], ea: -1.6, eb: -1.6, h: [-q * 0.85 - 0.15, q * 0.85 - 0.15], k: [0.4 + Math.max(0, c), 0.4 + Math.max(0, -c)], lean: 0.12, twist: q * 0.12, y: Math.abs(c) * 0.09 - 0.05 }; },
  ask: (t) => ({ ...poses.idle(t), a: [-0.45, 0.1], ea: -1.35, b: [-0.7 + 0.12 * Math.sin(t * 7), 0.35], eb: -0.9 + 0.2 * Math.sin(t * 7), lean: 0.06 }),
  flex: (t) => ({ ...poses.idle(t), a: [-0.25, 1.35], ea: -2.1 + 0.18 * Math.sin(t * 6), b: [-0.15, 0.55], eb: -1.5, turn: 0.35 }),
  watch: (t) => ({ ...poses.idle(t), a: [-0.75, 0.05], ea: -1.75, b: [-0.3, 0.35], eb: -1.1 + 0.15 * Math.sin(t * 6), nod: 0.2, turn: 0.2 }),
  phone: (t) => ({ ...poses.idle(t), b: [-0.62, 0.02], eb: -1.75 + 0.05 * Math.sin(t * 9), a: [-0.3, 0.25], ea: -0.9, nod: 0.3, turn: -0.12 }),
  swear: (t) => ({ ...poses.idle(t), a: [-0.7, 0.75], ea: -1.35 + 0.15 * Math.sin(t * 8), b: [-0.7, 0.75], eb: -1.35 - 0.15 * Math.sin(t * 8), nod: -0.08, turn: 0.25 * Math.sin(t * 8) }),
  palm: (t) => ({ ...poses.idle(t), b: [-1.75, -0.28], eb: -2.15, a: [-0.45, 0.1], ea: -1.35, nod: 0.42, turn: 0.1 * Math.sin(t * 5), lean: 0.12 }),
  joy: (t) => ({ a: [-2.75, 0.3], b: [-0.62, 0.02], ea: -0.35, eb: -1.75, h: [0, 0], k: [0, 0], hz: 0.06, nod: -0.12, turn: 0.15, y: Math.abs(Math.sin(t * 7)) * 0.13 }),
  sit: (t) => ({ a: [-0.35, 0.15], ea: -0.7, b: [-0.75 - 0.3 * Math.max(0, Math.sin(t * 1.8)), -0.02], eb: -1.55 - 0.35 * Math.max(0, Math.sin(t * 1.8)), h: [-1.5, -1.5], k: [1.45, 1.45], hz: 0.1, lean: -0.08, turn: -0.25, y: -0.3 }),
  squat: (t) => { const q = 0.5 - 0.5 * Math.cos(t * 2.6); return { a: [0.35, 0.95], b: [0.35, 0.95], ea: -2.3, eb: -2.3, h: [-1.35 * q, -1.35 * q], k: [1.7 * q, 1.7 * q], hz: 0.22, lean: 0.4 * q, y: -0.42 * q }; },
  curl: (t) => { const q = 0.5 + 0.5 * Math.sin(t * 4); return { ...poses.idle(t), a: [-0.1, 0.12], b: [-0.1, 0.12], ea: -0.2 - 2 * q, eb: -0.2 - 2 * (1 - q) }; },
  stretch: (t) => ({ a: [-2.9, 0.12], b: [-2.9, 0.12], ea: -0.1, eb: -0.1, h: [0, 0], hz: 0.25, k: [0, 0], lean: 0.05, twist: 0.35 * Math.sin(t * 1.8), y: -0.03 }),
};
poses.punch = (t) => { const q = Math.sin(t * 9); return { ...poses.idle(t), a: [-0.9 - 0.6 * Math.max(0, q), 0.1], ea: -1.7 + 1.4 * Math.max(0, q), b: [-0.9 - 0.6 * Math.max(0, -q), 0.1], eb: -1.7 + 1.4 * Math.max(0, -q), twist: q * 0.3, h: [-0.2, 0.2], k: [0.2, 0.25], hz: 0.12, y: -0.03 }; };
poses.point = (t) => ({ ...poses.idle(t), a: [-1.7, 0.75 + 0.05 * Math.sin(t * 5)], ea: -0.25, b: [-0.35, 0.45], eb: -1.3, turn: 0.35, nod: -0.12 });
poses.explain = (t) => ({ ...poses.idle(t), a: [-0.8 + 0.2 * Math.sin(t * 4.3), 0.4], ea: -1.2 + 0.25 * Math.sin(t * 5.1), b: [-0.7 + 0.2 * Math.sin(t * 3.7 + 1), 0.35], eb: -1.25 + 0.25 * Math.sin(t * 4.7 + 2), turn: 0.2 + 0.1 * Math.sin(t * 2), nod: 0.05 * Math.sin(t * 6) });
poses.proud = (t) => ({ ...poses.idle(t), a: [-0.72, -0.1], ea: -1.75, b: [-0.62, -0.1], eb: -1.75, nod: -0.06 });
const mix = (a, b, k) => a + (b - a) * k;
export function strike(p, from, to = from, k = 0) {
  const A = { ...zero, ...from }, B = { ...zero, ...to }, m = (n) => mix(A[n], B[n], k), m2 = (n, i) => mix(A[n][i], B[n][i], k);
  p.arms[0][0].rotation.set(m2("a", 0), 0, m2("a", 1)); p.arms[1][0].rotation.set(m2("b", 0), 0, -m2("b", 1));
  p.arms[0][1].rotation.x = m("ea"); p.arms[1][1].rotation.x = m("eb");
  p.legs.forEach(([hip, knee], i) => { hip.rotation.set(m2("h", i), 0, (i ? -1 : 1) * m("hz")); knee.rotation.x = m2("k", i); });
  p.chest.rotation.set(m("lean"), m("twist"), 0); p.head.rotation.set(m("nod"), m("turn"), 0);
  p.body.position.y = 0.9 + m("y");
}
/** Blinks now and then, and moves the mouth while talking. */
export function face(p, t, talking, happy) {
  const blink = (t * 0.41 + p.o.skin.charCodeAt(2) * 0.13) % 1 < 0.035; for (const eye of p.eyes) eye.scale.y = blink ? 0.15 : 1.15;
  p.smile.visible = happy && !talking; p.mouth.visible = !p.smile.visible;
  p.mouth.scale.set(talking ? 0.85 : 1, talking ? 1 + 2.4 * Math.abs(Math.sin(t * 17)) : 1, 1);
}

const phoneIn = (p, i, { box: b }) => { const hand = p.arms[i][2]; b(hand, 0.1, 0.19, 0.02, "#10161c", 0, -0.02, 0.05, -0.5); b(hand, 0.084, 0.165, 0.005, "#7db4ff", 0, -0.02, 0.038, -0.5); };
export const cast = {
  owner: { skin: "#b97a50", hair: "#241a16", top: "#1c69d4", bottom: "#26303b", build: 1.1, brow: -0.06, extras(p, k) {
    for (const s of [1, -1]) k.box(p.head, 0.075, 0.026, 0.035, "#241a16", s * 0.034, 0.087, 0.163, 0, 0, s * -0.22);
    k.box(p.chest, 0.3, 0.045, 0.25, "#f2b51d", 0, 0.56, 0.0); k.put(p.chest, new TorusGeometry(0.13, 0.012, 5, 14), "#f2b51d", 0, 0.5, 0.1, 0.9); k.box(p.chest, 0.05, 0.05, 0.04, "#dfe5ea", 0, 0.37, 0.19);
    p.book = k.group(p.arms[0][2], 0, 0.02, 0.06); p.book.rotation.x = 1.1; k.box(p.book, 0.3, 0.38, 0.05, "#8f1f28", 0, 0, 0); k.box(p.book, 0.26, 0.34, 0.055, "#fbfaf5", 0.012, 0, 0.004);
    p.cup = k.group(p.arms[1][2], 0, 0, 0.06); p.cup.rotation.x = 1.5; k.rod(p.cup, 0.05, 0.038, 0.12, "#c98a4b", 0, 0.03, 0); p.cup.visible = false;
  } },
  bro: { skin: "#a5683f", hair: "#15110f", top: "#f2b51d", bottom: "#2b323a", shorts: "#2b323a", tank: true, build: 1.32, shoes: "#c4483c", brow: 0.03, extras(p, k) {
    k.box(p.head, 0.17, 0.05, 0.1, "#15110f", 0, 0.005, 0.09); k.box(p.head, 0.17, 0.1, 0.2, "#15110f", 0, 0.34, -0.01, 0.1);
    k.rod(p.arms[1][2], 0.055, 0.045, 0.2, "#eef2f5", 0, -0.02, 0.06, 1.2); k.rod(p.arms[1][2], 0.058, 0.058, 0.05, "#c4483c", 0, 0.02, 0.16, 1.2);
    for (const a of p.arms) k.rod(a[1], 0.06, 0.06, 0.05, "#c4483c", 0, -0.22, 0);
  } },
  sir: { skin: "#c98d62", hair: "#5b5550", top: "#eef3f8", bottom: "#4a4f63", sleeves: true, belly: true, shoes: "#3a2a20", extras(p, k) {
    k.box(p.chest, 0.07, 0.36, 0.02, "#c4483c", 0, 0.36, 0.215, -0.1); k.box(p.chest, 0.4, 0.05, 0.3, "#3a2a20", 0, 0.08, 0.01);
    for (const s of [1, -1]) k.put(p.head, new TorusGeometry(0.047, 0.009, 5, 14), "#10161c", s * 0.064, 0.17, 0.172); k.box(p.head, 0.03, 0.01, 0.01, "#10161c", 0, 0.175, 0.178);
    k.box(p.chest, 0.1, 0.32, 0.42, "#6d4a2f", -0.36, 0.0, 0); k.box(p.chest, 0.045, 0.76, 0.03, "#6d4a2f", -0.04, 0.32, 0.17, 0, 0, -0.75);
    k.rod(p.arms[0][1], 0.052, 0.052, 0.04, "#f2b51d", 0, -0.22, 0);
  } },
  didi: { skin: "#c08457", hair: "#1d1512", top: "#d8487f", bottom: "#27877f", long: true, build: 0.9, shoes: "#f2b51d", extras(p, k) {
    k.put(p.head, new IcosahedronGeometry(0.1, 1), "#1d1512", 0, 0.3, -0.17); k.box(p.head, 0.09, 0.42, 0.08, "#1d1512", 0, -0.02, -0.2, 0.15); k.put(p.head, new SphereGeometry(0.013, 6, 5), "#c4242e", 0, 0.235, 0.17);
    k.rod(p.chest, 0.1, 0.1, 0.62, "#7a62c9", 0.02, 0.34, -0.26, 0, 0, 0.6); k.box(p.chest, 0.045, 0.72, 0.03, "#fbf3e4", 0, 0.33, 0.165, 0, 0, 0.62);
    phoneIn(p, 1, k);
  } },
  newbie: { skin: "#8f5a38", hair: "#191210", top: "#ff7a3d", bottom: "#5b6773", shorts: "#5b6773", build: 0.8, brow: -0.25, extras(p, k) {
    k.put(p.head, new CylinderGeometry(0.183, 0.183, 0.05, 12), "#eef3f8", 0, 0.225, -0.005); k.box(p.head, 0.24, 0.1, 0.2, "#191210", 0, 0.34, -0.02, 0, 0.3);
    k.put(p.chest, new TorusGeometry(0.12, 0.026, 6, 14), "#1c69d4", 0, 0.62, 0.02, 1.35); k.box(p.chest, 0.3, 0.4, 0.15, "#2f9e5b", 0, 0.33, -0.23);
  } },
};
export const extra = (scene, o) => person(scene, o);
export { barbell, group, put, box };
