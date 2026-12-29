// Redraws public/assets/gym/*.webp after a change to gym.js: npm run build:stills
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { rolldown } from "rolldown";

const bundle = await rolldown({ input: "website/stills.js" });
const { output } = await bundle.generate({ format: "esm" });
const server = createServer((req, res) => {
  const js = req.url === "/stills.js";
  const page = req.url === "/";
  res.setHeader("content-type", js ? "text/javascript" : page ? "text/html" : "font/woff2");
  try { res.end(js ? output[0].code : readFileSync(page ? "website/stills.html" : `.${req.url}`)); } catch { res.writeHead(404).end(); }
}).listen(0);
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
mkdirSync("public/assets/gym", { recursive: true });
await Promise.all(Object.entries({
  "gym-wide": () => window.still(1600, 1000, false),
  "gym-tall": () => window.still(720, 1280, true),
  "gym-panel": () => window.still(1600, 700, false, [560, 250]),
  "plate-steel": () => window.disc(0x56616d),
  "plate-black": () => window.disc(0x1b2127),
  "plate-blue": () => window.disc(0x1557b8),
}).map(async ([name, draw]) => {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(name, e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.disc);
  const data = Buffer.from((await page.evaluate(draw)).split(",")[1], "base64");
  writeFileSync(`public/assets/gym/${name}.webp`, data);
  console.log(name, Math.round(data.length / 1024) + " KB");
}));
await browser.close();
server.close();
