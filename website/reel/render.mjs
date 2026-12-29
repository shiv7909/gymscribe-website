// Makes gymscribe-reel.mp4 (needs Chrome and GStreamer).   node website/reel/render.mjs <work folder>
// Only some pictures, to check them:                       node website/reel/render.mjs <work folder> 1 4.5 7
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";
import { rolldown } from "rolldown";
import { FPS, LENGTH } from "./cues.js";

const [out, ...only] = process.argv.slice(2);
if (!out) throw new Error("Give a folder for the pictures.");
const here = new URL(".", import.meta.url).pathname, fonts = `${here}../../public/assets/fonts/`;
mkdirSync(`${out}/frames`, { recursive: true });
const { output } = await (await rolldown({ input: `${here}reel.js` })).generate({ format: "esm" });
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Lexend;src:url(/lexend.woff2);font-weight:100 900}@font-face{font-family:LexendRupee;src:url(/lexend-rupee.woff2);font-weight:100 900}
@font-face{font-family:Kalam;src:url(/kalam.woff2)}</style><script type="module" src="/reel.js"></script>`;
const server = createServer(async (req, res) => {
  if (req.method === "POST") { const parts = []; for await (const part of req) parts.push(part); writeFileSync(`${out}/frames/${req.url.split("/").pop()}`, Buffer.concat(parts)); return res.end(); }
  if (req.url === "/") return res.setHeader("content-type", "text/html").end(html);
  if (req.url === "/reel.js") return res.setHeader("content-type", "text/javascript").end(output[0].code);
  try { res.end(readFileSync(req.url.startsWith("/screens/") ? here + req.url.slice(1) : fonts + req.url.slice(1))); } catch { res.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
const times = only.length ? only.map((t) => [+t, `check-${t}.jpg`]) : Array.from({ length: FPS * LENGTH }, (_, i) => [i / FPS, `${String(i).padStart(5, "0")}.jpg`]);
let next = 0;
await Promise.all(Array.from({ length: Math.min(3, times.length) }, async () => {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message)); page.on("console", (m) => m.type() === "error" && console.error(m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
  while (next < times.length) { const [t, name] = times[next++]; await page.evaluate(([a, b]) => window.save(a, b), [t, name]); if (next % 300 === 0) console.log(next, "of", times.length); }
}));
await browser.close(); server.close();
if (!only.length) {
  execFileSync("node", [`${here}sound.mjs`, `${out}/sound.wav`], { stdio: "inherit" });
  execFileSync("gst-launch-1.0", ["-q", "mp4mux", "name=m", "faststart=true", "!", "filesink", `location=${out}/gymscribe-reel.mp4`,
    "multifilesrc", `location=${out}/frames/%05d.jpg`, "index=0", `caps=image/jpeg,framerate=${FPS}/1`, "!", "jpegdec", "!", "videoconvert", "!", "video/x-raw,format=I420,colorimetry=bt709", "!",
    "x264enc", "bitrate=9000", "speed-preset=medium", "key-int-max=60", "!", "video/x-h264,profile=high", "!", "h264parse", "!", "queue", "!", "m.",
    "filesrc", `location=${out}/sound.wav`, "!", "wavparse", "!", "audioconvert", "!", "avenc_aac", "bitrate=192000", "!", "aacparse", "!", "queue", "!", "m."], { stdio: "inherit" });
}
