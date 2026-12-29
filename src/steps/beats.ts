import { graphicRun, keyCues } from "./cursor.js";
import { z } from "zod";
import type { Style } from "../lib/style.js";
import { endsClause, NEGATIONS, norm, numericValue, STOPWORDS, type Word } from "../lib/words.js";
import { addEmojis, contextualGraphics, emphasize, pickScenes } from "./contextual.js";
import { behindFxClashes, fxSound, proposeEffects } from "./effects.js";
import type { MatteReport } from "./matte.js";
import { proposeSpaces, schedule } from "./cards.js";
import { proposeCamera, type RigTarget } from "./rig.js";
import { findSeries, MAX_POINTS, seriesEnd } from "./series.js";
import { wantsBrowser } from "./browser.js";
import { defaultHero } from "./product.js";
import { proposeTransitions, turning } from "./transitions.js";

const WordZ = z.object({ id: z.string(), text: z.string(), start: z.number(), end: z.number() });

export const BeatsSchema = z.object({
  duration: z.number(),
  captions: z.array(z.object({
    id: z.string(), start: z.number(), end: z.number(), words: z.array(WordZ),
    /** Index of the key word set larger and in the accent colour (kinetic captions). */
    emphasis: z.number().int().optional(),
    /** Contextual emoji popping above the group. */
    emoji: z.string().optional(),
  })),
  behind: z.array(z.object({
    id: z.string(), wordId: z.string().optional(), text: z.string(), start: z.number(), end: z.number(),
    score: z.number().optional(),
    /** 2.5D orbit of this word, in degrees (signed = direction, 0 = none); absent = the style's `behind.orbit`. */
    orbit: z.number().min(-6).max(6).optional(),
  })),
  mographs: z.array(z.object({
    id: z.string(),
    kind: z.enum(["counter", "callout", "underline", "badge", "list", "question", "url", "compare", "definition", "cta", "hook", "chart"]),
    /** compare: [left, right]; definition: [term, meaning]; hook: title lines. */
    items: z.array(z.string()).optional(),
    start: z.number(), end: z.number(),
    text: z.string(),
    value: z.number().optional(),
    suffix: z.string().optional(),
    label: z.string().optional(),
    wordId: z.string().optional(),
    /**
     * chart: the figures of one spoken series (`series.ts`), each appearing at its `at`. Only what was said: no
     * computed rest. `label` above is its title.
     */
    chart: z.object({
      form: z.enum(["line", "bar", "share"]),
      unit: z.string().default(""),
      points: z.array(z.object({
        label: z.string(), value: z.number().finite(), at: z.number(), wordId: z.string().optional(),
      })).min(2).max(MAX_POINTS),
    }).refine((c) => c.form !== "share" || (c.points.every((p) => p.value >= 0) && c.points.some((p) => p.value > 0)), {
      message: "Des parts (share) ne peuvent pas être négatives ni toutes nulles.",
    }).optional(),
  }).refine((m) => m.kind !== "chart" || m.chart, { message: "Un graphique `chart` demande un champ `chart` (form, unit, points)." })),
  sfx: z.array(z.object({ id: z.string(), kind: z.enum(["whoosh", "pop", "hit", "click", "key", "glitch"]), at: z.number() })),
  /** Cut-timeline instants of the jump cuts (where the rush was cut), for cut-synced framing changes. */
  cuts: z.array(z.number()).default([]),
  /**
   * Frame reductions: the footage shrinks into a rounded card (room for graphics) or a corner bubble (over a screen
   * recording or other B-roll), then returns to full frame.
   */
  frames: z.array(z.object({
    id: z.string(),
    mode: z.enum(["card", "bubble"]),
    start: z.number(),
    end: z.number(),
    /** Footage shown full-frame behind the reduced speaker (muted), from `from` seconds into it. */
    broll: z.object({ src: z.string(), from: z.number().default(0) }).optional(),
    reason: z.string().optional(),
  })).default([]),
  /** Full-screen kinetic typography: the sentence's words slam in as they are spoken. */
  scenes: z.array(z.object({
    id: z.string(),
    start: z.number(),
    end: z.number(),
    words: z.array(WordZ),
    /** Index of the word set in the accent colour. */
    emphasis: z.number().int().optional(),
    /**
     * How the picture hands over to the scene and back (3D budget, decision 23): "portal" is the inverse zoom-through,
     * "cube", "flip" and "stack" turn the rush and the scene as two faces of one solid.
     */
    transition: z.enum(["portal", "cube", "flip", "stack"]).optional(),
  })).default([]),
  /** Parts of an assembled video (several rushes): screen recordings have no speaker to cut out. */
  parts: z.array(z.object({ name: z.string(), kind: z.enum(["face", "screen"]), start: z.number(), end: z.number() })).default([]),
  /** Visual effects: camera shake, zoom punch, white flash, whip pan, light leak, colour pop (subject in colour), pixel art. */
  fx: z.array(z.object({
    id: z.string(),
    kind: z.enum(["shake", "zoomPunch", "flash", "whip", "lightLeak", "colorPop", "rgbSplit", "glitch", "strobe", "ladder", "pixelHit", "pixelWipe"]),
    at: z.number(),
    duration: z.number(),
    /** Why it is there (strong word, cut, keyword…), for the reviewer. */
    reason: z.string().optional(),
  })).default([]),
  /**
   * 3D camera rig (decision 23): a move of the perspective wrapper around one scene (`sc<i>`), graphic (`mg<i>`) or
   * phone (`dv<i>`). Never the rush's camera levels. At most 3 per video.
   */
  camera: z.array(z.object({
    id: z.string(),
    at: z.number(),
    duration: z.number(),
    move: z.enum(["orbit", "crane", "dolly", "truck"]),
    target: z.string(),
    /** Why it is there, for the reviewer. */
    reason: z.string().optional(),
  })).default([]),
  /**
   * Card spaces (decision 23): UI cards floating at different depths, with a depth-of-field blur, and one camera that
   * travels from card to card. A card is a graphic (same kinds and fields as `mographs`); `at` is the instant the camera
   * stops on it (the word that names it). Each space spends one of the 3 3D effects. 2 to 6 cards.
   */
  spaces: z.array(z.object({
    id: z.string(),
    start: z.number(),
    end: z.number(),
    cards: z.array(z.object({
      id: z.string(),
      kind: z.enum(["counter", "callout", "underline", "badge", "list", "question", "url", "compare", "definition", "cta", "hook"]),
      text: z.string(),
      items: z.array(z.string()).optional(),
      value: z.number().optional(),
      suffix: z.string().optional(),
      label: z.string().optional(),
      at: z.number().optional(),
      /**
       * A rectangle cut out of a screen recording, shown as video in place of the card's text (ticket 0057): `part` is
       * the name of a `kind: screen` part, `from` the second of the recording where it starts, `x y w h` positions of
       * the page from 0 to 1 (like `hovers`). No model finds the elements: the editor places them from a frame.
       */
      crop: z.object({
        part: z.string(), from: z.number().min(0), x: z.number(), y: z.number(), w: z.number(), h: z.number(),
      }).optional(),
    })),
    /** Why it is there, for the reviewer. */
    reason: z.string().optional(),
  })).default([]),
  /**
   * Which device shows each screen recording (`dv<i>`: screen parts, then B-roll under a bubble). Absent = the default
   * from the recording's shape (landscape: browser, portrait: phone). A browser is a 3D effect of the budget of 3.
   */
  devices: z.array(z.object({
    id: z.string(),
    target: z.string(),
    kind: z.enum(["phone", "browser"]),
    /** Address shown in the browser's bar. */
    url: z.string().optional(),
  })).default([]),
  /**
   * Hover frames the editor lays on a browser's page (no model finds interface elements): a rounded rectangle, in
   * page positions 0–1, that appears at `at` and stays `duration` s. The page scrolls to it first.
   */
  hovers: z.array(z.object({
    id: z.string(),
    target: z.string(),
    at: z.number(),
    duration: z.number(),
    x: z.number(), y: z.number(), w: z.number(), h: z.number(),
    label: z.string().optional(),
  })).default([]),
  /**
   * The oversized cursor on a screen recording (`target`: `dv<i>`, a phone or a browser): positions of the screen from 0
   * to 1 (`x`, `y` = the arrow's tip), the instant it is there, and whether it clicks. It enters from beyond the screen
   * before the first point, glides from point to point, and leaves after the last. A click sounds (audio.ts).
   */
  cursor: z.array(z.object({
    id: z.string(),
    target: z.string(),
    points: z.array(z.object({ x: z.number(), y: z.number(), at: z.number(), click: z.boolean().default(false) })),
  })).default([]),
  /**
   * Product shots (decision 23, ticket 0017): a phone showing a screen recording (`target`: `dv<i>`), lit like a launch
   * film (plain ground, slow orbit, glass sweep, floor reflection, macro push into the screen). `background` is the
   * ground, or "none" to refuse the default. `title` is revealed letter by letter (18 letters at most). A product shot
   * spends one of the 3 3D effects.
   */
  products: z.array(z.object({
    id: z.string(),
    target: z.string(),
    background: z.enum(["dark", "light", "none"]).default("dark"),
    title: z.string().optional(),
  })).default([]),
  notes: z.array(z.string()).default([]),
});

