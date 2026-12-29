import assert from "node:assert/strict";
import { test } from "node:test";
import { loadStyle } from "../src/lib/style.js";

// These tests are about keyword graphics: no opening title taking the first seconds.
const tech = () => {
  const s = loadStyle("tech-explainer");
  return { ...s, mograph: { ...s.mograph, hook: false }, scenes: { ...s.scenes, max: 0 } };
};
import { beatsSummary, proposeBeats, type Beats } from "../src/steps/beats.js";
import type { Word } from "../src/lib/words.js";

const W = (text: string): Word[] => text.split(" ").map((t, i) => ({ id: `w${i}`, text: t, start: i * 0.4, end: i * 0.4 + 0.35 }));

test("a negated keyword raises no callout", async () => {
  const words = W("ça ne pose pas de problème. Attention au piège.");
  const b = await proposeBeats(words, [], 10, tech(), null);
  const texts = b.mographs.map((m) => m.text.toLowerCase());
  assert.ok(!texts.includes("problème"), JSON.stringify(b.mographs));
  assert.ok(texts.includes("attention") || texts.includes("piège"), "the positive keyword still triggers");
});

test("a counter label stops at the comma", async () => {
  const words = W("votre site prêt en 10 minutes, vous voyez");
  const b = await proposeBeats(words, [], 10, tech(), null);
  assert.equal(b.mographs.find((m) => m.kind === "counter")?.label, "minutes");
});

test("word loudness is judged against the voice around it, not the whole video", async () => {
  const { scoreWords } = await import("../src/steps/beats.js");
  // First half loud (−10 dB), second half recorded 20 dB lower; one word stands out in each half.
  const words = Array.from({ length: 40 }, (_, i) => ({ id: `w${i}`, text: "mot", start: i * 0.5, end: i * 0.5 + 0.4 }));
  const rms = Array.from({ length: 400 }, (_, k) => {
    const t = k * 0.05, base = t < 10 ? -10 : -30;
    return (t >= 5 && t < 5.4) || (t >= 15 && t < 15.4) ? base + 8 : base;
  });
  const s = scoreWords(words, rms);
  assert.ok(s[30].score > 1, `the quiet half's stressed word stands out: ${s[30].score}`);
  assert.ok(s[25].score < 0.5, "an ordinary quiet word does not");
});

