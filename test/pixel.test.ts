import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { ROOT } from "../src/lib/project.js";
import { loadStyle } from "../src/lib/style.js";
import { proposeEffects } from "../src/steps/effects.js";
import { PIXELFX_COMMIT, PIXEL_FX, drawPixelFrames, pixelSheet, pixelSheets } from "../src/steps/pixel.js";

const beats = {
  duration: 20,
  behind: [{ id: "bh0", text: "budget", start: 5, end: 6.3 }],
  mographs: [
    { id: "mg0", kind: "counter" as const, start: 12, end: 14, text: "50" },
    { id: "mg1", kind: "badge" as const, start: 15, end: 16.5, text: "Astuce" },
  ],
  cuts: [2.5, 7, 8.1, 10, 16],
};
const none = { strongWord: "none", cuts: "none", lightLeaks: 0, colorPop: false, rgbSplit: false, ladder: 0, keywords: [] };

test("no pixel art unless the style asks for it", () => {
  for (const s of ["cinematic", "tech-explainer", "reel-dynamique"]) {
    const fx = proposeEffects([], beats, loadStyle(s));
    assert.deepEqual(fx.filter((f) => f.kind.startsWith("pixel")), [], s);
    assert.deepEqual(pixelSheets(loadStyle(s), 1080, 1920, fx), [], s);
  }
});

test("a pixel hit dresses a graphic's impact and never adds a moment", () => {
  const on = loadStyle("reel-dynamique", { effects: { ...none, strongWord: "zoomPunch" }, pixel: { hit: "confetti" } });
  const hits = proposeEffects([], beats, on).filter((f) => f.kind === "pixelHit");
  assert.deepEqual(hits.map((h) => [h.at, h.duration]), [[12, PIXEL_FX.confetti.duration]], "on the counter only");
  const quiet = loadStyle("reel-dynamique", { effects: none, pixel: { hit: "confetti" } });
  assert.deepEqual(proposeEffects([], beats, quiet), [], "no impact, no hit");
});

test("a pixel wipe is half-way exactly on its cut, within the budget", () => {
  const style = loadStyle("reel-dynamique", { effects: { ...none, cuts: "pixelWipe", cutEvery: 1, maxPer10s: 2 } });
  const wipes = proposeEffects([], beats, style);
  assert.ok(wipes.length > 1 && wipes.every((f) => f.kind === "pixelWipe"));
  for (const f of wipes) {
    assert.ok(beats.cuts.some((c) => Math.abs(f.at + f.duration / 2 - c) < 0.002), `wipe at ${f.at}`);
    assert.ok(wipes.filter((g) => Math.abs(g.at - f.at) < 5).length <= 2);
  }
});

test("the table repeats the vendored modules' own figures", async () => {
  for (const [name, v] of Object.entries(PIXEL_FX)) {
    const m = (await import(pathToFileURL(join(ROOT, "templates/vendor/pixelfx", v.file)).href)).meta;
    assert.deepEqual([...m.size], v.size, name);
    if (v.size[0] !== 320) assert.deepEqual([...m.origin], v.origin, name);
  }
  assert.ok(readFileSync(join(ROOT, "templates/vendor/pixelfx/README.md"), "utf8").includes(PIXELFX_COMMIT));
});

for (const wipe of ["diamond-wipe", "pixel-dissolve"] as const) {
  for (const [W, H] of [[1080, 1920], [1920, 1080]] as const) {
    test(`${wipe} ${W}x${H}: covers the frame on the cut, leaves it clear at both ends, same twice`, async () => {
      const sheet = pixelSheet("pixelWipe", loadStyle("reel-dynamique", { pixel: { wipe } }), W, H);
      assert.ok(sheet.w * sheet.scale >= W && sheet.h * sheet.scale >= H);
      const frames = await drawPixelFrames(sheet, ["#101020", "#ff4d8d", "#ffffff"]);
      const holes = (b: Buffer) => { let n = 0; for (let i = 3; i < b.length; i += 4) if (b[i]! < 255) n++; return n; };
      const inked = (b: Buffer) => { let n = 0; for (let i = 3; i < b.length; i += 4) if (b[i]!) n++; return n / (b.length / 4); };
      // The cut falls between frames 13 and 14: both sides of it are hidden.
      for (const i of [12, 13, 14]) assert.equal(holes(frames[i]!), 0, `frame ${i}`);
      assert.ok(inked(frames[0]!) < 0.1, `first ${inked(frames[0]!)}`);
      assert.ok(inked(frames.at(-1)!) < 0.05, `last ${inked(frames.at(-1)!)}`);
      const again = await drawPixelFrames(sheet, ["#101020", "#ff4d8d", "#ffffff"]);
      assert.ok(frames.every((f, i) => f.equals(again[i]!)));
    });
  }
}
