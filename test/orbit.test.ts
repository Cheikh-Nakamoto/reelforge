import assert from "node:assert/strict";
import { test } from "node:test";
import { loadStyle, StyleSchema } from "../src/lib/style.js";
import { BeatsSchema, type Beats } from "../src/steps/beats.js";
import { fillPlateFilter } from "../src/steps/plate.js";
import { orbitScale, planOrbit } from "../src/steps/orbit.js";

const behind = [
  { id: "bh0", text: "budget", start: 5.5, end: 7.1 },
  { id: "bh1", text: "2000", start: 11, end: 12.6 },
];
const style = loadStyle("reel-dynamique");

test("default orbit stays inside the limits that keep the plate's artefacts invisible", () => {
  const { moves } = planOrbit(behind, [], style);
  assert.equal(moves.length, 2);
  for (const m of moves) {
    assert.ok(Math.abs(m.deg) <= 2, `amplitude ${m.deg}`);
    assert.ok(m.depth <= 150, `depth ${m.depth}`);
  }
  assert.ok(moves[0].deg * moves[1].deg < 0, "successive words turn opposite ways");
});

test("style: amplitude and depth are validated, 0 turns the orbit off", () => {
  assert.equal(StyleSchema.parse({ name: "x" }).behind.orbit.amplitude, 1.5);
  assert.equal(StyleSchema.parse({ name: "x" }).behind.orbit.depth, 80);
  assert.throws(() => StyleSchema.parse({ name: "x", behind: { orbit: { amplitude: 9 } } }));
  assert.throws(() => StyleSchema.parse({ name: "x", behind: { orbit: { depth: 900 } } }));
  const off = loadStyle("reel-dynamique", { behind: { orbit: { amplitude: 0 } } });
  assert.deepEqual(planOrbit(behind, [], off).moves, []);
});

test("beats.json: a word's orbit is editable (degrees, signed, 0 = off) and bounded", () => {
  const base = { duration: 10, captions: [], mographs: [], sfx: [], cuts: [], fx: [], frames: [], scenes: [], parts: [], notes: [] };
  const ok = BeatsSchema.parse({ ...base, behind: [{ ...behind[0], orbit: -1.5 }] });
  assert.equal(ok.behind[0].orbit, -1.5);
  assert.throws(() => BeatsSchema.parse({ ...base, behind: [{ ...behind[0], orbit: 20 }] }));
  const edited = [{ ...behind[0], orbit: -1.5 }, { ...behind[1], orbit: 0 }];
  const { moves } = planOrbit(edited, [], style);
  assert.deepEqual(moves.map((m) => [m.id, m.deg]), [["bh0", -1.5]]);
});

test("a word whose window has no plate gets no orbit", () => {
  const { moves } = planOrbit(behind, [], style, new Set(["bh1"]));
  assert.deepEqual(moves.map((m) => m.id), ["bh1"]);
});

test("a camera effect inside the window cancels the orbit, and says so", () => {
  const fx = [{ id: "fx0", kind: "shake", at: 5.9, duration: 1.0 }] as Beats["fx"];
  const { moves, notes } = planOrbit(behind, fx, style);
  assert.deepEqual(moves.map((m) => m.id), ["bh1"]);
  assert.match(notes[0], /bh0|budget/);
  // A flash is an overlay, not a camera move: it may share the window.
  const flash = [{ id: "fx1", kind: "flash", at: 6, duration: 0.2 }] as Beats["fx"];
  assert.equal(planOrbit(behind, flash, style).moves.length, 2);
});

test("the extra scale covers the strip the turned plate uncovers", () => {
  const s = orbitScale(2, 80, 1080);
  assert.ok(s > 1 && s < 1.06, String(s));
  assert.ok(orbitScale(-2, 80, 1080) === s, "symmetric");
});

test("plate fill: dilates the hole, then divides a blurred colour by a blurred alpha", () => {
  const f = fillPlateFilter(6);
  assert.equal((f.match(/erosion/g) ?? []).length, 6, "one dilation of the hole, shared by the fill and the plate's alpha");
  assert.match(f, /blend=all_expr='min\(65535,A\*65535\/max\(B,1\)\)'/);
  assert.match(f, /gblur/);
  assert.match(f, /format=gbrp16le/, "gbrpf32le gives wrong colours (ticket 0012)");
});

test("a punch on the word's first frames only delays the turn: it starts when the punch is over", () => {
  const fx = [{ id: "fx0", kind: "zoomPunch", at: 5.5, duration: 0.3 }] as Beats["fx"];
  const m = planOrbit(behind, fx, style).moves.find((x) => x.id === "bh0")!;
  assert.ok(m.start >= 5.8 && m.end === 7.1, `${m.start}-${m.end}`);
  assert.ok(m.end - m.start >= 0.6);
});

test("a colour pop (on every behind-word by default) does not block the orbit", () => {
  const fx = [{ id: "fx2", kind: "colorPop", at: 5.5, duration: 1.6 }] as Beats["fx"];
  assert.equal(planOrbit(behind, fx, style).moves.length, 2);
});