test("the review summary warns of a hand-edited whip under a behind-word", () => {
  const b: Beats = {
    duration: 10, captions: [], behind: [{ id: "bh0", text: "2000", start: 2, end: 3.3 }], mographs: [], sfx: [], cuts: [],
    fx: [{ id: "fx6", kind: "whip", at: 2.8, duration: 0.24 }, { id: "fx7", kind: "whip", at: 6, duration: 0.24 }],
    frames: [], scenes: [], parts: [], notes: [],
  };
  const warned = beatsSummary(b).split("\n").filter((l) => l.includes("⚠"));
  assert.equal(warned.length, 1, warned.join("\n"));
  assert.match(warned[0], /fx6 \(whip.*« 2000 ».*flash seul/);
  const framed = beatsSummary({ ...b, fx: [], frames: [{ id: "fr0", mode: "card", start: 3, end: 5 }] });
  assert.match(framed, /⚠ Mot derrière « 2000 » dans la réduction de cadre fr0/);
});

test("a landscape screen recording gets no default dolly: it will be a browser, which carries its own 3D effect", async () => {
  const words = W("voici le site que nous avons construit ensemble pour vous aujourd'hui");
  const parts = [
    { name: "face", kind: "face" as const, start: 0, end: 3 },
    { name: "site", kind: "screen" as const, start: 3, end: 9 },
  ];
  const style = loadStyle("reel-dynamique");
  const phone = await proposeBeats(words, [], 10, style, null, undefined, [], { parts: [parts[0], { ...parts[1], end: 5 }], frames: [], aspects: [0.46] });
  assert.ok(phone.camera.some((c) => c.target === "dv0"), "a short portrait recording keeps its dolly");
  const site = await proposeBeats(words, [], 10, style, null, undefined, [], { parts, frames: [], aspects: [1.78] });
  assert.ok(!site.camera.some((c) => c.target === "dv0"), JSON.stringify(site.camera));
});

test("a long screen recording on a phone gets no default dolly: it becomes the product shot, which has its own camera", async () => {
  const words = W("voici l'application que nous avons construite ensemble pour vous aujourd'hui");
  const parts = [
    { name: "face", kind: "face" as const, start: 0, end: 3 },
    { name: "app", kind: "screen" as const, start: 3, end: 9 },
  ];
  const style = loadStyle("reel-dynamique");
  const long = await proposeBeats(words, [], 10, style, null, undefined, [], { parts, frames: [], aspects: [0.46] });
  assert.ok(!long.camera.some((c) => c.target === "dv0"), JSON.stringify(long.camera));
  const short = await proposeBeats(words, [], 10, style, null, undefined, [], { parts: [parts[0], { ...parts[1], end: 6 }], frames: [], aspects: [0.46] });
  assert.ok(short.camera.some((c) => c.target === "dv0"), "a 3 s part is too short for a product shot: it keeps its dolly");
  const off = await proposeBeats(words, [], 10, { ...style, frame: { ...style.frame, product: "none" } }, null, undefined, [], { parts, frames: [], aspects: [0.46] });
  assert.ok(off.camera.some((c) => c.target === "dv0"), "no product shot in this style: the dolly stays");
});

test("a click is never buried under another cue: the other cue moves before it", async () => {
  const { separateClicks } = await import("../src/steps/beats.js");
  const sfx: Beats["sfx"] = [
    { id: "", kind: "hit", at: 15.823 }, { id: "", kind: "click", at: 15.85 },
    { id: "", kind: "key", at: 15.93 }, { id: "", kind: "pop", at: 20 },
  ];
  separateClicks(sfx);
  assert.ok(sfx[1].at - sfx[0].at >= 0.15, `hit ${sfx[0].at} vs click ${sfx[1].at}`);
  assert.equal(sfx[1].at, 15.85, "the click stays on the press");
  assert.equal(sfx[2].at, 15.93, "typing ticks stay");
  assert.equal(sfx[3].at, 20);
});

const GROWTH = "Bon alors en 2022 on était à 10 % , en 2023 à 25 % , et en 2024 à 60 % . Voilà la suite de cette histoire avec beaucoup de mots";

test("a spoken series becomes one chart that replaces its counters", async () => {
  const { BeatsSchema, beatsSummary } = await import("../src/steps/beats.js");
  const words = W(GROWTH);
  const b = await proposeBeats(words, [], 14, tech(), null);
  const charts = b.mographs.filter((m) => m.kind === "chart");
  assert.equal(charts.length, 1);
  assert.equal(b.mographs.filter((m) => m.kind === "counter").length, 0);
  const { chart, start, end } = charts[0];
  assert.equal(chart!.form, "line");
  assert.deepEqual(chart!.points.map((p) => p.value), [10, 25, 60]);
  // Nothing is invented: every point is a spoken word.
  for (const p of chart!.points) assert.ok(words.some((w) => w.id === p.wordId), p.label);
  assert.ok(start <= chart!.points[0].at && start > chart!.points[0].at - 0.3);
  assert.ok(end >= chart!.points[2].at + 2, "time to read the whole chart");
  // Each point pops on its word, and the shot makes room as for a counter.
  for (const p of chart!.points) assert.ok(b.sfx.some((s) => Math.abs(s.at - p.at) < 0.05), `pop at ${p.at}`);
  assert.ok(b.frames.some((f) => f.mode === "card" && f.start <= start && f.end >= start));
  assert.match(beatsSummary(b), /courbe \(%\) : 2022 10 .*2024 60/);
  assert.ok(BeatsSchema.safeParse(b).success);
});

test("a lone figure stays a counter, and a chart cut short falls back to counters", async () => {
  const lone = await proposeBeats(W("Bon alors en 2024 on était à 60 % de part de marché dans le pays entier"), [], 10, tech(), null);
  assert.ok(!lone.mographs.some((m) => m.kind === "chart"));
  assert.ok(lone.mographs.some((m) => m.kind === "counter"));
  const words = W("Bon alors en 2022 on était à 10 % , en 2023 à 25 % , et en 2024 à 60 %");
  const cut = await proposeBeats(words, [], words.at(-1)!.end + 0.2, tech(), null);
  assert.ok(!cut.mographs.some((m) => m.kind === "chart"), "no time left to read it");
  assert.ok(cut.mographs.some((m) => m.kind === "counter"));
});

test("a chart is never crossed by a scene, a behind-word or another graphic", async () => {
  const { loadStyle } = await import("../src/lib/style.js");
  for (const name of ["tech-explainer", "reel-dynamique", "cinematic"]) {
    const b = await proposeBeats(W(GROWTH), [], 14, loadStyle(name), null);
    const c = b.mographs.find((m) => m.kind === "chart");
    if (!c) continue;
    for (const x of [...b.scenes, ...b.behind, ...b.mographs.filter((m) => m !== c)]) {
      assert.ok(x.end <= c.start || x.start >= c.end, `${name}: ${JSON.stringify(x)}`);
    }
  }
});

test("a hand-written chart is checked: no missing data, no negative share; an old plan still reads", async () => {
  const { BeatsSchema } = await import("../src/steps/beats.js");
  const old = JSON.parse(JSON.stringify(await proposeBeats(W("Bon alors on a fait 60 % de mieux que le mois dernier"), [], 8, tech(), null)));
  assert.ok(BeatsSchema.safeParse(old).success);
  const at = (chart: unknown) => BeatsSchema.safeParse({ ...old, mographs: [{ id: "mg0", kind: "chart", start: 1, end: 5, text: "x", chart }] }).success;
  const pts = (...v: number[]) => v.map((value, i) => ({ label: `p${i}`, value, at: 1 + i }));
  assert.ok(at({ form: "bar", unit: "€", points: pts(13, 11) }));
  assert.ok(!at(undefined));
  assert.ok(!at({ form: "bar", unit: "€", points: pts(13) }));
  assert.ok(!at({ form: "share", unit: "%", points: pts(-10, 60) }));
});
