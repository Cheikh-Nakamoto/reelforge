import { esc, r3 } from "../lib/markup.js";
import type { Beats } from "./beats.js";

/**
 * The product shot (ticket 0017): a screen recording on a phone, lit like a launch film. A plain ground, a slow orbit
 * that ends square to the screen, a specular sweep over the glass, a soft contact shadow, a reflection on the floor,
 * a title revealed letter by letter, then a macro push into the screen. CSS 3D, not WebGL: a Three.js prototype drew
 * the same phone but cost five times the render and needed `currentTime` set from the page for its video texture,
 * which HyperFrames' lint refuses. Nothing here reads pixels or calls a model (decision 2).
 */
export type Product = Beats["products"][number];
export type Ground = "dark" | "light";

/** What the default knows about a device slot (the same ids as `beats.devices`). */
export interface ProductFacts { target: string; kind: "phone" | "browser"; role: "screen" | "broll"; start: number; end: number }

/** An orbit needs its entry (0.8 s), a turn worth watching and the 1.4 s macro push. */
export const MIN_SHOT = 4;
/** The push into the screen takes this long and ends on the cut. */
export const PUSH = 1.4;
/** One line of 130-px type at 1080 fits about this many letters. */
const MAX_TITLE = 18;

export interface PlannedProduct { id: string; target: string; background: Ground; title?: string }

/**
 * The slot the default turns into the hero shot: the first screen part on a phone that lasts long enough. Beats uses
 * it too, so the rig proposes no dolly on a phone that compose will give its own camera.
 */
export function defaultHero<T extends Pick<ProductFacts, "kind" | "role" | "start" | "end">>(slots: T[]): T | undefined {
  return slots.filter((s) => s.kind === "phone" && s.role === "screen" && s.end - s.start >= MIN_SHOT).sort((a, b) => a.start - b.start)[0];
}

/**
 * The slots that become product shots. Default (style `frame.product`): the first screen part on a phone that lasts
 * long enough, one hero shot per video. A hand edit (`beats.products`) picks the slot, the ground (`none` refuses the
 * default) and the title, and may add more. A product shot spends one of the 3D effects: past the budget it is dropped
 * with a note, and the slot keeps its ordinary phone.
 */
export function planProducts(slots: ProductFacts[], overrides: Product[], mode: "none" | Ground, budget: number): { kept: PlannedProduct[]; notes: string[] } {
  const notes: string[] = [];
  const kept: PlannedProduct[] = [];
  const refused = new Set(overrides.filter((o) => o.background === "none").map((o) => o.target));
  const wanted: PlannedProduct[] = [];
  for (const o of overrides) {
    if (o.background === "none") continue;
    const slot = slots.find((s) => s.target === o.target);
    if (!slot) { notes.push(`Plan produit ${o.id} (${o.target}) ignoré : la cible n'existe pas.`); continue; }
    if (slot.kind !== "phone") { notes.push(`Plan produit ${o.id} (${o.target}) ignoré : seul un téléphone devient un plan produit (le navigateur a sa propre 3D).`); continue; }
    if (slot.end - slot.start < MIN_SHOT) { notes.push(`Plan produit ${o.id} (${o.target}) ignoré : ${r3(slot.end - slot.start)} s ne laissent pas de place à l'orbite et à la poussée (${MIN_SHOT} s au moins).`); continue; }
    let title = o.title?.trim() || undefined;
    if (title && [...title].length > MAX_TITLE) { notes.push(`Titre de ${o.id} retiré : plus de ${MAX_TITLE} lettres ne tiennent pas sur une ligne.`); title = undefined; }
    wanted.push({ id: o.id, target: o.target, background: o.background, ...(title ? { title } : {}) });
  }
  if (mode !== "none" && !wanted.length) {
    const hero = defaultHero(slots.filter((s) => !refused.has(s.target)));
    if (hero) wanted.push({ id: `p-${hero.target}`, target: hero.target, background: mode });
  }
  for (const w of wanted.sort((a, b) => slots.findIndex((s) => s.target === a.target) - slots.findIndex((s) => s.target === b.target))) {
    if (kept.length >= budget) { notes.push(`Plan produit de ${w.target} retiré : budget de 3 effets 3D par vidéo atteint (décision 23).`); continue; }
    kept.push(w);
  }
  return { kept, notes };
}