export type Beats = z.infer<typeof BeatsSchema>;

/** Words that lean on the next one: a caption group never ends on them ("programme de | modification"). */
const CLINGERS = new Set(
  ("a au aux ce ces cet cette d de des du en et l la le les leur leurs ma mes mon nos notre ou par pour qu qu'on " +
    "que qui sa sans ses son sur ta tes ton un une vos votre avec dans chez entre vers mais donc car si " +
    "je j' tu il elle on nous vous ils elles ne n' n'y y me m' te t' se s' c' l'").split(" "),
);

/**
 * Caption groups: break at the word or character limit, a pause of `breakPause`, a clause end or a comma; one group
 * on screen. A group cut by a limit hands a trailing article or preposition on to the next group.
 */
export function groupCaptions(words: Word[], style: Style, duration: number): Beats["captions"] {
  const groups: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    const prev = cur[cur.length - 1];
    const chars = cur.reduce((n, x) => n + x.text.length + 1, 0) + w.text.length;
    const natural = !!prev && (w.start - prev.end >= style.captions.breakPause || endsClause(prev.text) || /,$/.test(prev.text));
    if (prev && (natural || cur.length >= style.captions.maxWords || chars > style.captions.maxChars)) {
      const carry = !natural && cur.length > 1 && CLINGERS.has(norm(prev.text)) ? [cur.pop()!] : [];
      groups.push(cur);
      cur = carry;
    }
    cur.push(w);
  }
  if (cur.length) groups.push(cur);
  return groups.map((g, i) => {
    const next = groups[i + 1];
    const start = Math.max(i === 0 ? 0.1 : 0, g[0].start - 0.05);
    const end = Math.min(next ? next[0].start - 0.02 : duration - 0.05, g[g.length - 1].end + 0.45);
    return { id: `cap${i}`, start: r(start), end: r(Math.max(end, start + 0.3)), words: g };
  });
}

