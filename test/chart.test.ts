import assert from "node:assert/strict";
import { test } from "node:test";
import { loadStyle } from "../src/lib/style.js";
import { barGeometry, buildChart, chartRoom, formatValues, lineGeometry, shareGeometry, type ChartInput } from "../src/steps/chart.js";

const style = loadStyle("tech-explainer");
const pts = (o: Record<string, number>) => Object.entries(o).map(([label, value], i) => ({ label, value, at: 1 + i }));
const build = (form: ChartInput["form"], o: Record<string, number>, unit = "", width = 860, height = 440) =>
  buildChart({ id: "mg0", form, unit, points: pts(o), title: unit && unit !== "%" ? unit : undefined, width, height, start: 0.9, style, unit1: 1 });
const box = { x0: 0, x1: 800, y0: 0, y1: 400 };

test("bars start from zero: their heights are in the ratio of the values, however close these are", () => {
  const g = barGeometry([90, 100], box);
  assert.equal(g.zero, 400);
  assert.ok(Math.abs(g.bars[0].h / g.bars[1].h - 0.9) < 1e-9);
  assert.ok(g.bars.every((b) => b.x >= 0 && b.x + b.w <= 800));
});

test("a negative bar hangs under the same zero line", () => {
  const g = barGeometry([30, -10], box);
  assert.ok(Math.abs(g.bars[0].h / g.bars[1].h - 3) < 1e-9);
  assert.equal(g.bars[1].y, g.zero);
  assert.ok(g.bars[1].y + g.bars[1].h <= 400 + 1e-9);
});

test("the shares fill the ring exactly, each in proportion", () => {
  const g = shareGeometry([60, 30, 10]);
  assert.ok(Math.abs(g.reduce((n, a) => n + a.end - a.start, 0) - 2 * Math.PI) < 1e-9);
  assert.ok(Math.abs((g[0].end - g[0].start) / (g[2].end - g[2].start) - 6) < 1e-9);
  assert.deepEqual(g.map((a) => a.start), [0, g[0].end, g[1].end], "in the order they were spoken");
});

test("a line keeps zero when the values reach down to it, and shows a small change when they do not", () => {
  const low = lineGeometry([10, 60], box);
  assert.ok(Math.abs((400 - low[0].y) / (400 - low[1].y) - 1 / 6) < 1e-9);
  const high = lineGeometry([97, 99, 98], box);
  assert.ok(high[0].y - high[1].y > 100);
});

test("values are written the French way, short only when nothing is lost", () => {
  assert.deepEqual(formatValues([1500, 200], "€"), ["1\u202f500\u00a0€", "200\u00a0€"]);
  assert.deepEqual(formatValues([12.5], "%"), ["12,5\u00a0%"]);
  assert.deepEqual(formatValues([1500000, 200000], "€"), ["1,5\u00a0M€", "200\u00a0k€"]);
  assert.deepEqual(formatValues([1234567], "clients"), ["1\u202f234\u202f567"], "a noun is the title, not a suffix");
});

