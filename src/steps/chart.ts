import { scaleBand, scaleLinear, scalePoint } from "d3-scale";
import { line, pie } from "d3-shape";
import type { Style } from "../lib/style.js";
import { CHAR_EM, esc, r1, r3 } from "../lib/markup.js";
import type { ChartForm } from "./series.js";

/**
 * A spoken series drawn as a frozen SVG plus the tween lines that reveal it. D3 only does the maths, here, in Node:
 * the page gets plain paths, and every movement is on the one GSAP timeline (a D3 transition runs on its own clock,
 * so a frame would depend on when it is asked). Every value is written on its mark, because a viewer cannot hover a
 * video and has two seconds: hence no legend and no scale, only the zero line.
 */
export interface ChartInput {
  id: string;
  form: ChartForm;
  unit: string;
  points: { label: string; value: number; at: number }[];
  title?: string;
  /** Content box in px, inside the panel. */
  width: number;
  height: number;
  start: number;
  style: Style;
  /** Pixels per pixel of a 1080 frame. */
  unit1: number;
}
interface Box { x0: number; x1: number; y0: number; y1: number }
/** Where a text falls, estimated from the font's average width: what the tests check for overlaps. */
export interface ChartText extends Box { role: "title" | "value" | "label"; text: string }

/**
 * Room for the drawing inside its panel. Portrait: the panel is as wide as a caption line and stops above the head,
 * once the rush has shrunk into its card; a head too high leaves the minimum, below which three bars cannot be told
 * apart. Landscape: a left column, beside the speaker, that stops above the captions. `headY` and `capY` are in px.
 */
export function chartRoom(W: number, H: number, top: number, headY: number, capY: number) {
  const u = Math.min(W, H) / 1080, pad = CHART_PAD.y * 2 * u, gap = 24 * u;
  const vertical = H > W;
  const free = (vertical ? headY : capY) - gap - top - pad;
  const [min, max] = vertical ? [360, 500] : [360, 560];
  return {
    width: Math.round(W * (vertical ? 0.86 : 0.36) - CHART_PAD.x * 2 * u),
    height: Math.round(Math.min(max * u, Math.max(min * u, free))),
  };
}
/** The panel's own padding, in px at 1080 (`.panel` in html.ts). */
export const CHART_PAD = { x: 34, y: 18 };

// ---------- geometry

export function barGeometry(values: number[], box: Box, horizontal = false, top = Math.max(0, ...values)) {
  const [a, b] = horizontal ? [box.x0, box.x1] : [box.y1, box.y0];
  // Zero is always in the domain: a bar is read by its length, so a cut scale lies.
  const y = scaleLinear([Math.min(0, ...values), top || (Math.min(...values) < 0 ? 0 : 1)], [a, b]);
  const across = horizontal ? [box.y0, box.y1] : [box.x0, box.x1];
  const band = scaleBand(values.map((_, i) => i), across as [number, number]).paddingInner(0.42).paddingOuter(0.21);
  const zero = y(0);
  return {
    zero, step: band.step(),
    bars: values.map((v, i) => {
      const at = band(i)!, w = band.bandwidth(), far = y(v);
      return horizontal
        ? { x: Math.min(zero, far), y: at, w: Math.abs(far - zero), h: w }
        : { x: at, y: Math.min(zero, far), w, h: Math.abs(far - zero) };
    }),
  };
}

export function lineGeometry(values: number[], box: Box) {
  const min = Math.min(...values), max = Math.max(...values);
  // A line is read by its slope: zero stays when the values come near it, otherwise 97 → 99 would look flat. The
  // zero line is then not drawn.
  const zero = keepsZero(values);
  const span = max - min || Math.abs(max) || 1;
  const y = scaleLinear(zero ? [0, max || 1] : [min - span * 0.25, max === min ? max + span : max], [box.y1, box.y0]);
  const x = scalePoint(values.map((_, i) => i), [box.x0, box.x1]).padding(0.5);
  return values.map((v, i) => ({ x: x(i)!, y: y(v) }));
}
const keepsZero = (values: number[]) => Math.min(...values) >= 0 && Math.min(...values) <= Math.max(...values) / 2;