function zscores(xs: number[]): number[] {
  const m = xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, xs.length)) || 1;
  return xs.map((x) => (x - m) / sd);
}

/** z-score of each value against the values whose word starts within ±`span` seconds of it. */
function localZscores(words: Word[], xs: number[], span: number): number[] {
  return xs.map((x, i) => {
    const near = xs.filter((_, j) => Math.abs(words[j].start - words[i].start) <= span);
    const m = near.reduce((s, v) => s + v, 0) / near.length;
    const sd = Math.sqrt(near.reduce((s, v) => s + (v - m) ** 2, 0) / near.length) || 1;
    return (x - m) / sd;
  });
}

/**
 * Score each content word for "say it big": louder than the speaker's average, held longer per letter, long words,
 * words closing a clause, numbers. Function words and very short words are never candidates.
 */
export function scoreWords(words: Word[], rms: number[], windowSec = 0.05) {
  const energy = words.map((w) => {
    const a = Math.floor(w.start / windowSec), b = Math.max(a + 1, Math.ceil(w.end / windowSec));
    const xs = rms.slice(a, b);
    return xs.length ? Math.max(...xs) : -60;
  });
  const perChar = words.map((w) => (w.end - w.start) / Math.max(1, norm(w.text).length));
  // Loudness counts against the voice around the word (±6 s), not the whole video: joined rushes are recorded at
  // different levels, and a quiet screen recording made every word in it look weak.
  const ze = localZscores(words, energy, 6), zd = zscores(perChar);
  return words.map((w, i) => {
    const n = norm(w.text);
    const candidate = n.length >= 4 && !STOPWORDS.has(n) && !n.includes("'");
    const score = ze[i] + 0.5 * zd[i] + (n.length >= 6 ? 0.4 : 0) + (endsClause(w.text) ? 0.6 : 0) +
      (numericValue(w.text) !== null ? 0.5 : 0);
    return { word: w, candidate, score: r(score) };
  });
}