for (const [form, data] of [
  ["line", { "2022": 10, "2023": 25, "2024": 60 }], ["bar", { Netflix: 13, Spotify: 11, Disney: 9 }], ["share", { mobile: 60, ordinateur: 30, tablette: 10 }],
] as const) {
  test(`${form}: every point is hidden from the start and appears at its time, only one before the second figure`, () => {
    const { svg, tweens } = build(form, data, "%");
    const appear = tweens.map((l) => /tl\.to\("#mg0 \.cv(\d+)".*opacity: 1.*, ([\d.]+)\);/.exec(l)).filter((m) => m !== null);
    assert.deepEqual(appear.map((m) => [Number(m[1]), Number(m[2])]), [[0, 1], [1, 2], [2, 3]]);
    assert.ok(tweens.some((l) => /tl\.set\("#mg0 \.cv", \{ opacity: 0/.test(l)));
    for (const label of Object.keys(data)) assert.ok(svg.includes(`>${label}<`), label);
    // Nothing of point k may show before the voice says it: only a line may already be on its way.
    for (const l of tweens) {
      const k = /\.c[vmdl](\d)"/.exec(l), at = /, ([\d.]+)\);$/.exec(l);
      if (k && l.startsWith("tl.to")) assert.ok(Number(at![1]) >= 1 + Number(k[1]) - 1e-9, l);
    }
    assert.doesNotMatch(tweens.join("\n"), /fromTo|yoyo|repeat/);
  });

  test(`${form}: one mark in the accent colour, the figure the chart is about, and no text in it`, () => {
    const { svg } = build(form, data);
    const accented = svg.match(/<(path|circle|text)[^>]*>/g)!.filter((e) => e.includes(style.colors.accent));
    assert.ok(accented.length > 0 && accented.every((e) => (form === "share" ? /cm0"/ : /c[md]2"/).test(e)), accented.join("\n"));
  });
}

test("the line reaches each point as its figure is spoken", () => {
  const { tweens } = build("line", { "2022": 10, "2023": 25, "2024": 60 });
  const ends = tweens.map((l) => /\.cline", \{ strokeDashoffset: ([\d.]+), duration: ([\d.]+).*, ([\d.]+)\);/.exec(l)).filter((m) => m !== null).map((m) => [Number(m[1]), Number(m[2]) + Number(m[3])]);
  assert.deepEqual(ends.map((e) => Math.round(e[1] * 1000) / 1000), [2, 3]);
  assert.equal(ends[1][0], 0);
});

test("bars rise by scaleY; names too long for their column lie down as rows and grow by scaleX", () => {
  assert.match(build("bar", { Netflix: 13, Spotify: 11 }).tweens.join("\n"), /scaleY: 1/);
  const long = build("bar", Object.fromEntries(["Compagnie générale", "Établissements Martin", "Transports internationaux", "Confédération", "Boulangerie"].map((n, i) => [n, i + 1])));
  assert.match(long.tweens.join("\n"), /scaleX: 1/);
});

test("eight months stay in their columns: they are shortened, never overlapped", () => {
  const { texts } = build("line", { janvier: 1, février: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, septembre: 9 });
  const labels = texts.filter((t) => t.role === "label").sort((a, b) => a.x0 - b.x0);
  assert.ok(labels.some((l) => l.text === "sept."));
  labels.slice(1).forEach((l, i) => assert.ok(l.x0 >= labels[i].x1, `${labels[i].text} / ${l.text}`));
});

test("the zero line never strikes a figure through", () => {
  // Seen on the first render: "1 200", under the lowest point of a rising line, sat on the zero line.
  for (const values of [[1200, 1900, 3100, 5400], [40, 5, 60], [60, 30, 0], [0, 10, 20], [90, 45, 50]]) for (const [w, h] of [[860, 440], [620, 324]]) {
    const { svg, texts } = build("line", Object.fromEntries(values.map((v, i) => [String(2020 + i), v])), "%", w, h);
    const zero = Number(/<path d="M0 ([\d.]+)H/.exec(svg)![1]);
    for (const t of texts) assert.ok(t.y1 <= zero || t.y0 >= zero, `${values}: ${t.text} on the zero line`);
  }
});

test("no figure of a line is crossed by the line, even set in a wide font", () => {
  // Seen in 16:9 with JetBrains Mono: "3 100" was struck by the steep segment that follows it.
  for (const values of [[1200, 1900, 3100, 5400], [5400, 3100, 1900, 1200], [1200, 1300, 5400, 5300], [40, 5, 60]]) for (const [w, h] of [[860, 440], [623, 440]]) {
    const { svg, texts } = build("line", Object.fromEntries(values.map((v, i) => [String(2020 + i), v])), "abonnés", w, h);
    const p = /class="cline" d="M([^"]+)"/.exec(svg)![1].split("L").map((s) => s.split(",").map(Number));
    for (const t of texts.filter((t) => t.role === "value")) for (let k = 0; k <= 400; k++) for (let i = 1; i < p.length; i++) {
      const x = p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / 400, y = p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / 400;
      // Digits have no descender: their ink is the middle 72 % of the line box.
      const pad = (t.y1 - t.y0) * 0.14;
      assert.ok(!(x > t.x0 && x < t.x1 && y > t.y0 + pad && y < t.y1 - pad), `${values} in ${w}: ${t.text} crossed`);
    }
  }
});

test("a share whose names leave no room for a readable ring becomes rows, each against the whole", () => {
  const { svg, texts } = build("share", { mobile: 62, ordinateur: 30, tablette: 8 }, "%", 623, 440);
  assert.ok(!svg.includes("stroke-dasharray"), "no ring");
  const tracks = [...svg.matchAll(/class="ct" x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/g)].map((m) => Number(m[2]));
  const bars = [...svg.matchAll(/class="cm cm\d" d="M([\d.]+) [\d.]+H([\d.]+)Q([\d.]+)/g)].map((m) => Number(m[3]) - Number(m[1]));
  assert.equal(tracks.length, 3);
  [0.62, 0.3, 0.08].forEach((r, i) => assert.ok(Math.abs(bars[i] / tracks[i] - r) < 0.005, `${bars[i] / tracks[i]}`));
  assert.equal(texts.length, 6);
  assert.ok(build("share", { mobile: 62, ordinateur: 30, tablette: 8 }, "%", 860, 440).svg.includes("stroke-dasharray"), "a ring where it fits");
});

test("the names of a share are as readable as a caption's smallest text, in either format", () => {
  for (const [w, h] of [[860, 440], [623, 324]]) {
    const { texts } = build("share", { mobile: 62, ordinateur: 30, tablette: 8 }, "%", w, h);
    for (const t of texts) if (t.role === "label") assert.ok(t.y1 - t.y0 >= 28, `${w}: ${t.text} ${t.y1 - t.y0}`);
  }
});

test("no text overlaps another nor leaves the panel, in any form and either format", () => {
  const sets: [ChartInput["form"], Record<string, number>, string][] = [
    ["line", { "2021": 5, "2022": 10, "2023": 80, "2024": 60, "2025": 61 }, "%"],
    ["line", { janvier: 200000, février: 350000, mars: 1500000 }, "€"],
    ["bar", { Netflix: 13, Spotify: 11, Disney: 9, Canal: 25 }, "€"],
    ["bar", { "Compagnie générale": 1, "Établissements Martin": 2, "Transports internationaux": 3, Confédération: 4, Boulangerie: 5, Pain: 6, Lait: 7, Beurre: 8 }, "clients"],
    ["bar", { nord: 12, sud: -4, est: 3 }, "%"],
    ["share", { mobile: 94, ordinateur: 3, tablette: 2, télévision: 1 }, "%"],
    ["share", { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 93 }, "%"],
  ];
  for (const [w, h] of [[860, 440], [620, 560]]) for (const [form, data, unit] of sets) {
    const { texts } = build(form, data, unit, w, h);
    const name = `${form} ${w} ${Object.keys(data)[0]}`;
    for (const a of texts) {
      assert.ok(a.x0 >= -1 && a.x1 <= w + 1 && a.y0 >= -1 && a.y1 <= h + 1, `${name}: ${a.text} leaves the panel (${[a.x0, a.x1, a.y0, a.y1].map(Math.round)})`);
      for (const b of texts) if (a !== b) {
        assert.ok(!(a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1), `${name}: ${a.text} over ${b.text}`);
      }
    }
  }
});

test("names are data: they cannot write markup", () => {
  assert.ok(build("bar", { "<b>x": 1, y: 2 }).svg.includes("&lt;b&gt;x"));
});

test("the panel stops above the head in portrait and above the captions in landscape, never under a readable height", () => {
  const tall = chartRoom(1080, 1920, 144, 700, 0), high = chartRoom(1080, 1920, 144, 300, 0);
  assert.ok(144 + tall.height + 36 <= 700 - 20);
  assert.equal(high.height, 360);
  const wide = chartRoom(1920, 1080, 97, 0, 600);
  assert.ok(97 + wide.height + 36 <= 600 - 20);
  assert.ok(wide.width < 1920 * 0.36);
});

test("the line box of every text stays inside the drawing, on the tallest bundled font", () => {
  // JetBrains Mono: 1.02 em above the baseline, 0.3 em below. The baseline sits 0.36 em under the text's middle.
  for (const form of ["line", "bar", "share"] as const) for (const [w, h] of [[861, 500], [623, 560], [623, 440]]) {
    const data = form === "share" ? { mobile: 62, ordinateur: 30, tablette: 8 } : { janvier: 1200, février: 1900, mars: 3100, avril: 5400 };
    const { svg, texts } = buildChart({ id: "mg0", form, unit: "", points: pts(data), title: "abonnés", width: w, height: h, start: 0.5, style, unit1: 1 });
    const [, y, , vh] = /viewBox="([\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+)"/.exec(svg)![1].split(" ").map(Number);
    for (const t of texts) {
      const size = t.y1 - t.y0, base = (t.y0 + t.y1) / 2 + size * 0.36;
      assert.ok(base - size * 1.02 >= y && base + size * 0.3 <= y + vh, `${form} ${w}x${h}: ${t.text}`);
    }
  }
});
