import type { Beats } from "./beats.js";

/**
 * Oversized cursor and realistic typing (oversized-cursor, motion-doctrine). Pure: the composition draws what these
 * functions plan, so tests pin the instants without a browser.
 */

export type Cursor = Beats["cursor"][number];
type Point = Cursor["points"][number];

const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** mulberry32 over a string hash: the same text types the same way on every render (no Math.random in a composition). */
export function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const HOLD_AFTER = new Set([".", "/", "-", "_", ":", "@", "?", "&", "=", " ", ","]);

/**
 * Instants at which each character appears. Intervals vary (a hand is not a metronome: 45–110 ms, with a rare
 * hesitation), the character after a separator waits longer, and the first one waits a beat for the eye to land on the
 * caret. With `budget`, the whole run is compressed to fit it, ratios kept.
 */
export function typingTimes(text: string, start: number, seed: string, budget = Infinity): number[] {
  const rnd = seeded(seed);
  const chars = [...text];
  const raw: number[] = [];
  let t = 0.1;
  chars.forEach((c, k) => {
    if (k > 0) {
      t += 0.045 + rnd() * 0.065 + (rnd() < 0.08 ? 0.12 : 0);
      if (HOLD_AFTER.has(chars[k - 1])) t += 0.05 + rnd() * 0.07;
    }
    raw.push(t);
  });
  const span = raw.length ? raw[raw.length - 1] : 0;
  const k = span > budget ? budget / span : 1;
  return raw.map((x) => r3(start + x * k));
}

export interface GraphicRun {
  /** Offsets are from the tip's target, in px: the cursor travels the whole frame height to enter and leave. */
  enter: { at: number; duration: number; fromX: number; fromY: number };
  click: number;
  /** First character; the click causes it. */
  typeFrom: number;
  /** Seconds the typing may take before the cursor has to be gone. */
  typeBudget: number;
  /** The cursor steps aside from the text while typing. */
  drift: { at: number; duration: number; x: number; y: number };
  exit: { at: number; duration: number; toX: number; toY: number };
}

/**
 * The cursor's part in a url bar or a CTA: enters from below the frame, glides to the target, clicks, and the click
 * ignites the next beat (typing, or the button's release). `size` is the cursor's box in px.
 */
export function graphicRun(o: { kind: "url" | "cta"; start: number; end: number; frame: { W: number; H: number }; size: number }): GraphicRun {
  const { W, H } = o.frame;
  const off = H + o.size;
  const url = o.kind === "url";
  // The graphic tips in for 0.55 s: the tip lands once the target holds still.
  const enterDur = url ? 0.6 : 0.55;
  const enterAt = o.start;
  const click = r3(enterAt + enterDur + (url ? 0.12 : 0.15));
  const typeFrom = r3(click + 0.1);
  const latest = o.end - 0.34 - 0.04;
  // Leaves 0.3 s after the press (the release is 0.35 s): over before the graphic starts its own exit when it can.
  const exitDur = url ? 0.55 : Math.max(0.3, Math.min(0.55, latest - (click + 0.3)));
  const typeBudget = url ? Math.max(0.4, latest - exitDur - 0.15 - typeFrom) : 0;
  // A url bar's cursor steps aside first (0.6 s), then leaves once the typing is done.
  const exitAt = r3(url ? Math.max(typeFrom + typeBudget + 0.15, click + 0.15 + 0.6 + 0.05) : click + 0.3);
  return {
    enter: { at: r3(enterAt), duration: enterDur, fromX: Math.round(W * 0.12), fromY: off },
    click,
    typeFrom,
    typeBudget: r3(typeBudget),
    drift: { at: r3(click + 0.15), duration: 0.6, x: Math.round(W * 0.14), y: Math.round(W * 0.08) },
    exit: { at: exitAt, duration: exitDur, toX: Math.round(W * 0.1), toY: off },
  };
}

/**
 * Keeps the cursor tracks a screen recording can show: sorted points, positions clamped to the screen, the track on
 * a known device and every point inside its window. Returns the reason for what it drops.
 */
export function planCursor(
  cursors: Cursor[], devices: { id: string; start: number; end: number }[],
): { kept: Cursor[]; notes: string[] } {
  const kept: Cursor[] = [];
  const notes: string[] = [];
  for (const c of cursors) {
    const d = devices.find((x) => x.id === c.target);
    if (!d) {
      notes.push(`Curseur ${c.id} : cible ${c.target} inconnue (un téléphone ou un navigateur, dv<i>).`);
      continue;
    }
    const pts: Point[] = c.points
      .filter((p) => p.at >= d.start && p.at <= d.end)
      .map((p) => ({ ...p, x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) }))
      .sort((a, b) => a.at - b.at);
    if (!pts.length) {
      notes.push(`Curseur ${c.id} : aucun point dans la fenêtre de ${c.target} (${d.start}–${d.end} s).`);
      continue;
    }
    kept.push({ ...c, points: pts });
  }
  return { kept, notes };
}

