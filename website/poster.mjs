// Takes the still pictures that stand in for the 3D while it loads. Run after changing the 3D:  node website/poster.mjs
// Needs Playwright with Chromium, and ffmpeg.
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = path.join(ROOT, "assets/site"), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "poster-"));
const server = spawn("python3", ["-m", "http.server", "8129", "-d", ROOT], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
// the scene is sized by the height of the screen, so one still per layout fits every width
// [name, width of the page, width kept around the middle of the scene, where that middle is, quality]
const H = 1000, STILLS = [["hero-wide", 2000, 1240, 0.69, 72], ["hero-tablet", 1140, 1140, 0.5, 68], ["hero-phone", 1140, 700, 0.5, 68]];
try {
  await Promise.all(STILLS.map(async ([name, width, keep, middle, quality]) => {
    const page = await (await browser.newContext({ viewport: { width, height: H }, reducedMotion: "reduce" })).newPage();
    // this drawing is done by the processor, which the page itself would refuse
    await page.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, o) { if (o) delete o.failIfMajorPerformanceCaveat; return real.call(this, kind, o); }; });
    // no words, no top bar, and no cut in the cloth: the page makes the cut itself
    await page.route("http://localhost:8129/", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace('class="shop"', 'class="x"').replace("</style>", ".nav,.beat-copy{visibility:hidden}</style>") }); });
    await page.goto("http://localhost:8129/"); await page.waitForSelector("html.live", { timeout: 15000 }); await page.waitForTimeout(600);
    const png = path.join(TMP, name + ".png"); await page.screenshot({ path: png, timeout: 60000 });
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-vf", `crop=${keep}:${H}:${Math.round(width * middle - keep / 2)}:0`, "-c:v", "libwebp", "-quality", String(quality), "-compression_level", "6", path.join(OUT, name + ".webp")]);
  }));
} finally { await browser.close(); server.kill(); }
