import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { r3 } from "../lib/markup.js";
import { ROOT } from "../lib/project.js";
import type { Style } from "../lib/style.js";
import type { Beats } from "./beats.js";

/**
 * Pixel art effects from PixelFX (MIT, vendored in templates/vendor/pixelfx). Their particles are simulated once here,
 * at a fixed step and seed, and tiled into one PNG per effect; the composition only shows frame n of the sheet at time
 * t, so a backward seek gives the same picture. In this file because compose hashes it: change the commit, the table
 * or the bake and the sheets are redrawn.
 */
export const PIXELFX_COMMIT = "5294518ce7c72e48b6100a744596e0acf57f2826";

/** Sheets are drawn at the videos' 30 fps; one pixel of a sheet is a block of `PIXEL_BASE`th of the short side. */
export const PIXEL_FPS = 30;
const PIXEL_BASE = 180;
const COLS = 10;
const SEED = 7;

/** A wipe hides the cut for its middle: the sheet is played so that this moment falls half-way. */
export const WIPE_DURATION = 0.9;

type HitName = Exclude<Style["pixel"]["hit"], "none">;
type WipeName = Style["pixel"]["wipe"];
export type PixelName = HitName | WipeName;

interface Vendored {
  file: string;
  size: [number, number];
  /** Where the effect is born (its `origin`), and the point of the picture to lay on the target. */
  origin: [number, number];
  aim: [number, number];
  /** Seconds on screen and how fast the effect's own clock runs. */
  duration: number;
  speed: number;
}

/** The modules' own figures, repeated because the composition is laid out without loading them (a test compares). */
export const PIXEL_FX: Record<PixelName, Vendored> = {
  // The strike lands 26 px above its origin.
  "crit-hit": { file: "fx/impacts/crit-hit.js", size: [216, 136], origin: [84, 106], aim: [84, 80], duration: 0.9, speed: 1 },
  confetti: { file: "fx/ui/confetti.js", size: [200, 140], origin: [100, 126], aim: [100, 126], duration: 1.7, speed: 2 },
  // Late in their fully closed time (own clock), so that the opening half also has time to end.
  "diamond-wipe": { file: "fx/transitions/diamond-wipe.js", size: [320, 180], origin: [0, 0], aim: [0, 0], duration: WIPE_DURATION, speed: 0.94 / (WIPE_DURATION / 2) },
  "pixel-dissolve": { file: "fx/transitions/pixel-dissolve.js", size: [320, 180], origin: [0, 0], aim: [0, 0], duration: WIPE_DURATION, speed: 1.04 / (WIPE_DURATION / 2) },
};

export interface PixelSheet {
  name: PixelName;
  file: string;
  /** One frame, in sheet pixels, and the sheet's grid. */
  w: number;
  h: number;
  cols: number;
  rows: number;
  frames: number;
  /** Screen pixels per sheet pixel: a whole number, or blocks would have uneven sizes. */
  scale: number;
  aim: [number, number];
  /** A wide wipe turned a quarter so that it covers a vertical frame at the same block size. */
  turned: boolean;
}

/** The hit a style draws; an effect set by hand in beats.json in a style that has none still shows something. */
export const pixelHitName = (style: Style): HitName => (style.pixel.hit === "none" ? "crit-hit" : style.pixel.hit);

/** Layout of the sheet of one effect kind for one frame size. Pure: the composition and the bake both read it. */
export function pixelSheet(kind: "pixelHit" | "pixelWipe", style: Style, W: number, H: number): PixelSheet {
  const name: PixelName = kind === "pixelHit" ? pixelHitName(style) : style.pixel.wipe;
  const fx = PIXEL_FX[name];
  const turned = kind === "pixelWipe" && H > W;
  const [w, h] = turned ? [fx.size[1], fx.size[0]] : fx.size;
  const frames = Math.round(fx.duration * PIXEL_FPS);
  const scale = kind === "pixelWipe" ? Math.ceil(Math.max(W / w, H / h)) : Math.max(1, Math.round(Math.min(W, H) / PIXEL_BASE));
  return { name, file: kind === "pixelHit" ? "pixel-hit.png" : "pixel-wipe.png", w, h, cols: COLS, rows: Math.ceil(frames / COLS), frames, scale, aim: fx.aim, turned };
}

/** The sheets a composition needs: none unless a pixel effect is in its beats. */
export function pixelSheets(style: Style, W: number, H: number, fx: Pick<Beats["fx"][number], "kind">[]): PixelSheet[] {
  return (["pixelHit", "pixelWipe"] as const).filter((k) => fx.some((f) => f.kind === k)).map((k) => pixelSheet(k, style, W, H));
}

