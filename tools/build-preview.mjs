// node tools/build-preview.mjs <outdir>: one page with relative paths, after `npm run build`.
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
const out = process.argv[2]; rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, "fonts"), { recursive: true });
await build({ entryPoints: ["tools/preview-entry.tsx"], bundle: true, minify: true, format: "esm", target: "es2022", outfile: join(out, "app.js"), jsx: "automatic", tsconfig: "tsconfig.json",
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_ASSET_BASE": '""' }, legalComments: "none" });
const html = readFileSync("out/index.html", "utf8"), dir = "out/_next/static";
const files = readdirSync(dir, { recursive: true }).map((f) => join(dir, f));
let css = files.filter((f) => f.endsWith(".css")).map((f) => readFileSync(f, "utf8")).join("\n");
const keep = new Set();
css = css.replace(/@font-face\{[^}]*\}/g, (f) => (/latin-(opsz|wght)-normal/.test(f) ? f : ""))
  .replace(/url\(["']?([^)"']+\.woff2)["']?\)/g, (_, u) => { keep.add(basename(u)); return `url(fonts/${basename(u)})`; });
for (const f of files) if (keep.has(basename(f))) cpSync(f, join(out, "fonts", basename(f)));
cpSync("public/terrain", join(out, "terrain"), { recursive: true }); cpSync("public/stills", join(out, "stills"), { recursive: true });
const body = html.match(/<body[^>]*>(.*)<\/body>/s)[1].replace(/<script\b.*?<\/script>/gs, "").replaceAll('"/Rolf-Garces', '"Rolf-Garces').replaceAll("url(/stills", "url(stills");
writeFileSync(join(out, "index.html"), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Ridge to Reef portfolio</title><meta name="claude:search" content="Personal portfolio website of a full-stack software engineer. Visitors scroll through one continuous 3D landscape, from a misty mountain ridge at sunset over rice paddies and a lamplit coastal town to a night sea and the deep seabed, while reading experience, projects, thesis and contact details. Dark, cinematic, serif headings."><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root">${body}</div><script type="module" src="app.js"></script></body></html>`);
console.log(readdirSync(out, { recursive: true }).join("\n"));
