import assert from "node:assert/strict";
import { test } from "node:test";
import { loadStyle } from "../src/lib/style.js";
import { BeatsSchema, type Beats } from "../src/steps/beats.js";
import { buildHtml, FORMATS } from "../src/steps/html.js";
import { planProducts } from "../src/steps/product.js";

const base: Beats = {
  duration: 20, captions: [], behind: [], mographs: [], sfx: [], cuts: [], fx: [], frames: [], scenes: [], parts: [], notes: [],
  camera: [], spaces: [], devices: [], hovers: [], cursor: [], products: [],
};
const vertical = { width: 1080, height: 1920 };
const style = loadStyle("reel-dynamique");
const slot = { src: "assets/part-1.mp4", start: 3, end: 11, from: 0, role: "screen" as const, kind: "phone" as const, aspect: 0.46 };
const html = (beats: Beats, devices: Parameters<typeof buildHtml>[0]["devices"], fmt: keyof typeof FORMATS = "9x16") =>
  buildHtml({ beats, style, format: FORMATS[fmt], src: vertical, matte: null, hasCutout: false, devices });

const facts = (extra: object = {}) => ({ target: "dv0", kind: "phone" as const, role: "screen" as const, start: 3, end: 9, ...extra });

test("a screen part on a phone, long enough, becomes a product shot; short ones, B-roll and browsers do not", () => {
  assert.deepEqual(planProducts([facts()], [], "dark", 3).kept.map((p) => [p.target, p.background]), [["dv0", "dark"]]);
  assert.equal(planProducts([facts({ end: 6.5 })], [], "dark", 3).kept.length, 0, "3.5 s is too short for an orbit and a push");
  assert.equal(planProducts([facts({ role: "broll" })], [], "dark", 3).kept.length, 0, "B-roll keeps the bubble layout");
  assert.equal(planProducts([facts({ kind: "browser" })], [], "dark", 3).kept.length, 0, "a browser has its own 3D");
  assert.equal(planProducts([facts()], [], "none", 3).kept.length, 0, "the style turns the default off");
  assert.equal(planProducts([facts()], [], "light", 3).kept[0].background, "light");
});

test("one hero by default; the budget of 3D effects caps hand edits and says so", () => {
  const two = [facts(), facts({ target: "dv1", start: 12, end: 18 })];
  assert.deepEqual(planProducts(two, [], "dark", 3).kept.map((p) => p.target), ["dv0"], "one hero shot, not a crowd");
  const only = planProducts(two, [{ id: "p1", target: "dv1", background: "dark" }], "dark", 3);
  assert.deepEqual(only.kept.map((p) => p.target), ["dv1"], "the editor's list replaces the default hero");
  const both = planProducts(two, [{ id: "p1", target: "dv1", background: "dark" }, { id: "p0", target: "dv0", background: "dark" }], "dark", 3);
  assert.deepEqual(both.kept.map((p) => p.target), ["dv0", "dv1"], "an explicit list may name two");
  const none = planProducts(two, [], "dark", 0);
  assert.equal(none.kept.length, 0);
  assert.match(none.notes.join(" "), /budget/);
  const capped = planProducts(two, [{ id: "p1", target: "dv1", background: "dark" }, { id: "p0", target: "dv0", background: "dark" }], "dark", 1);
  assert.equal(capped.kept.length, 1);
  assert.match(capped.notes.join(" "), /budget/);
});

test("hand edits: background, title, refusal of the default, and bad targets are dropped with a note", () => {
  const o = (extra: object) => ({ id: "p0", target: "dv0", background: "light" as const, ...extra });
  const light = planProducts([facts()], [o({ title: "Studio" })], "dark", 3);
  assert.equal(light.kept[0].background, "light");
  assert.equal(light.kept[0].title, "Studio");
  assert.equal(planProducts([facts()], [o({ background: "none" })], "dark", 3).kept.length, 0, "none refuses the default");
  assert.equal(planProducts([facts()], [o({ target: "dv9" })], "dark", 3).notes.length, 1);
  const bro = planProducts([facts({ kind: "browser" })], [o({})], "dark", 3);
  assert.equal(bro.kept.length, 0);
  assert.match(bro.notes.join(" "), /téléphone/);
  const long = planProducts([facts()], [o({ title: "Un titre bien trop long pour tenir en une ligne" })], "dark", 3);
  assert.equal(long.kept[0].title, undefined, "a title that cannot fit on a line is dropped, not squeezed");
  assert.equal(long.notes.length, 1);
  // an edit on a slot too short still works: the editor knows better, but it needs room for the orbit
  assert.equal(planProducts([facts({ end: 5 })], [o({})], "dark", 3).kept.length, 0);
});

test("the schema reads old beats (no products) and the new field", () => {
  assert.deepEqual(BeatsSchema.parse({ duration: 1, captions: [], behind: [], mographs: [], sfx: [] }).products, []);
  const nu = BeatsSchema.parse({ duration: 1, captions: [], behind: [], mographs: [], sfx: [], products: [{ id: "p0", target: "dv0", background: "light", title: "Studio" }] });
  assert.equal(nu.products[0].background, "light");
});