/** Click sounds for the clicks of the cursor tracks that no cue covers yet (within 60 ms). */
export function cursorClickCues(cursors: Cursor[], existing: { at: number }[]): { kind: "click"; at: number }[] {
  const out: { kind: "click"; at: number }[] = [];
  for (const c of cursors) for (const p of c.points) {
    if (p.click && ![...existing, ...out].some((e) => Math.abs(e.at - p.at) < 0.06)) out.push({ kind: "click", at: p.at });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The key tick under each character typed, at the instants `typingTimes` gives. */
export function keyCues(text: string, start: number, seed: string, budget: number): { kind: "key"; at: number }[] {
  return typingTimes(text, start, seed, budget).map((at, k) => ({ at, c: [...text][k] }))
    .filter((x) => x.c !== " ").map((x) => ({ kind: "key" as const, at: x.at }));
}

// ---------------------------------------------------------------------------------------------------------------
// Drawing. The tip of the house arrow sits at 21 % / 14 % of its box (a 24-unit viewBox): targets are aimed with the tip.
const TIP = { x: 0.21, y: 0.14 };
const ARROW = "M5 3.4 L5 19 L9 15.2 L11.8 21 L14.2 19.9 L11.5 14.2 L17 14 Z";

export function cursorCss(): string {
  return `.curwrap { position: relative; display: inline-block; }
      .cursor { position: absolute; z-index: 20; pointer-events: none; will-change: transform; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.3)); }
      .cursor svg { width: 100%; height: 100%; display: block; overflow: visible; }`;
}

/** A cursor of `size` px whose tip rests on (x, y), fractions of the box it is placed in. */
export function cursorEl(size: number, x: number, y: number, id = ""): string {
  const m = `${-Math.round(TIP.y * size)}px 0 0 ${-Math.round(TIP.x * size)}px`;
  return `<div class="cursor"${id ? ` id="${id}"` : ""} style="width:${size}px;height:${size}px;margin:${m};left:${r3(x * 100)}%;top:${r3(y * 100)}%"><svg viewBox="0 0 24 24"><path d="${ARROW}" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg></div>`;
}

type T = (line: string) => void;

/** The tap: compress 0.1 s, release 0.22 s, pivoting on the tip (a 1:2 ratio reads as a real tap). */
export function tapTweens(sel: string, at: number, t: T) {
  const origin = `transformOrigin: "${r3(TIP.x * 100)}% ${r3(TIP.y * 100)}%"`;
  t(`tl.to("${sel}", { scale: 0.84, duration: 0.1, ease: "power2.in", ${origin} }, ${r3(at)});`);
  t(`tl.to("${sel}", { scale: 1, duration: 0.22, ease: "power2.out", ${origin} }, ${r3(at + 0.1)});`);
}

/** Entry, click, aside-drift and exit of a graphic's cursor, in px offsets from the tip's target. */
export function cursorTweens(sel: string, run: GraphicRun, drifts: boolean, t: T) {
  t(`tl.set("${sel}", { x: ${run.enter.fromX}, y: ${run.enter.fromY} }, 0);`);
  t(`tl.to("${sel}", { x: 0, y: 0, duration: ${run.enter.duration}, ease: "power3.out" }, ${run.enter.at});`);
  tapTweens(sel, run.click, t);
  if (drifts) t(`tl.to("${sel}", { x: ${run.drift.x}, y: ${run.drift.y}, duration: ${run.drift.duration}, ease: "power2.out" }, ${run.drift.at});`);
  t(`tl.to("${sel}", { x: ${run.exit.toX + (drifts ? run.drift.x : 0)}, y: ${run.exit.toY}, duration: ${run.exit.duration}, ease: "power2.in" }, ${run.exit.at});`);
}

/**
 * A cursor track on a device's screen: enters from below the screen on one vertical, glides point to point (each
 * glide lands on its point's instant), taps on the clicks and leaves downward after the last point. The element sits
 * at the screen's top-left corner and moves by x/y in px of `box` (the screen's size): left/top tweens snap to device
 * pixels under the frame-by-frame capture (`hyperframes check` rejects them), so the tip is placed by transform.
 */
export function trackTweens(id: string, c: Cursor, win: { start: number; end: number }, t: T, box: { w: number; h: number }) {
  const pts = c.points;
  const first = pts[0];
  const px = (v: number) => Math.round(v * box.w), py = (v: number) => Math.round(v * box.h);
  t(`tl.set("#${id}", { x: ${px(first.x)}, y: ${py(1.16)} }, 0);`);
  const enterAt = Math.max(win.start, first.at - 0.7);
  t(`tl.to("#${id}", { x: ${px(first.x)}, y: ${py(first.y)}, duration: ${r3(first.at - enterAt)}, ease: "power3.out" }, ${r3(enterAt)});`);
  pts.forEach((p, k) => {
    if (p.click) tapTweens(`#${id}`, p.at, t);
    const next = pts[k + 1];
    if (!next) return;
    const from = Math.max(p.at + (p.click ? 0.32 : 0.05), next.at - 0.9);
    if (next.at - from < 0.12) return;
    t(`tl.to("#${id}", { x: ${px(next.x)}, y: ${py(next.y)}, duration: ${r3(next.at - from)}, ease: "power2.out" }, ${r3(from)});`);
  });
  const last = pts[pts.length - 1];
  const exitAt = Math.min(last.at + (last.click ? 0.4 : 0.2), win.end - 0.45 - 0.55);
  t(`tl.to("#${id}", { y: ${py(1.18)}, duration: 0.55, ease: "power2.in" }, ${r3(Math.max(last.at + 0.05, exitAt))});`);
}