/** Angles clockwise from noon, in the order spoken (d3 would sort them by size). */
export function shareGeometry(values: number[]) {
  return pie<number>().sort(null).sortValues(null)(values).map((a) => ({ start: a.startAngle, end: a.endAngle }));
}

// ---------- words and figures

const SYMBOLS = new Set(["%", "€", "$"]);
const plain = (v: number) => {
  const [int, dec] = String(Math.abs(v)).split(".");
  return `${v < 0 ? "−" : ""}${int.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f")}${dec ? `,${dec}` : ""}`;
};
/** "1,5 M€" only when every value of the chart stays exact with one decimal: a rounded figure was not spoken. */
export function formatValues(values: number[], unit: string): string[] {
  const symbol = SYMBOLS.has(unit) ? unit : "";
  const scale = (v: number) => (Math.abs(v) >= 1e6 ? 1e6 : Math.abs(v) >= 1e3 ? 1e3 : 1);
  const short = values.some((v) => Math.abs(v) >= 1e5) && values.every((v) => Number.isInteger((v * 10) / scale(v)) || scale(v) === 1);
  return values.map((v) => {
    const s = short ? scale(v) : 1;
    const tail = `${s === 1e6 ? "M" : s === 1e3 ? "k" : ""}${symbol}`;
    return `${plain(s === 1 ? v : Math.round((v * 10) / s) / 10)}${tail ? `\u00a0${tail}` : ""}`;
  });
}

const SHORT: Record<string, string> = {
  janvier: "janv.", février: "févr.", avril: "avr.", juillet: "juil.", septembre: "sept.", octobre: "oct.", novembre: "nov.", décembre: "déc.",
  lundi: "lun.", mardi: "mar.", mercredi: "mer.", jeudi: "jeu.", vendredi: "ven.", samedi: "sam.", dimanche: "dim.",
};
const shorten = (label: string) => label.split(" ").map((w) => SHORT[w.toLowerCase()] ?? w).join(" ");

/** One or two lines, cut at the space that balances them. */
function wraps(label: string): string[][] {
  const words = label.split(" ");
  const two = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  two.sort((a, b) => Math.max(...a.map((l) => l.length)) - Math.max(...b.map((l) => l.length)));
  return [[label], ...two.slice(0, 1)];
}

/** One size for all the labels (they are peers), the largest at which each fits `room`. */
function fitLabels(labels: string[], room: number, max: number, min: number, em: number): { lines: string[][]; size: number } | null {
  const sizeOf = (lines: string[]) => Math.min(max, room / (Math.max(...lines.map((l) => l.length), 1) * em));
  for (const set of [labels, labels.map(shorten)]) {
    const lines = set.map((l) => {
      const [one, two] = wraps(l);
      return two && sizeOf(one) < max ? two : one;
    });
    const size = Math.min(...lines.map(sizeOf));
    if (size >= min) return { lines, size: Math.floor(size) };
  }
  return null;
}

// ---------- drawing

const LEAD = 0.35;
/** Smallest text a phone can read, in px at 1080: the floor `hyperframes check` measures. */
const FLOOR = 28;