test("the composition: black ground, one orbit one way, a glass sweep, a contact shadow, a floor reflection, a title letter by letter, a macro push", () => {
  const out = html({ ...base, products: [{ id: "p0", target: "dv0", background: "dark", title: "Studio" }] }, [slot]);
  assert.match(out, /<div id="dv0" class="devstage devprod devdark"/);
  assert.match(out, /class="pshadow"/);
  assert.match(out, /class="pglass"/);
  assert.match(out, /-webkit-box-reflect: below/);
  // title: one span per letter, on a wrapper that is not blurred in a tween with opacity
  assert.equal((out.match(/<span class="ptl-l">/g) ?? []).length, 6);
  assert.match(out, /tl\.set\("#dv0 \.ptl-l", \{ opacity: 0, y: /);
  assert.match(out, /tl\.to\("#dv0 \.ptl-l", \{ opacity: 1, y: 0, duration: [\d.]+, ease: "power3\.out", stagger: [\d.]+ \}, [\d.]+\)/);
  // orbit: a single yaw tween on the phone after the entry, one direction, ending square to the screen
  const lines = out.split("\n").filter((l) => /tl\.\w+\(/.test(l) && l.includes("#dv0"));
  const entry = lines.find((l) => l.includes("tl.fromTo") && l.includes('"#dv0 .phone"'))!;
  const yaw0 = Number(/\{ rotationY: (-?\d+)/.exec(entry)![1]);
  const landed = Number(/\}, \{ rotationY: (-?\d+)/.exec(entry)![1]);
  const orbit = lines.filter((l) => l.includes('"#dv0 .phone"') && /rotationY/.test(l) && !l.includes("fromTo"));
  assert.equal(orbit.length, 1, "one orbit, no second turn back");
  const yaw1 = Number(/rotationY: (-?\d+)/.exec(orbit[0])![1]);
  assert.equal(yaw1, 0, "the orbit ends square to the screen");
  assert.ok(Math.sign(yaw1 - landed) === Math.sign(landed - yaw0) || landed === yaw0, "entry and orbit turn the same way");
  assert.match(orbit[0], /ease: "power2\.inOut"/);
  // macro push: on Z, towards the viewer (the entry came from -Z), in the last 1.4 s, accelerating into the cut
  const push = lines.find((l) => l.includes('"#dv0 .phone"') && /z: (\d+)/.test(l) && !l.includes("fromTo"))!;
  const z = Number(/z: (\d+)/.exec(push)![1]);
  assert.ok(z >= 800, "the push comes in to the screen");
  assert.match(push, /ease: "power3\.in"/);
  assert.match(push, /\}, 9\.6\);$/, "starts 1.4 s before the end (11 s)");
  assert.ok(!lines.some((l) => /scale: 1\.35, z: 260/.test(l)), "the phone's own exit is replaced by the push");
  // glass sweep: once, a background position tween on the glass
  assert.equal(lines.filter((l) => /tl\.to\("#dv0 \.pglass"/.test(l)).length, 1, "one pass of light, after a baseline");
  // blur still on the wrapper only, never with opacity; nothing on the video, nothing on a camera level
  assert.ok(!lines.some((l) => l.includes("filter") && l.includes("opacity")));
  assert.ok(!lines.some((l) => /#dv0v"/.test(l)));
  assert.ok(!/\.shake|\.cam|\.push/.test(lines.join("\n")));
});

test("the light ground is a white stage with a dark shadow; no title, no title element", () => {
  const out = html({ ...base, products: [{ id: "p0", target: "dv0", background: "light" }] }, [slot]);
  assert.match(out, /class="devstage devprod devlight"/);
  assert.match(out, /\.devlight \{ background: #f5f5f7/);
  assert.doesNotMatch(out, /class="ptl/);
});

test("a hand-edited product on a browser or a short slot is ignored, and the phone keeps its normal turn", () => {
  const plain = html({ ...base, products: [{ id: "p0", target: "dv0", background: "dark" }] }, [{ ...slot, end: 5 }]);
  assert.doesNotMatch(plain, /devprod/);
  assert.match(plain, /tl\.to\("#dv0 \.phone", \{ scale: 1\.35, z: 260/);
});

test("the product shot is a 3D effect: the rig skips it and the browser/rig budgets shrink", () => {
  const out = html({
    ...base,
    products: [{ id: "p0", target: "dv0", background: "dark" }],
    camera: [{ id: "c0", at: 5, duration: 2, move: "dolly", target: "dv0" }],
  }, [slot]);
  assert.doesNotMatch(out, /#dv0 \.rigcam/, "no rig move on a product shot: it has its own camera");
});

test("the 16:9 format puts the title beside the phone, not over it", () => {
  const out = buildHtml({ beats: { ...base, products: [{ id: "p0", target: "dv0", background: "dark", title: "Studio" }] }, style, format: FORMATS["16x9"], src: { width: 1920, height: 1080 }, matte: null, hasCutout: false, devices: [slot] });
  assert.match(out, /class="ptl"[^>]*style="left:\d+px;top:\d+px/);
  const left = Number(/class="ptl"[^>]*style="left:(\d+)px/.exec(out)![1]);
  assert.ok(left < 960, "title in the left half");
});
