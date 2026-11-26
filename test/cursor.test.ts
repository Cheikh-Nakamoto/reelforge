import assert from "node:assert/strict";
import { test } from "node:test";
import { loadStyle } from "../src/lib/style.js";
import type { Beats } from "../src/steps/beats.js";
import { BeatsSchema } from "../src/steps/beats.js";
import { cursorClickCues, graphicRun, planCursor, typingTimes } from "../src/steps/cursor.js";
import { buildHtml, FORMATS } from "../src/steps/html.js";

const base: Beats = {
  duration: 12,
  captions: [], behind: [], mographs: [], sfx: [], cuts: [], fx: [], frames: [], scenes: [], parts: [], notes: [],
} as unknown as Beats;
const src = { width: 1080, height: 1920 };
const html = (mographs: Beats["mographs"], extra: Partial<Beats> = {}) =>
  buildHtml({ beats: { ...base, mographs, ...extra }, style: loadStyle("reel-dynamique"), format: FORMATS["9x16"], src, matte: null, hasCutout: false });

test("typing is the same on every render and its intervals vary", () => {
  const a = typingTimes("xewxew.click/offre", 3, "xewxew.click/offre");
  const b = typingTimes("xewxew.click/offre", 3, "xewxew.click/offre");
  assert.deepEqual(a, b);
  const gaps = a.slice(1).map((x, i) => x - a[i]);
  assert.ok(gaps.every((g) => g > 0));
  assert.ok(new Set(gaps.map((g) => g.toFixed(3))).size > 5, "intervals are not constant");
  assert.notDeepEqual(typingTimes("abcdef", 0, "one").map((x) => x.toFixed(3)), typingTimes("abcdef", 0, "two").map((x) => x.toFixed(3)));
});

test("a separator holds the typing longer than a letter", () => {
  const t = typingTimes("ab.cd", 0, "s");
  const gaps = t.slice(1).map((x, i) => x - t[i]);
  assert.ok(gaps[2] > Math.max(gaps[0], gaps[1], gaps[3]) * 1.0, "the pause comes before the character after the dot");
});

test("typing fits the room it is given", () => {
  const t = typingTimes("une adresse vraiment tres longue.fr", 1, "x", 1.2);
  assert.ok(t[t.length - 1] <= 1 + 1.2 + 1e-9);
});

test("the cursor enters and leaves off the frame, and the click ignites the typing", () => {
  const run = graphicRun({ kind: "url", start: 4, end: 7.2, frame: { W: 1080, H: 1920 }, size: 80 });
  assert.ok(run.enter.fromY >= 1920, "enters from below the frame");
  assert.ok(run.exit.toY >= 1920, "leaves below the frame");
  assert.ok(run.enter.at + run.enter.duration <= run.click + 1e-9, "arrives before it clicks");
  assert.ok(run.click < run.typeFrom && run.typeFrom - run.click < 0.2, "typing starts right after the click");
  assert.ok(run.exit.at + run.exit.duration < 7.2 - 0.34, "gone before the graphic leaves");
});

test("the CTA press is the reaction to the click, on the same frame", () => {
  const out = html([{ id: "mg0", kind: "cta", start: 2, end: 5, text: "Abonne-toi" }]);
  const run = graphicRun({ kind: "cta", start: 2, end: 5, frame: { W: 1080, H: 1920 }, size: 80 });
  const press = new RegExp(`tl\\.to\\("#mg0 \\.cta", \\{ scale: 0\\.93[^}]*\\}, ${run.click}\\)`);
  const tap = new RegExp(`tl\\.to\\("#mg0 \\.cursor", \\{ scale: 0\\.84[^}]*\\}, ${run.click}\\)`);
  assert.match(out, press);
  assert.match(out, tap);
});

test("the URL bar types on the seeded schedule, after the click", () => {
  const out = html([{ id: "mg0", kind: "url", start: 2, end: 5.2, text: "ab.fr" }]);
  const run = graphicRun({ kind: "url", start: 2, end: 5.2, frame: { W: 1080, H: 1920 }, size: 80 });
  const times = typingTimes("ab.fr", run.typeFrom, "ab.fr", run.typeBudget);
  times.forEach((x, k) => assert.ok(out.includes(`tl.set("#mg0 .u${k}", { opacity: 1 }, ${Math.round(x * 1000) / 1000});`), `char ${k}`));
  assert.equal(out, html([{ id: "mg0", kind: "url", start: 2, end: 5.2, text: "ab.fr" }]), "identical across renders");
  assert.doesNotMatch(out, /Math\.random|Date\.now/);
});

