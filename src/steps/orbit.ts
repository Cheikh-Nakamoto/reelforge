import type { Style } from "../lib/style.js";
import type { Beats } from "./beats.js";

/** Perspective of the orbit's scene, in px at 1080 (same as the rig's). */
export const ORBIT_PERSPECTIVE = 1800;
/** The last stretch of a window brings the turn back to flat, so the cut out of the plate is invisible. */
export const ORBIT_RETURN = 0.2;
const MIN_WINDOW = 0.6;
/** Gap kept between the turn and a camera effect, in seconds. */
const CLEARANCE = 0.05;

export interface OrbitMove {
  id: string;
  start: number;
  end: number;
  /** Degrees reached at the end of the turn (signed). */
  deg: number;
  /** px at 1080 between the cutout (z 0) and the plate. */
  depth: number;
}

// What would not follow the plate: camera moves (they hold the rush still under the word) and the effects baked into
// the footage only (RGB split, glitch): the plate has none of them. The colour pop has a grey plate of its own
// (`plate-bw.mp4`), and it is on every behind-word by default, so it must not block the orbit.
const BLOCKING = new Set(["shake", "zoomPunch", "whip", "ladder", "rgbSplit", "glitch"]);

/**
 * Which behind-words get an orbit. A word's own `orbit` wins over the style's amplitude (0 = none); successive words
 * turn opposite ways by default. `plates` (when given) are the words whose matte window produced a plate.
 */
export function planOrbit(
  behind: Beats["behind"],
  fx: Beats["fx"],
  style: Style,
  plates?: Set<string>,
): { moves: OrbitMove[]; notes: string[] } {
  const moves: OrbitMove[] = [];
  const notes: string[] = [];
  const { amplitude, depth } = style.behind.orbit;
  behind.forEach((b, i) => {
    const deg = b.orbit ?? (i % 2 === 0 ? amplitude : -amplitude);
    if (!deg || depth <= 0) return;
    if (plates && !plates.has(b.id)) return;
    if (b.end - b.start < MIN_WINDOW) return;
    // The free stretches of the window, between the effects that would not follow the plate: the longest one orbits.
    // A punch on the word's first frames is the usual case, so the turn then starts when it is over.
    const hits = fx
      .filter((f) => BLOCKING.has(f.kind) && f.at < b.end && f.at + f.duration > b.start)
      .sort((x, y) => x.at - y.at);
    let free = [{ start: b.start, end: b.end }];
    for (const f of hits) {
      free = free.flatMap((r) =>
        f.at >= r.end || f.at + f.duration <= r.start
          ? [r]
          : [{ start: r.start, end: Math.min(r.end, f.at - CLEARANCE) }, { start: Math.max(r.start, f.at + f.duration + CLEARANCE), end: r.end }],
      );
    }
    const best = free.filter((r) => r.end - r.start >= MIN_WINDOW).sort((x, y) => y.end - y.start - (x.end - x.start))[0];
    if (!best) {
      const clash = hits[0];
      notes.push(
        `Orbite du mot derrière « ${b.text} » (${b.id}) coupée : l'effet ${clash.id} (${clash.kind}, ${clash.at.toFixed(2)} s) ` +
          `tombe dans sa fenêtre et ne laisse pas ${MIN_WINDOW} s libres. Déplace l'un des deux dans beats.json.`,
      );
      return;
    }
    moves.push({ id: b.id, start: Math.round(best.start * 1000) / 1000, end: Math.round(best.end * 1000) / 1000, deg, depth });
  });
  return { moves, notes };
}

/**
 * Scale reached at the end of the turn, so the turned plate never uncovers the frame's edge: its edge slides by about
 * depth·sin(angle) on each side, plus a few px for the perspective.
 */
export function orbitScale(deg: number, depth: number, width: number): number {
  const slide = 2 * depth * Math.sin((Math.abs(deg) * Math.PI) / 180) + 10;
  return Math.round((1 + slide / width) * 1000) / 1000;
}