const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }, margin = 0) =>
  a.start < b.end + margin && b.start < a.end + margin;

/** Matte margin around a behind-word: the cutout is shown 0.1 s early and the window adds slack on both sides. */
export function matteWindowFor(b: { start: number; end: number }) {
  return { start: Math.max(0, b.start - 0.3), end: b.end + 0.25 };
}

/**
 * `checkWindow` mattes a candidate window at full rate and says whether it is stable; a rejected candidate is
 * replaced by the next best word. Without a survey (no person found) no word goes behind.
 */
/**
 * A click is synchronised with a press the viewer sees, so it stays; the other cue that lands within `gap` of it (a hit
 * on the cut just before the CTA) moves earlier until the two sounds are distinct (the click was inaudible 27 ms after
 * a hit). Keys are the typing's own ticks and are left alone.
 */
export function separateClicks(sfx: Beats["sfx"], gap = 0.15): void {
  for (const c of sfx.filter((x) => x.kind === "click")) {
    for (const o of sfx) {
      if (o === c || o.kind === "click" || o.kind === "key" || Math.abs(o.at - c.at) >= gap) continue;
      o.at = Math.max(0, Math.round((c.at - gap) * 1000) / 1000);
    }
  }
}

export async function proposeBeats(
  words: Word[],
  rms: number[],
  duration: number,
  style: Style,
  matte: MatteReport | null,
  checkWindow?: (start: number, end: number) => Promise<{ ok: boolean; why?: string }>,
  cuts: number[] = [],
  assembly: { parts: Beats["parts"]; frames: Beats["frames"]; transitions?: number[]; aspects?: number[] } = { parts: [], frames: [] },
): Promise<Beats> {
  const notes: string[] = [];
  // No speaker to cut out on a screen recording, nor while the footage is reduced to a card or bubble.
  const noSpeaker = [
    ...assembly.parts.filter((p) => p.kind === "screen"),
    ...assembly.frames.map((f) => ({ start: f.start - 0.4, end: f.end + 0.4 })),
  ];
  const speakerFree = (a: number, b: number) => !noSpeaker.some((x) => a < x.end && x.start < b);
  const captions = style.captions.enabled ? groupCaptions(words, style, duration) : [];
  const scored = scoreWords(words, rms);
  const scores = new Map(scored.map((s) => [s.word.id, s.score]));
  if (style.captions.emphasis > 1) emphasize(captions, scores);
  if (style.captions.emojis) addEmojis(captions);

  // ---- spoken series: their figures become one chart, whose time is reserved whole before anything else
  const charts = style.mograph.enabled && style.mograph.numbers
    ? findSeries(words).map((s) => ({ s, start: r(Math.max(0.1, s.points[0].at - 0.1)), end: r(Math.min(duration - 0.1, seriesEnd(s))) }))
      // A rush that stops on its last figure leaves no time to read the chart: the counters say more.
      .filter((c) => c.end - c.s.points[c.s.points.length - 1].at >= 1)
    : [];

  // ---- words behind the subject
  const behind: Beats["behind"] = [];
  if (style.behind.enabled && style.behind.max > 0) {
    if (!matte) notes.push("Pas de détourage : aucun mot derrière le sujet.");
    else if (matte.verdict === "bad") {
      notes.push(
        `Personne mal détectée (présente sur ${Math.round(matte.presence * 100)} % des images échantillonnées) : ` +
          "mots derrière désactivés.",
      );
    } else {
      const ranked = scored
        .filter((s) => s.candidate && s.word.start > 0.5 && s.word.start + style.behind.hold < duration - 0.3)
        .sort((a, b) => b.score - a.score);
      const rejected: string[] = [];
      // Each rejected candidate costs a matte pass: stop after a few.
      let tries = 0;
      for (const s of ranked) {
        if (behind.length >= style.behind.max || tries >= style.behind.max + 3) break;
        const win = { start: r(s.word.start - 0.08), end: r(s.word.start - 0.08 + style.behind.hold) };
        if (!speakerFree(win.start, win.end)) continue;
        if (behind.some((b) => overlaps(win, b, style.behind.minGap))) continue;
        if (charts.some((c) => overlaps(win, c, 0.3))) continue;
        if (checkWindow) {
          tries++;
          const mw = matteWindowFor(win);
          const verdict = await checkWindow(mw.start, mw.end);
          if (!verdict.ok) {
            rejected.push(`« ${s.word.text} » à ${win.start.toFixed(1)} s (${verdict.why ?? "instable"})`);
            continue;
          }
        }
        behind.push({ id: `bh${behind.length}`, wordId: s.word.id, text: s.word.text.replace(/[.,!?;:…"«»]/g, ""), ...win, score: s.score });
      }
      if (rejected.length) {
        notes.push(`Détourage instable, mot(s) derrière écarté(s) : ${rejected.join(", ")}. Cause probable : mouvement rapide ou fond chargé.`);
      }
      behind.sort((a, b) => a.start - b.start);
      behind.forEach((b, i) => (b.id = `bh${i}`));
    }
  }

  // ---- kinetic typography scenes: punchlines cut to full-screen type
  // A scene may cut away from a screen recording, not from under a reduced speaker or a behind-word.
  // URLs and calls to action outrank a scene: their windows are kept free.
  // Only their useful part is reserved (typed / read in ~1.3 s); a scene may then cut them short.
  const keep = style.mograph.enabled && style.mograph.contextual
    ? contextualGraphics(words, duration, style, scores).filter((g) => g.kind === "url" || g.kind === "cta")
      .map((g) => ({ start: g.start, end: g.start + 1.3 }))
    : [];
  const scenes = pickScenes(words, scores, duration, style, [...assembly.frames, ...behind, ...keep, ...charts]);
  // A graphic a scene cuts into is shortened to end as the scene starts (if 1 s of it remains), else dropped.
  const sceneFree = (a: { start: number; end: number }) => {
    const hit = scenes.find((s) => overlaps(a, s, 0.05));
    if (!hit) return true;
    if (hit.start > a.start && hit.start - 0.05 - a.start >= 1) {
      a.end = r(hit.start - 0.05);
      return true;
    }
    return false;
  };

  // ---- motion graphics triggered by spoken words
  const mographs: Beats["mographs"] = [];
  // A chart is never shortened (its last point would be missing): it takes its place first, or its counters come back.
  const charted = new Set<string>();
  for (const { s, start, end } of charts) {
    if (mographs.some((m) => overlaps({ start, end }, m, style.mograph.minGap)) || scenes.some((x) => overlaps({ start, end }, x, 0.05))) continue;
    const noun = /^[%€$]?$/.test(s.unit) ? undefined : s.unit;
    mographs.push({
      id: `mg${mographs.length}`, kind: "chart", start, end, text: s.points.map((p) => p.label).join(" · "),
      ...(noun ? { label: noun } : {}), wordId: s.points[0].wordId, chart: { form: s.form, unit: s.unit, points: s.points.map((p) => ({ ...p, at: r(p.at) })) },
    });
    for (const id of s.wordIds) charted.add(id);
  }
  // Contextual graphics first (a question, a URL, a comparison… says more than a keyword badge), then keywords.
  if (style.mograph.enabled && style.mograph.contextual) {
    for (const c of contextualGraphics(words, duration, style, scores).sort((a, b) => a.start - b.start)) {
      if (mographs.some((m) => overlaps(c, m, c.kind === "hook" ? 0.3 : style.mograph.minGap))) continue;
      if (c.kind !== "hook" && behind.some((b) => overlaps(c, b, 0.3))) continue;
      if (!sceneFree(c)) continue;
      mographs.push({ ...c, id: `mg${mographs.length}` });
    }
  }
  if (style.mograph.enabled) {
    const lexicon = style.mograph.triggers.flatMap((t) => t.words.map((w) => ({ key: norm(w), t })));
    words.forEach((w, i) => {
      const n = norm(w.text);
      let beat: Beats["mographs"][number] | null = null;
      if (charted.has(w.id)) return;
      const value = style.mograph.numbers ? numericValue(w.text) : null;
      if (value !== null && value >= 2) {
        // Label: the next one or two content words ("30 jours", "50 % de marge").
        // Stop at the clause end: "50 euros par mois. Attention" must not label the counter "euros attention".
        const after: Word[] = [];
        for (const x of words.slice(i + 1, i + 5)) {
          after.push(x);
          // A label is the noun group after the number: stop at any punctuation ("10 minutes, vous voyez").
          if (/[,.;:!?…]$/.test(x.text) || endsClause(words[i].text)) break;
        }
        // The natural phrase ("euros par mois"), at most 3 words, never ending on a function word.
        const phrase = endsClause(w.text) ? [] : after.slice(0, 3);
        while (phrase.length && STOPWORDS.has(norm(phrase[phrase.length - 1].text))) phrase.pop();
        const label = phrase.map((x) => x.text.replace(/[.,!?;:…]/g, "")).join(" ");
        const suffix = /%/.test(w.text) || norm(words[i + 1]?.text ?? "").startsWith("pourcent") ? "%" :
          /€/.test(w.text) || norm(words[i + 1]?.text ?? "") === "euros" ? "€" : "";
        beat = { id: "", kind: "counter", start: w.start - 0.1, end: w.start + 2.4, text: w.text, value, suffix, label, wordId: w.id };
      } else {
        const hit = lexicon.find((l) => l.key === n);
        // "ça ne pose pas de problème" must not raise a "PROBLÈME!" callout: skip negated keywords.
        const negated = words.slice(Math.max(0, i - 4), i).some((x) => NEGATIONS.has(norm(x.text)));
        if (hit && !negated) {
          beat = {
            id: "", kind: hit.t.kind, start: w.start - 0.1, end: w.start + 2.2,
            text: (hit.t.label ?? w.text).replace(/[.,!?;:…]/g, ""), label: hit.t.label, wordId: w.id,
          };
        }
      }
      if (!beat) return;
      beat.start = r(Math.max(0.1, beat.start));
      beat.end = r(Math.min(duration - 0.1, beat.end));
      if (mographs.some((m) => overlaps(beat!, m, style.mograph.minGap))) return;
      if (behind.some((b) => overlaps(beat!, b, 0.3))) return;
      if (!sceneFree(beat)) return;
      mographs.push({ ...beat, id: `mg${mographs.length}` });
    });
  }

  // ---- card space: neighbouring graphics staged together in depth (one 3D effect, before frames: a sequence of cards
  // needs no card reduction per graphic)
  const staged = proposeSpaces(mographs, { scenes, behind, duration }, style, {});
  const spaces = staged.spaces;
  mographs.splice(0, mographs.length, ...staged.mographs);

  // ---- frame reductions: the assembly's (a face over B-roll), then cards that give motion graphics room
  const frames: Beats["frames"] = assembly.frames.map((f) => ({ ...f }));
  if (style.frame.reduceOn === "mographs") {
    for (const m of mographs) {
      if (m.kind !== "counter" && m.kind !== "list" && m.kind !== "callout" && m.kind !== "chart") continue;
      const win = { start: r(Math.max(0, m.start - 0.25)), end: r(Math.min(duration, m.end + 0.35)) };
      if (frames.some((f) => overlaps(win, f, 0.8)) || behind.some((b) => overlaps(win, b, 0.3))) continue;
      frames.push({ id: "", mode: "card", ...win, reason: `${m.kind} « ${m.text} »` });
    }
  }
  frames.sort((a, b) => a.start - b.start).forEach((f, i) => (f.id = `fr${i}`));

  // ---- visual effects
  const fx = proposeEffects(words, { behind, mographs, cuts, duration, scenes }, style);

  // ---- 3D camera rig: phones (as compose mounts them: screen parts, then B-roll under a bubble), scenes, graphics
  const devices: RigTarget[] = [];
  // A recording that compose will mount as a browser already spends one 3D effect there (planDevices): it takes no
  // dolly here, and that budget stays for a scene or a graphic. `aspects` = the recordings' shapes, in device order.
  const browsers = new Set<string>();
  const slots: { target: string; kind: "phone" | "browser"; role: "screen" | "broll"; start: number; end: number }[] = [];
  if (style.frame.device) {
    const slot = (start: number, end: number, role: "screen" | "broll") => {
      const target = `dv${devices.length}`;
      const aspect = assembly.aspects?.[devices.length];
      const said = captions.filter((c) => c.end > start && c.start < end).flatMap((c) => c.words.map((w) => w.text)).join(" ");
      const browser = aspect !== undefined && wantsBrowser({ aspect, text: said });
      if (browser) browsers.add(target);
      slots.push({ target, kind: browser ? "browser" : "phone", role, start, end });
      devices.push({ target, start, end });
    };
    for (const p of assembly.parts) if (p.kind === "screen") slot(p.start, p.end, "screen");
    for (const f of frames) if (f.broll) slot(f.start, f.end, "broll");
  }
  // The default product shot (product.ts) has its own camera, like a browser: no dolly, and it counts in the budget.
  const hero = style.frame.product !== "none" ? defaultHero(slots) : undefined;
  if (hero) browsers.add(hero.target);
  // Scenes that turn (cube, flip) spend 3D effects first; the rig takes what is left of the budget.
  const turns = proposeTransitions(scenes, { fx, behind, duration }, style);
  scenes.forEach((s, i) => { if (turns[i] !== "portal") s.transition = turns[i]; });
  const camera = proposeCamera({ scenes, mographs, devices }, style, {
    used: turning(turns) + spaces.length + browsers.size,
    skip: new Set([...browsers, ...turns.flatMap((k, i) => (k === "portal" ? [] : [`sc${i}`]))]),
  });

  // ---- sound design cues (one cue per moment: an effect does not stack a second sound on a graphic's)
  const sfx: Beats["sfx"] = [];
  if (style.audio.sfx) {
    const add = (kind: Beats["sfx"][number]["kind"], at: number) => {
      if (!sfx.some((x) => Math.abs(x.at - at) < 0.3)) sfx.push({ id: "", kind, at: r(Math.max(0, at)) });
    };
    // A cue is where the sound lands (audio.ts aligns a whoosh's peak, any other sound's attack, on it).
    for (const tr of assembly.transitions ?? []) add("whoosh", tr);
    for (const b of behind) add("whoosh", behindWhooshAt(b.start));
    for (const sc of scenes) {
      add("hit", sc.start + 0.02);
      if (sc.emphasis !== undefined) add("pop", sc.words[sc.emphasis].start);
      add("whoosh", sc.end - 0.1);
    }
    for (const sp of spaces) {
      const sch = schedule(sp);
      if (!sch) continue;
      // Each card lands with a pop (a hit on a figure); the camera's travel to it whooshes before.
      sp.cards.forEach((c, k) => {
        if (k > 0) add("whoosh", sch.focus[k] - 0.35);
        add(c.kind === "counter" ? "hit" : "pop", sch.focus[k]);
      });
    }
    for (const m of mographs) {
      if (m.kind === "url") {
        // The cursor's click lands on the same instant as the bar's focus; then a key tick under each character when
        // the style asks for it (the schedule is the one the composition types on).
        const run = graphicRun({ kind: "url", start: m.start, end: m.end, frame: { W: 1080, H: 1920 }, size: 80 });
        sfx.push({ id: "", kind: "click", at: run.click });
        if (style.audio.keys) for (const k of keyCues(m.text, run.typeFrom, m.text, run.typeBudget)) sfx.push({ id: "", kind: k.kind, at: k.at });
        continue;
      }
      if (m.kind === "cta") {
        // The pop of the arrival, then the click that presses the button.
        add("pop", m.start);
        sfx.push({ id: "", kind: "click", at: graphicRun({ kind: "cta", start: m.start, end: m.end, frame: { W: 1080, H: 1920 }, size: 80 }).click });
        continue;
      }
      if (m.chart) {
        // Each point lands on its word; figures closer than 0.3 s share one pop (`add`).
        for (const p of m.chart.points) add("pop", p.at);
        continue;
      }
      add(m.kind === "counter" || m.kind === "hook" ? "hit" : "pop", m.start);
    }
    for (const f of fx) {
      const k = fxSound(f.kind);
      // A whip's whoosh peaks on its cut (mid-effect); a flash hits on its peak.
      if (k) add(k, f.kind === "whip" ? f.at + f.duration / 2 : f.kind === "flash" ? f.at + 0.03 : f.at);
      // A ladder ticks on each of its zoom steps.
      if (f.kind === "ladder") for (let s = 1; s < 4; s++) sfx.push({ id: "", kind: "click", at: r(f.at + (s * (f.duration - 0.18)) / 4) });
    }
    separateClicks(sfx);
    sfx.sort((a, b) => a.at - b.at).forEach((x, i) => (x.id = `sfx${i}`));
  }

  if (!behind.length && style.behind.enabled && matte && matte.verdict !== "bad") {
    notes.push("Aucun mot fort trouvé hors des zones instables.");
  }
  return { duration: r(duration), captions, behind, mographs, sfx, cuts: cuts.map(r), fx, frames, scenes, camera, spaces, devices: [], hovers: [], cursor: [], products: [], parts: assembly.parts, notes };
}

const r = (t: number) => Math.round(t * 1000) / 1000;

/** Where a behind-word's whoosh peaks: as the word lands (its entrance runs 0.28–0.5 s). */
export const behindWhooshAt = (start: number) => r(start + 0.1);

const CHART_FORMS = { line: "courbe", bar: "barres", share: "parts" } as const;
const chartSummary = (c: NonNullable<Beats["mographs"][number]["chart"]>) =>
  `${CHART_FORMS[c.form]}${c.unit ? ` (${c.unit})` : ""} : ${c.points.map((p) => `${p.label} ${p.value} à ${p.at.toFixed(2)} s`).join(", ")}`;

/** One-line-per-beat summary for the reviewer (LLM or human). */
export function beatsSummary(b: Beats): string {
  const lines = [
    `Durée ${b.duration.toFixed(1)} s · ${b.captions.length} groupes de sous-titres · ${b.behind.length} mot(s) derrière · ` +
      `${b.mographs.length} motion graphic(s) · ${b.fx.length} effet(s) · ${b.sfx.length} SFX`,
  ];
  for (const x of b.behind) lines.push(`  derrière  ${x.start.toFixed(2)}–${x.end.toFixed(2)}  « ${x.text} » (score ${x.score ?? "-"}${x.orbit === undefined ? "" : `, orbite ${x.orbit}°`})`);
  for (const s of b.scenes) lines.push(`  scène     ${s.start.toFixed(2)}–${s.end.toFixed(2)}  « ${s.words.map((w) => w.text).join(" ")} »${s.transition && s.transition !== "portal" ? ` · transition ${s.transition}` : ""}`);
  for (const f of b.frames) lines.push(`  cadre ${f.mode.padEnd(6)} ${f.start.toFixed(2)}–${f.end.toFixed(2)}  ${f.broll ? `sur ${f.broll.src} ` : ""}${f.reason ?? ""}`);
  for (const f of b.fx) lines.push(`  fx ${f.kind.padEnd(9)} ${f.at.toFixed(2)}–${(f.at + f.duration).toFixed(2)}  ${f.reason ?? ""}`);
  for (const m of b.mographs) lines.push(`  ${m.kind.padEnd(9)} ${m.start.toFixed(2)}–${m.end.toFixed(2)}  « ${m.text} »${m.label ? ` / ${m.label}` : ""}${m.chart ? ` · ${chartSummary(m.chart)}` : ""}`);
  for (const c of b.camera ?? []) lines.push(`  caméra ${c.move.padEnd(6)} ${c.at.toFixed(2)}–${(c.at + c.duration).toFixed(2)}  sur ${c.target} ${c.reason ?? ""}`);
  for (const sp of b.spaces ?? []) lines.push(`  espace    ${sp.start.toFixed(2)}–${sp.end.toFixed(2)}  ${sp.cards.length} cartes (${sp.cards.map((c) => `${c.kind} « ${c.text} »`).join(", ")}) ${sp.reason ?? ""}`);
  for (const d of b.devices ?? []) lines.push(`  appareil ${d.target} = ${d.kind}${d.url ? ` (${d.url})` : ""}`);
  for (const p of b.products ?? []) lines.push(`  produit   ${p.target} sur fond ${p.background}${p.title ? ` « ${p.title} »` : ""}`);
  for (const h of b.hovers ?? []) lines.push(`  survol    ${h.at.toFixed(2)}–${(h.at + h.duration).toFixed(2)}  sur ${h.target} (${h.x}, ${h.y}, ${h.w}×${h.h})${h.label ? ` « ${h.label} »` : ""}`);
  for (const n of b.notes) lines.push(`  ⚠ ${n}`);
  // Told at review, not only in QA: a hand-edited camera effect under a behind-word is neutralized at composition.
  for (const c of behindFxClashes(b)) lines.push(`  ⚠ ${c.note}`);
  for (const w of b.behind) {
    const fr = b.frames.find((f) => w.start < f.end && w.end > f.start);
    if (fr) lines.push(`  ⚠ Mot derrière « ${w.text} » dans la réduction de cadre ${fr.id} : il sera retiré à la composition (décision 9).`);
  }
  return lines.join("\n");
}