test("cursor points: sorted, clamped to the recording's window, dropped with a reason otherwise", () => {
  const dev = [{ id: "dv0", start: 2, end: 10 }];
  const plan = planCursor([
    { id: "c0", target: "dv0", points: [{ x: 0.5, y: 1.4, at: 5, click: true }, { x: 0.2, y: 0.3, at: 3.5, click: false }] },
    { id: "c1", target: "dv9", points: [{ x: 0.5, y: 0.5, at: 4, click: false }] },
    { id: "c2", target: "dv0", points: [{ x: 0.5, y: 0.5, at: 11, click: false }] },
  ], dev);
  assert.equal(plan.kept.length, 1);
  assert.deepEqual(plan.kept[0].points.map((p) => p.at), [3.5, 5]);
  assert.equal(plan.kept[0].points[1].y, 1, "clamped to the screen");
  assert.equal(plan.notes.length, 2);
});

test("a click point in the beats yields a click cue at its instant, once", () => {
  const cues = cursorClickCues([{ id: "c0", target: "dv0", points: [{ x: 0.5, y: 0.5, at: 5, click: true }, { x: 0.5, y: 0.5, at: 6, click: false }] }],
    [{ at: 5.02 }]);
  assert.deepEqual(cues, []);
  assert.deepEqual(cursorClickCues([{ id: "c0", target: "dv0", points: [{ x: 0.5, y: 0.5, at: 5, click: true }] }], []), [{ kind: "click", at: 5 }]);
});

test("beats accept a cursor field, empty by default", () => {
  const b = BeatsSchema.parse({ ...base });
  assert.deepEqual(b.cursor, []);
});

test("the cursor of a screen recording rides inside the device", () => {
  const out = buildHtml({
    beats: { ...base, parts: [{ name: "s", kind: "screen", start: 2, end: 10 }], cursor: [{ id: "c0", target: "dv0", points: [{ x: 0.4, y: 0.5, at: 4, click: true }] }] } as Beats,
    style: loadStyle("reel-dynamique"), format: FORMATS["9x16"], src, matte: null, hasCutout: false,
    devices: [{ src: "assets/s.mp4", start: 2, end: 10, from: 0, role: "screen" }],
  });
  assert.match(out, /id="dv0c0"/);
  assert.match(out, /tl\.to\("#dv0c0", \{ scale: 0\.84[^}]*\}, 4\)/);
  assert.match(out, /tl\.set\("#dv0c0", \{[^}]*y: \d+/, "enters from beyond the screen");
  // hyperframes check: left/top tweens snap to device pixels under seek-by-frame capture; only transforms move it.
  const tweens = out.split("\n").filter((l) => l.includes('"#dv0c0"')).join("\n");
  assert.doesNotMatch(tweens, /\b(left|top)\s*:/);
  // 9:16 phone: the screen is 0.72 H high less its bezel; the enter y is 1.16 of it.
  const m = tweens.match(/tl\.set\("#dv0c0", \{ x: (\d+), y: (\d+) \}/);
  assert.ok(m && Number(m[2]) > 1920 * 0.72, `enters below the screen: ${m?.[0]}`);
});

test("a screen device paints above the orbit scene that wraps the rush (it was hidden under it)", () => {
  const out = buildHtml({
    beats: { ...base, parts: [{ name: "s", kind: "screen", start: 2, end: 10 }] } as Beats,
    style: loadStyle("reel-dynamique"), format: FORMATS["9x16"], src, matte: null, hasCutout: false,
    devices: [{ src: "assets/s.mp4", start: 2, end: 10, from: 0, role: "screen" }],
  });
  // #frame-cut and #orbit-scene (which wraps the three planes when a word orbits) are both z 3.
  const orbit = Number(out.match(/#frame-cut \{ z-index: (\d+)/)?.[1]);
  const dev = Number(out.match(/id="dv0" class="devstage[^"]*"[^>]*z-index:(\d+)/)?.[1]);
  assert.ok(dev > orbit, `device z ${dev} must exceed orbit-scene z ${orbit}`);
});

test("a short CTA (1.7 s, the fixture's) still sees the cursor gone before the graphic leaves", () => {
  const run = graphicRun({ kind: "cta", start: 15.15, end: 16.88, frame: { W: 1080, H: 1920 }, size: 80 });
  assert.ok(run.exit.at + run.exit.duration <= 16.88 - 0.34 + 1e-9);
  assert.ok(run.click > run.enter.at + run.enter.duration, "it has arrived when it clicks");
});