/** The title letters, each its own span: the reveal staggers them. */
export function titleHtml(title: string): string {
  return [...title].map((ch) => `<span class="ptl-l">${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("");
}

/** The geometry the shot needs from the phone's box and the frame. */
export interface ProductGeometry { W: number; H: number; unit: number; cx: number; cy: number; pw: number; ph: number }

/**
 * Where the title sits: above the phone in 9:16, in the left half in 16:9 (the phone moves right to make room). The
 * phone's own centre is `shotCentre`.
 */
export function shotCentre(W: number, H: number, defaultCx: number): number {
  return H > W ? defaultCx : Math.round(W * 0.64);
}

export function titleBox(g: ProductGeometry, vertical: boolean): { left: number; top: number; width: number; size: number; align: "center" | "left" } {
  const size = Math.round((vertical ? 128 : 120) * g.unit);
  if (vertical) return { left: 0, top: Math.max(30, Math.round(g.cy - g.ph / 2 - size * 1.5)), width: g.W, size, align: "center" };
  return { left: Math.round(g.W * 0.07), top: Math.round(g.cy - size * 0.6), width: Math.round(g.W * 0.36), size, align: "left" };
}

/**
 * The shot's tweens, as lines of the timeline. Entry: the phone comes in from -Z while already turning. Orbit: one
 * yaw, the way the entry turned, ending square to the screen. Sweep: one pass of light over the glass. Push: on Z
 * only, towards the viewer like the entry, accelerating into the cut; the blur wrapper's own tweens (stage.ts) cover
 * both ends. `dur` is the slot's length.
 */
export function productTweens(id: string, s: { start: number; end: number }, p: PlannedProduct, unit: number): string[] {
  const out: string[] = [];
  const dur = s.end - s.start;
  const ph = `#${id} .phone`;
  // 0.8 s entry (motion-doctrine's longest single entry, expo.out), landing at the orbit's first angle.
  out.push(`tl.fromTo("${ph}", { rotationY: -38, rotationX: 6, z: -520, y: ${Math.round(220 * unit)}, opacity: 0 }, { rotationY: -30, rotationX: 3, z: 0, y: 0, opacity: 1, duration: 0.8, ease: "expo.out" }, ${r3(s.start)});`);
  const orbit = Math.max(0.8, dur - 0.8 - PUSH);
  out.push(`tl.to("${ph}", { rotationY: 0, rotationX: 0, duration: ${r3(orbit)}, ease: "power2.inOut" }, ${r3(s.start + 0.8)});`);
  out.push(`tl.set("#${id} .pglass", { backgroundPosition: "100% 0" }, 0);`);
  out.push(`tl.to("#${id} .pglass", { backgroundPosition: "0% 0", duration: ${r3(Math.min(1.6, orbit))}, ease: "power1.inOut" }, ${r3(s.start + 0.9)});`);
  out.push(`tl.to("${ph}", { z: ${Math.round(1000 * unit)}, duration: ${PUSH}, ease: "power3.in" }, ${r3(s.end - PUSH)});`);
  out.push(`tl.to("${ph}", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${r3(s.end - 0.2)});`);
  // The contact shadow and the floor come in with the phone and leave as the push passes them.
  out.push(`tl.set("#${id} .pshadow", { opacity: 0 }, 0);`);
  out.push(`tl.to("#${id} .pshadow", { opacity: 1, duration: 0.8, ease: "power2.out" }, ${r3(s.start)});`);
  out.push(`tl.to("#${id} .pshadow", { opacity: 0, duration: 0.5, ease: "power2.in" }, ${r3(s.end - PUSH)});`);
  if (p.title) {
    out.push(`tl.set("#${id} .ptl-l", { opacity: 0, y: ${Math.round(46 * unit)} }, 0);`);
    out.push(`tl.to("#${id} .ptl-l", { opacity: 1, y: 0, duration: 0.5, ease: "power3.out", stagger: 0.07 }, ${r3(s.start + 0.35)});`);
    out.push(`tl.to("#${id} .ptl", { opacity: 0, duration: 0.3, ease: "power2.in" }, ${r3(s.end - PUSH - 0.2)});`);
  }
  return out;
}

export function productCss(unit: number, pw: number, ph: number): string {
  const px = (v: number) => Math.round(v * unit);
  return `
      .devprod .devglow { display: none; }
      .devdark { background: #000; }
      .devlight { background: #f5f5f7; }
      .devprod .phone { -webkit-box-reflect: below ${px(8)}px linear-gradient(transparent 58%, rgba(255,255,255,0.22)); }
      .devprod .phone { box-shadow: 0 0 0 ${Math.max(2, px(3))}px #3a3d45; }
      .devlight .phone { -webkit-box-reflect: below ${px(8)}px linear-gradient(transparent 62%, rgba(255,255,255,0.4)); }
      .pshadow { position: absolute; width: ${Math.round(pw * 1.5)}px; height: ${px(90)}px; border-radius: 50%; }
      .devdark .pshadow { background: radial-gradient(closest-side, rgba(255,255,255,0.15), rgba(255,255,255,0)); }
      .devlight .pshadow { background: radial-gradient(closest-side, rgba(0,0,0,0.3), rgba(0,0,0,0)); }
      .pglass { position: absolute; inset: 0; border-radius: ${Math.round(pw * 0.11)}px; pointer-events: none; mix-blend-mode: screen;
        background: linear-gradient(105deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0) 38%, rgba(255,255,255,0.3) 48%, rgba(255,255,255,0) 58%, rgba(255,255,255,0) 100%);
        background-size: 260% 100%; background-position: 100% 0; }
      .ptl { position: absolute; font-family: Inter, sans-serif; font-weight: 800; letter-spacing: -0.025em; line-height: 1; white-space: nowrap; }
      .devdark .ptl { color: #f5f5f7; }
      .devlight .ptl { color: #1d1d1f; }
      .ptl-l { display: inline-block; }`;
}
