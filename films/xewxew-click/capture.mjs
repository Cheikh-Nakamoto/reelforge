// Screen recordings of the public pages of https://xewxew.click, phone viewport (390×844). Only reads public pages:
// no login, no form is filled or sent. Output: $OUT (default ~/xewxew-medias/captures/click), never versioned.
//   node capture.mjs [pitch|modeles|etapes]...
import puppeteer from "puppeteer-core";
import { globSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { homedir } from "node:os";
import { join } from "node:path";

const OUT = process.env.OUT ?? join(homedir(), "xewxew-medias", "captures", "click");
const SITE = process.env.SITE ?? "https://xewxew.click";
mkdirSync(OUT, { recursive: true });
const exe = globSync(join(homedir(), ".cache/hyperframes/chrome/chrome-headless-shell/linux-*/chrome-headless-shell-linux64/chrome-headless-shell"))[0];

/**
 * Frame-by-frame recorder. A scroll is computed frame by frame (virtual time, eased), so it is smooth whatever the
 * screenshot speed; a pause is captured in real time, each frame lasting as long as it really took. The frames are
 * joined by FFmpeg at their own durations, then resampled to 30 fps.
 */
class Rec {
  frames = [];
  dir = mkdtempSync(join(tmpdir(), "xewxew-cap-"));
  constructor(page) { this.page = page; }
  async shot(dur) {
    const file = join(this.dir, `f${String(this.frames.length).padStart(6, "0")}.jpg`);
    await this.page.screenshot({ path: file, type: "jpeg", quality: 92 });
    this.frames.push({ file, dur });
  }
  async wait(ms) {
    const t0 = Date.now();
    let last = t0;
    while (Date.now() - t0 < ms) {
      await this.shot(0);
      const now = Date.now();
      this.frames.at(-1).dur = (now - last) / 1000;
      last = now;
    }
  }
  async scrollTo(y, ms) {
    const y0 = await this.page.evaluate(() => scrollY);
    const n = Math.max(1, Math.round((ms / 1000) * 30));
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    for (let i = 1; i <= n; i++) {
      await this.page.evaluate((v) => scrollTo(0, v), y0 + (y - y0) * ease(i / n));
      await this.shot(1 / 30);
    }
  }
  encode(out) {
    const list = this.frames.map((f) => `file '${f.file}'\nduration ${Math.max(f.dur, 0.001).toFixed(4)}`).join("\n");
    writeFileSync(join(this.dir, "list.txt"), list + `\nfile '${this.frames.at(-1).file}'\n`);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(this.dir, "list.txt"),
      "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "14", "-preset", "slow", "-an", out]);
    rmSync(this.dir, { recursive: true, force: true });
  }
}

const anchorY = (page, text) => page.evaluate((text) => {
  const el = [...document.querySelectorAll("h1,h2,h3")].find((e) => e.textContent.includes(text));
  return el ? Math.max(0, el.getBoundingClientRect().top + scrollY - 80) : null;
}, text);

const flows = {
  // 1. The pitch: hero, then the promise below it.
  async pitch(page, r) {
    await page.goto(SITE + "/", { waitUntil: "networkidle2" });
    await r.wait(2500);
    await r.scrollTo(await anchorY(page, "Vous organisez") ?? 800, 3500);
    await r.wait(1200);
    await r.scrollTo(await anchorY(page, "trois étapes") ?? 1800, 4500);
    await r.wait(2000);
  },
  // 2. The two templates, each scrolled top to bottom.
  async modeles(page, r) {
    for (const m of ["elegance", "douceur"]) {
      await page.goto(`${SITE}/modeles/${m}`, { waitUntil: "networkidle2" });
      await r.wait(2000);
      const h = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      await r.scrollTo(h, 9000);
      await r.wait(1000);
    }
  },
  // 3. The three steps, the offers, the questions, the closing line.
  async etapes(page, r) {
    await page.goto(SITE + "/", { waitUntil: "networkidle2" });
    await r.wait(1500);
    for (const [t, ms] of [["trois étapes", 3500], ["Des modèles", 5000], ["Une formule", 5000], ["Questions", 4500], ["prochain événement", 4500]]) {
      const y = await anchorY(page, t);
      if (y != null) await r.scrollTo(y, ms);
      await r.wait(1800);
    }
  },
};

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(flows);
const browser = await puppeteer.launch({ executablePath: exe, args: ["--no-sandbox"] });
for (const name of wanted) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const file = join(OUT, `${name}.mp4`);
  const r = new Rec(page);
  await flows[name](page, r);
  r.encode(file);
  await page.close();
  console.log("recorded", file);
}
await browser.close();
