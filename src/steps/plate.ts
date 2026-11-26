import { existsSync, statSync } from "node:fs";
import { run } from "../lib/exec.js";
import { ffprobe } from "../lib/ffmpeg.js";
import { readJson, writeJson, type Project } from "../lib/project.js";
import type { MatteWindow } from "./matte.js";

/** Pixels (3×3 erosions of the plate's alpha) the hole is grown by: a margin that hides the matte's soft edge. */
export const PLATE_GROW = 2;

/**
 * Fills the hole `hyperframes remove-background -b` leaves in the plate (the subject's place, inverse alpha). The hole is
 * grown by `grow` px, then filled by blurred colour divided by blurred alpha (colours of the surroundings flow in) at
 * 1/16 resolution; the plate's own pixels go back on top. 16-bit planar RGB: `gbrpf32le` gave wrong colours (ticket 0012).
 */
export function fillPlateFilter(grow: number, width = 1080, height = 1920): string {
  const erode = Array.from({ length: grow }, () => "erosion").join(",");
  const mask = erode ? `${erode},` : "";
  return [
    "[0:v]format=yuva444p,split=3[c][a][p]",
    `[a]alphaextract,${mask}split=3[m1][m2][m3]`,
    "[c]format=gbrp16le[cc]",
    "[m1]format=gbrp16le[mm]",
    "[cc][mm]blend=all_mode=multiply[cm]",
    "[cm]scale=iw/16:ih/16:flags=area,gblur=sigma=8:steps=3[num]",
    "[m2]format=gbrp16le,scale=iw/16:ih/16:flags=area,gblur=sigma=8:steps=3[den]",
    "[num][den]blend=all_expr='min(65535,A*65535/max(B,1))'[fl]",
    `[fl]scale=${width}:${height}:flags=bicubic,format=yuva444p[fa]`,
    "[p]format=yuv444p[pc]",
    "[pc][m3]alphamerge[pa]",
    "[fa][pa]overlay=format=auto,format=yuv420p[out]",
  ].join(";");
}

/** The plate with its hole filled, as opaque H.264 (the same shape as the cut it replaces under the cutout). */
export async function fillPlate(holePlate: string, out: string, grow = PLATE_GROW): Promise<void> {
  // The 1/16 round trip must land back on the source size exactly, which 1080 / 16 does not.
  const p = await ffprobe(holePlate);
  await run("ffmpeg", [
    "-v", "error", "-y", "-c:v", "libvpx-vp9", "-i", holePlate,
    "-filter_complex", fillPlateFilter(grow, p.width, p.height), "-map", "[out]",
    "-c:v", "libx264", "-preset", "medium", "-crf", "12", "-pix_fmt", "yuv420p", out,
  ]);
}

/**
 * One full-length opaque plate.mp4: each window's filled plate at its own time over the cut (which shows through
 * outside the windows and is never displayed there). Same mount-at-0 reasoning as `assembleSubject`.
 */
export async function assemblePlate(project: Project, windows: MatteWindow[]): Promise<string | null> {
  const usable = windows.filter((w) => w.verdict === "ok" && w.plate && existsSync(w.plate)).sort((a, b) => a.start - b.start);
  if (!usable.length) return null;
  const out = project.path("matte", "plate.mp4");
  const sig = project.path("matte", "plate.json");
  const key = usable.map((w) => `${w.start}-${w.end}@${statSync(w.plate!).mtimeMs}`).join(",");
  if (existsSync(out) && existsSync(sig) && readJson<{ key: string }>(sig).key === key) return out;

  const src = project.path("cut", "cut.mp4");
  const inputs: string[] = ["-i", src];
  const chain: string[] = ["[0:v]format=yuv420p[o_]"];
  let last = "[o_]";
  usable.forEach((w, i) => {
    inputs.push("-i", w.plate!);
    chain.push(`[${i + 1}:v]format=yuv420p,setpts=PTS-STARTPTS+${w.start.toFixed(3)}/TB[w${i}]`);
    chain.push(`${last}[w${i}]overlay=eof_action=pass:enable='between(t,${w.start.toFixed(3)},${w.end.toFixed(3)})'[o${i}]`);
    last = `[o${i}]`;
  });
  const p = await ffprobe(src);
  await run("ffmpeg", [
    "-v", "error", "-y", ...inputs, "-filter_complex", chain.join(";"), "-map", last,
    "-c:v", "libx264", "-preset", "medium", "-crf", "12", "-pix_fmt", "yuv420p", "-an", "-t", p.duration.toFixed(3), out,
  ]);
  writeJson(sig, { key });
  return out;
}
