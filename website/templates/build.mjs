// Bundles the scripts of the gym website templates. Run it with npm run build:templates
import { rmSync } from "node:fs";
import { rolldown } from "rolldown";
const out = "public/build-your-website/js"; rmSync(out, { recursive: true, force: true });
const names = (process.env.ONLY ?? "iron steel plate bell titan pulse rope bloom").split(" ");
const { output } = await (await rolldown({ input: Object.fromEntries(names.map((n) => [n, `website/templates/${n}.entry.js`])) })).write({ dir: out, format: "esm", minify: true, entryFileNames: "[name].js", chunkFileNames: "shared-[hash].js" });
for (const o of output) console.log(o.fileName, Math.round(o.code.length / 1024) + " KB");