export function buildChart(o: ChartInput): { svg: string; tweens: string[]; texts: ChartText[] } {
  const { id, points, width: W, style, unit1: u } = o;
  // A line box is taller than its letters (1.32 em in JetBrains Mono): room for it above the title and under the names.
  const edge = 7 * u, H = o.height - edge * 2;
  const c = style.colors, font = style.fonts.graphic;
  // A wide margin on the average width: digits and capitals run wider than prose.
  const em = (CHAR_EM[font] ?? 0.62) * 1.06;
  const values = points.map((p) => p.value), shown = formatValues(values, o.unit);
  const last = points.length - 1;
  const tweens: string[] = [], texts: ChartText[] = [], marks: string[] = [], over: string[] = [];
  const t = (l: string) => tweens.push(l);

  /** `y` is the middle of the text; `cls` ties it to its point. */
  const text = (role: ChartText["role"], s: string, x: number, y: number, size: number, anchor: "start" | "middle" | "end", cls = "") => {
    const w = s.length * size * em, x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
    texts.push({ role, text: s, x0, x1: x0 + w, y0: y - size / 2, y1: y + size / 2 });
    return `<text${cls ? ` class="${cls}"` : ""} x="${r1(x)}" y="${r1(y + size * 0.36)}" font-size="${r1(size)}" font-weight="${role === "value" ? 900 : 700}" text-anchor="${anchor}" fill="${c.text}">${esc(s)}</text>`;
  };
  const block = (lines: string[], x: number, y: number, size: number, anchor: "start" | "middle" | "end") =>
    lines.map((l, i) => text("label", l, x, y + (i - (lines.length - 1) / 2) * size * 1.12, size, anchor)).join("");
  // One figure takes the accent, the others stay a neutral ink: the last, which the sentence leads to, but in a whole
  // the biggest part, or the eye goes to the leftovers ("… et 8 % sur tablette").
  const hero = o.form === "share" ? values.indexOf(Math.max(...values)) : last;
  const ink = (i: number) => (i === hero ? `"${c.accent}"` : `"${c.text}" fill-opacity="0.5"`);
  const baseline = (d: string) => `<path d="${d}" stroke="${c.text}" stroke-opacity="0.35" stroke-width="${r1(2 * u)}" fill="none"/>`;

  let top = 0, title = "";
  if (o.title) {
    const s = o.title.toUpperCase(), size = Math.min(32 * u, W / (s.length * em * 1.1));
    title = text("title", s, W / 2, size / 2, size, "middle");
    top = size + 18 * u;
  }
  // The size at which the widest value still fits `room`.
  const valueSize = (room: number, max: number) => Math.min(max, room / (Math.max(...shown.map((s) => s.length)) * em));

  if (o.form === "share") {
    drawShare();
  } else {
    const slot = W / points.length;
    const labels = fitLabels(points.map((p) => p.label), slot * 0.94, 34 * u, FLOOR * u, em);
    const vs = valueSize(slot * 0.96, 46 * u);
    if (o.form === "bar" && (!labels || vs < FLOOR * u)) drawRows();
    else {
      // A line's names are dates, which always fit once shortened; the fallback only guards a hand-edited beats.json.
      const l = labels ?? fitLabels(points.map((p) => p.label), slot * 0.94, 34 * u, 0, em)!;
      const foot = l.size * (Math.max(...l.lines.map((x) => x.length)) * 1.12) + 14 * u;
      if (o.form === "bar") drawBars(l, vs, foot); else drawLine(l, vs, foot);
    }
  }

  function drawBars(l: { lines: string[][]; size: number }, vs: number, foot: number) {
    const gap = vs * 1.25, neg = Math.min(...values) < 0;
    const g = barGeometry(values, { x0: 0, x1: W, y0: top + gap, y1: H - foot - (neg ? gap : 0) });
    marks.push(baseline(`M0 ${r1(g.zero)}H${r1(W)}`));
    g.bars.forEach((b, i) => {
      const w = Math.min(b.w, 130 * u), x = b.x + (b.w - w) / 2, down = values[i] < 0;
      marks.push(`<path class="cm cm${i}" d="${barPath(x, b.y, w, b.h, down ? "down" : "up", 10 * u)}" fill=${ink(i)}/>`);
      over.push(`<g class="cv cv${i}">${text("value", shown[i], x + w / 2, down ? b.y + b.h + gap / 2 : b.y - gap / 2, vs, "middle")}${block(l.lines[i], x + w / 2, H - (foot - 14 * u) / 2, l.size, "middle")}</g>`);
      // An own origin per bar: each grows from the zero line, up or down.
      t(`tl.set("#${id} .cm${i}", { scaleY: 0, transformOrigin: "50% ${down ? 0 : 100}%" }, 0);`);
      t(`tl.to("#${id} .cm${i}", { scaleY: 1, duration: 0.5, ease: "power3.out" }, ${r3(points[i].at)});`);
    });
  }

  /** `whole`: the shares of a total, each bar on a track that stands for that total. */
  function drawRows(whole = false) {
    const row = (H - top) / points.length;
    const max = Math.min(34 * u, row * 0.42);
    const l = fitLabels(points.map((p) => p.label), W * 0.4, max, 0, em)!;
    const vs = Math.min(40 * u, row * 0.6, valueSize(W * 0.25, 40 * u));
    const wide = Math.max(...l.lines.flat().map((s) => s.length)) * l.size * em + 18 * u;
    const room = Math.max(...shown.map((s) => s.length)) * vs * em + 20 * u;
    const neg = Math.min(...values) < 0;
    const g = barGeometry(values, { x0: wide + (neg ? room : 0), x1: W - room, y0: top, y1: H }, true, whole ? values.reduce((a, b) => a + b, 0) : undefined);
    marks.push(baseline(`M${r1(g.zero)} ${r1(top)}V${r1(H)}`));
    g.bars.forEach((b, i) => {
      const back = values[i] < 0, mid = b.y + b.h / 2, end = whole ? W - room : b.x + b.w;
      if (whole) marks.push(`<rect class="ct" x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(end - b.x)}" height="${r1(b.h)}" rx="${r1(10 * u)}" fill="${c.text}" fill-opacity="0.12"/>`);
      marks.push(`<path class="cm cm${i}" d="${barPath(b.x, b.y, b.w, b.h, back ? "left" : "right", 10 * u)}" fill=${ink(i)}/>`);
      over.push(`<g class="cv cv${i}">${text("value", shown[i], back ? b.x - 14 * u : end + 14 * u, mid, vs, back ? "end" : "start")}${block(l.lines[i], wide - 18 * u, mid, l.size, "end")}</g>`);
      t(`tl.set("#${id} .cm${i}", { scaleX: 0, transformOrigin: "${back ? 100 : 0}% 50%" }, 0);`);
      t(`tl.to("#${id} .cm${i}", { scaleX: 1, duration: 0.5, ease: "power3.out" }, ${r3(points[i].at)});`);
    });
  }

  function drawLine(l: { lines: string[][]; size: number }, vs: number, foot: number) {
    const gap = vs * 1.5, R = 13 * u;
    // The figure sits on the side the line leaves free: above a peak, under a dip, and off a slope's upper side.
    const turns = values.map((v, i) => [i ? Math.sign(v - values[i - 1]) : 0, i < last ? Math.sign(values[i + 1] - v) : 0]);
    const unders = turns.map(([before, after]) => before <= 0 && after >= 0 && before !== after);
    // The room under the lowest point is only kept when a figure goes there.
    const zero = H - foot - (unders.includes(true) ? gap : 0);
    const g = lineGeometry(values, { x0: 0, x1: W, y0: top + gap, y1: zero });
    if (keepsZero(values)) marks.push(baseline(`M0 ${r1(zero)}H${r1(W)}`));
    const lens = g.slice(1).map((p, i) => Math.hypot(p.x - g[i].x, p.y - g[i].y));
    // Rounded up: a dash shorter than the path would leave a gap before the last point.
    const total = Math.ceil(lens.reduce((a, b) => a + b, 0)) + 1;
    marks.push(`<path class="cline" d="${line<{ x: number; y: number }>((p) => r1(p.x), (p) => r1(p.y))(g)}" fill="none" stroke="${c.text}" stroke-opacity="0.75" stroke-width="${r1(6 * u)}" stroke-linejoin="round" stroke-dasharray="${total}"/>`);
    t(`tl.set("#${id} .cline", { strokeDashoffset: ${total} }, 0);`);
    let run = 0;
    g.forEach((p, i) => {
      const at = points[i].at;
      if (i) {
        run += lens[i - 1];
        const d = Math.min(LEAD, at - points[i - 1].at);
        t(`tl.to("#${id} .cline", { strokeDashoffset: ${i === last ? 0 : r1(total - run)}, duration: ${r3(d)}, ease: "power2.inOut" }, ${r3(at - d)});`);
      }
      const [before, after] = turns[i];
      let y = p.y + (unders[i] ? 1 : -1) * (gap * 0.5 + R * 0.6);
      // Too close to the zero line, which would strike it through: just below that line.
      if (keepsZero(values) && unders[i] && y + vs * 0.6 > zero) y = zero + gap * 0.5 + 2 * u;
      const half = (shown[i].length * vs * em) / 2, room = W / points.length / 2;
      const slope = before === after ? -before * Math.min(half, room - half) : 0;
      // A wide figure reaches the next segment: moved off it, as far as the line goes under (or over) its box.
      const x0 = p.x + slope - half, x1 = p.x + slope + half;
      const near = g.flatMap((q, k) => {
        if (!k) return [];
        const o = g[k - 1], on = (x: number) => o.y + ((q.y - o.y) * (x - o.x)) / (q.x - o.x);
        const [a, b] = [Math.max(x0, o.x), Math.min(x1, q.x)];
        return a < b ? [on(a), on(b)] : [];
      });
      const clear = vs * 0.36 + 9 * u;
      y = unders[i] ? Math.max(y, Math.max(...near) + clear) : Math.max(top + vs / 2, Math.min(y, Math.min(...near) - clear));
      // A ring of the panel's colour would let the footage through (the panel is translucent): the dot is opaque.
      marks.push(`<circle class="cd cd${i}" cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(i === last ? R * 1.25 : R)}" fill="${i === last ? c.accent : c.text}"/>`);
      over.push(`<g class="cv cv${i}">${text("value", shown[i], p.x + slope, y, vs, "middle")}${block(l.lines[i], p.x, H - (foot - 14 * u) / 2, l.size, "middle")}</g>`);
      t(`tl.set("#${id} .cd${i}", { scale: 0, transformOrigin: "50% 50%" }, 0);`);
      t(`tl.to("#${id} .cd${i}", { scale: 1, duration: 0.3, ease: "back.out(1.6)" }, ${r3(at)});`);
    });
  }

  function drawShare() {
    const h = H - top, cy = top + h / 2;
    const arcs = shareGeometry(values);
    const side = arcs.map((a) => ((a.start + a.end) / 2 <= Math.PI ? 1 : -1));
    const most = Math.max(side.filter((s) => s > 0).length, side.filter((s) => s < 0).length);
    const line1 = Math.min(44 * u, (h / most) * 0.46), line2 = line1 * 0.72;
    // The ring gives way to the names: they must stay readable on a phone, a smaller ring still shows its proportions.
    const names = Math.max(...points.map((p) => Math.max(...wraps(p.label).at(-1)!.map((s) => s.length)))) * 30 * u * em;
    const left = W / 2 - names - 44 * u;
    // Below this the ring is a speck between its names (16:9, wide font): rows show the same shares at full width.
    if (left < W * 0.15) return drawRows(true);
    const outer = Math.min(h / 2, W * 0.24, left), thick = outer * 0.36, r = outer - thick / 2;
    const reach = outer + 34 * u, room = W / 2 - reach - 8 * u;
    const vs = valueSize(room, line1), l = fitLabels(points.map((p) => p.label), room, line2, 0, em)!;
    const block1 = (i: number) => vs * 1.1 + l.lines[i].length * l.size * 1.12;
    const mid = (a: { start: number; end: number }) => (a.start + a.end) / 2;
    const xy = (ang: number, rad: number): [number, number] => [W / 2 + rad * Math.sin(ang), cy - rad * Math.cos(ang)];
    // Small shares side by side: their figures are pushed apart, first downwards, then back up from the bottom.
    const ys = arcs.map((a) => xy(mid(a), outer)[1]);
    for (const s of [1, -1]) {
      const own = arcs.map((_, i) => i).filter((i) => side[i] === s).sort((a, b) => ys[a] - ys[b]);
      const total = own.reduce((n, i) => n + block1(i), 0), space = Math.max(0, Math.min(10 * u, (h - total) / own.length));
      let y = top;
      for (const i of own) { ys[i] = Math.max(ys[i], y + block1(i) / 2); y = ys[i] + block1(i) / 2 + space; }
      y = H;
      for (const i of [...own].reverse()) { ys[i] = Math.min(ys[i], y - block1(i) / 2); y = ys[i] - block1(i) / 2 - space; }
    }
    const gap = Math.min((4 * u) / r, ...arcs.map((a) => (a.end - a.start) / 3).filter((g) => g > 0));
    arcs.forEach((a, i) => {
      if (a.end > a.start) {
        const from = a.start + gap / 2, to = a.end - gap / 2, half = (from + to) / 2, len = Math.ceil(r * (to - from)) + 1;
        const [p, q, e] = [from, half, to].map((g) => xy(g, r).map(r1).join(" "));
        // Two half arcs: one SVG arc cannot close a full ring.
        marks.push(`<path class="cm cm${i}" d="M${p}A${r1(r)} ${r1(r)} 0 0 1 ${q}A${r1(r)} ${r1(r)} 0 0 1 ${e}" fill="none" stroke=${ink(i).replace("fill-", "stroke-")} stroke-width="${r1(thick)}" stroke-dasharray="${len}"/>`);
        t(`tl.set("#${id} .cm${i}", { strokeDashoffset: ${len}, opacity: 0 }, 0);`);
        // Firefox and Skia may paint a hairline at a fully offset dash's start, so the arc is also hidden until its time.
        t(`tl.set("#${id} .cm${i}", { opacity: 1 }, ${r3(points[i].at)});`);
        t(`tl.to("#${id} .cm${i}", { strokeDashoffset: 0, duration: 0.55, ease: "power3.out" }, ${r3(points[i].at)});`);
      }
      const s = side[i], [ax, ay] = xy(mid(a), outer + 5 * u), x = W / 2 + s * reach, y = ys[i] - block1(i) / 2;
      const anchor = s > 0 ? "start" : "end";
      over.push(`<g class="cv cv${i}">${baseline(`M${r1(ax)} ${r1(ay)}L${r1(x - s * 12 * u)} ${r1(ys[i])}H${r1(x - s * 2 * u)}`)}${text("value", shown[i], x + s * 6 * u, y + vs * 0.55, vs, anchor)}${block(l.lines[i], x + s * 6 * u, y + vs * 1.1 + (l.lines[i].length * l.size * 1.12) / 2, l.size, anchor)}</g>`);
    });
  }

  t(`tl.set("#${id} .cv", { opacity: 0, y: ${r1(16 * u)} }, 0);`);
  points.forEach((p, i) => t(`tl.to("#${id} .cv${i}", { opacity: 1, y: 0, duration: 0.25, ease: "power3.out" }, ${r3(p.at)});`));
  return {
    svg: `<svg class="chart" width="${r1(W)}" height="${r1(o.height)}" viewBox="0 ${r1(-edge)} ${r1(W)} ${r1(o.height)}">${title}${marks.join("")}${over.join("")}</svg>`,
    tweens, texts,
  };
}