/** Every frame of a sheet as raw RGBA. */
export async function drawPixelFrames(sheet: PixelSheet, palette?: string[]): Promise<Buffer[]> {
  const load = (file: string) => import(pathToFileURL(join(ROOT, "templates", "vendor", "pixelfx", file)).href);
  const core = await load("core/index.js");
  const spec = PIXEL_FX[sheet.name];
  const module = await load(spec.file);
  const opts: Record<string, unknown> = { seed: SEED, x: spec.origin[0], y: spec.origin[1] };
  if (sheet.turned) Object.assign(opts, { x: sheet.w, y: 0, angle: Math.PI / 2 });
  if (palette) Object.assign(opts, { palette }, sheet.file === "pixel-wipe.png" ? { color: palette[0] } : {});
  const fx = core.createFx(module, opts);
  const frame = core.createFrame(sheet.w, sheet.h);
  const out: Buffer[] = [];
  for (let i = 0; i < sheet.frames; i++) {
    fx.update(spec.speed / PIXEL_FPS);
    core.clearFrame(frame);
    fx.draw(frame);
    out.push(Buffer.from(core.composite(frame, new Uint8ClampedArray(sheet.w * sheet.h * 4))));
  }
  return out;
}

/** Draw the sheets into a composition's assets folder. */
export async function bakePixelSheets(sheets: PixelSheet[], palette: string[] | undefined, assets: string): Promise<void> {
  if (!sheets.length) return;
  await mkdir(assets, { recursive: true });
  for (const s of sheets) {
    const frames = await drawPixelFrames(s, palette);
    await pngFromRaw(Buffer.concat(frames), s, join(assets, s.file));
  }
}

function pngFromRaw(raw: Buffer, s: PixelSheet, out: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${s.w}x${s.h}`, "-r", String(PIXEL_FPS), "-i", "-",
      "-vf", `tile=${s.cols}x${s.rows}:color=black@0`, "-frames:v", "1", out];
    const p = spawn("ffmpeg", args, { stdio: ["pipe", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    // FFmpeg that stops early closes the pipe: its exit code tells the story, not EPIPE.
    p.stdin.on("error", () => {});
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg (${s.file}): ${err.slice(-400)}`))));
    p.stdin.end(raw);
  });
}

/**
 * Whether a style writes its captions, words or graphics in the bundled pixel font. It has one weight and small
 * capitals: its `@font-face` claims every weight (Chrome would smear a fake bold) and enlarges it to studio's sizes.
 */
export const usesPixelFont = (style: Style): boolean =>
  [style.fonts.caption, style.fonts.behind, style.fonts.graphic, style.captions.keyFont].includes("Jersey 10");

/**
 * The sprite layer: one clip per hit or wipe, stepped frame by frame with `set`, so any seek lands on a whole frame.
 * It sits above both camera stacks and under captions and graphics: a hit frames its panel and never hides the text.
 * `anchor` is the centre of the graphic a hit belongs to.
 */
export function pixelLayer(
  fx: Beats["fx"], style: Style, W: number, H: number, t: (line: string) => void,
  anchor: (f: Beats["fx"][number]) => { x: number; y: number },
): string {
  let html = "";
  fx.forEach((f, i) => {
    if (f.kind !== "pixelHit" && f.kind !== "pixelWipe") return;
    const s = pixelSheet(f.kind, style, W, H);
    const at = r3(f.at), w = s.w * s.scale, h = s.h * s.scale;
    const c = f.kind === "pixelWipe" ? { x: W / 2, y: H / 2 } : anchor(f);
    const aim = f.kind === "pixelWipe" ? { x: w / 2, y: h / 2 } : { x: s.aim[0] * s.scale, y: s.aim[1] * s.scale };
    html += `    <div class="clip px-clip" data-start="${at}" data-duration="${r3(f.duration)}" data-track-index="7">` +
      `<div id="px${i}" class="px" style="left:${Math.round(c.x - aim.x)}px;top:${Math.round(c.y - aim.y)}px;width:${w}px;height:${h}px;` +
      `background-image:url(assets/${s.file});background-size:${s.cols * w}px ${s.rows * h}px"></div></div>\n`;
    const shown = Math.min(s.frames, Math.round(f.duration * PIXEL_FPS));
    for (let k = 0; k < shown; k++) {
      const x = -(k % s.cols) * w, y = -Math.floor(k / s.cols) * h;
      t(`tl.set("#px${i}", { backgroundPosition: "${x}px ${y}px" }, ${k ? r3(f.at + k / PIXEL_FPS) : at});`);
    }
  });
  return html;
}
