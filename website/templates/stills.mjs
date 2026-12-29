// Redraws public/build-your-website/img/*.webp: node website/templates/stills.mjs [name…]
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { rolldown } from "rolldown";
const { output } = await (await rolldown({ input: "website/templates/stills.js" })).generate({ format: "esm" });
const html = `<!doctype html><link rel="icon" href="data:,"><style>@font-face{font-family:Archivo;src:url(/archivo.woff2);font-weight:400 900}@font-face{font-family:"League Gothic";src:url(/league-gothic.woff2)}@font-face{font-family:Kanit;src:url(/kanit.woff2);font-weight:700;font-style:italic}@font-face{font-family:Lexend;src:url(/archivo.woff2);font-weight:400 900}</style><script type="module" src="/s.js"></script>`;
const server = createServer((req, res) => { if (req.url === "/") return res.setHeader("content-type", "text/html").end(html); if (req.url === "/s.js") return res.setHeader("content-type", "text/javascript").end(output[0].code); try { res.end(readFileSync("public/build-your-website/fonts" + req.url)); } catch { res.writeHead(404).end(); } }).listen(0);
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] } : { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), page = await browser.newPage(); page.on("pageerror", (e) => console.error(e.message)); page.on("console", (m) => m.type() === "error" && console.error(m.text().slice(0, 900)));
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction(() => window.names);
for (const name of process.argv.length > 2 ? process.argv.slice(2) : await page.evaluate(() => window.names)) { const data = Buffer.from((await page.evaluate((n) => window.still(n), name)).split(",")[1], "base64"); writeFileSync(`public/build-your-website/img/${name}.webp`, data); console.log(name, Math.round(data.length / 1024) + " KB"); }
await browser.close(); server.close();