/** Rounded at the end that carries the value, square on the zero line. */
function barPath(x: number, y: number, w: number, h: number, to: "up" | "down" | "left" | "right", radius: number): string {
  const r = Math.min(radius, w / 2, h / 2), [a, b, x1, y1] = [x, y, x + w, y + h].map(r1);
  const q = r1(r), n = (v: number) => r1(v);
  if (to === "up") return `M${a} ${y1}V${n(y + r)}Q${a} ${b} ${n(x + r)} ${b}H${n(x + w - r)}Q${x1} ${b} ${x1} ${n(y + r)}V${y1}Z`;
  if (to === "down") return `M${a} ${b}V${n(y + h - r)}Q${a} ${y1} ${n(x + r)} ${y1}H${n(x + w - r)}Q${x1} ${y1} ${x1} ${n(y + h - r)}V${b}Z`;
  if (to === "right") return `M${a} ${b}H${n(x + w - r)}Q${x1} ${b} ${x1} ${n(y + r)}V${n(y + h - r)}Q${x1} ${y1} ${n(x + w - r)} ${y1}H${a}Z`;
  return `M${x1} ${b}H${n(x + r)}Q${a} ${b} ${a} ${n(y + q)}V${n(y + h - r)}Q${a} ${y1} ${n(x + r)} ${y1}H${x1}Z`;
}
