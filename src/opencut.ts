/**
 * Bridge to OpenCut, a separate MIT browser editor, for the hand-made finish studio does not do. OpenCut has no project
 * file to write (its projects live in the browser's IndexedDB), so the bridge is what its import accepts: media files
 * and an SRT. One way on purpose: its export comes back as an ordinary rush.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { run } from "./lib/exec.js";
import { ffprobe } from "./lib/ffmpeg.js";
import { readJson, type Project, type StepName } from "./lib/project.js";
import type { Style } from "./lib/style.js";
import type { Word } from "./lib/words.js";
import { groupCaptions, type Beats } from "./steps/beats.js";
import type { CutPlan, Segment } from "./steps/cutplan.js";

type Captions = Beats["captions"];

/** `HH:MM:SS,mmm`, rounded once on the whole time so 59.9996 s carries into the minute. */
export function srtTime(t: number): string {
  const ms = Math.max(0, Math.round(t * 1000));
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
}

/** OpenCut silently skips a cue with no text or no duration, so none is written; overlaps are cut at the next cue. */
export function toSrt(groups: Pick<Captions[number], "start" | "end" | "words">[]): string {
  return groups
    .map((g, i) => ({
      start: g.start,
      end: Math.min(g.end, groups[i + 1]?.start ?? Infinity),
      text: g.words.map((w) => w.text.trim()).filter(Boolean).join(" "),
    }))
    .filter((c) => c.text && Math.round(c.end * 1000) > Math.round(c.start * 1000))
    .map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`)
    .join("\n");
}

/**
 * Where each kept segment sits in cut.mp4, on its frame grid: end to end for a rush, and already on the joined
 * timeline for an assembly (whose plan is synthetic). Ranges always touch, so plans laid in order rebuild the cut.
 */
export function planRanges(keep: Segment[], fps: number, duration: number, assembly = false): Segment[] {
  const frame = (t: number) => Math.round(t * fps);
  const total = frame(duration);
  const starts: number[] = [];
  let at = 0;
  for (const s of keep) {
    const len = frame(s.end) - frame(s.start);
    if (len <= 0) continue;
    starts.push(assembly ? frame(s.start) : at);
    at += len;
  }
  if (starts.length) starts[0] = 0;
  return starts
    .map((s, i) => ({ start: s / fps, end: Math.min(starts[i + 1] ?? total, total) / fps }))
    .filter((r) => r.end > r.start);
}

/** The reviewed caption groups if they still describe this cut, else the default grouping of the cut's words. */
export function captionsFor(words: Word[], beats: Pick<Beats, "captions"> | null, style: Style, duration: number): Captions {
  const at = new Map(words.map((w) => [w.id, w.start]));
  const current = !!beats?.captions.length && beats.captions.every((g) => g.words.every((w) => at.get(w.id) === w.start));
  return current ? beats!.captions : groupCaptions(words, style, duration);
}

export interface OpenCutKit {
  dir: string;
  plans: string[];
  cut: string;
  captions: string;
  mix?: string;
  renders: string[];
}

export function kitReadme(name: string, kit: Pick<OpenCutKit, "plans" | "captions" | "mix" | "renders">): string {
  const n = kit.plans.length;
  return `# ${name} dans OpenCut

1. Ouvre OpenCut, crée un projet, et règle son format et ses images par seconde sur ceux de la vidéo.
2. Importe les médias :
   - \`plans/\` : ${n} plan${n > 1 ? "s" : ""} numéroté${n > 1 ? "s" : ""}. Posés bout à bout dans l'ordre, ils redonnent la coupe de studio ;
   - ou \`cut.mp4\` : la même coupe en un seul fichier, sans sous-titres ni effets.
${kit.mix ? "3. Son : `mix.wav` est le mix fini (voix, musique, bruitages), calé sur la coupe entière. Remets la tête de\n   lecture à 0 avant de l'ajouter (OpenCut pose les éléments là où elle est), et coupe le son des plans. Si tu déplaces ou raccourcis un plan, garde plutôt le son des plans : le mix ne suivrait plus.\n" : "3. Son : les plans portent la voix brute, avant le mix de studio.\n"}4. Sous-titres : importe \`${kit.captions}\` dans l'onglet Captions (bouton Import). Fais-le avant de déplacer des plans,
   ses temps sont ceux de la coupe entière.
${kit.renders.length ? `5. Pour une simple retouche, pars du rendu fini : ${kit.renders.map((r) => `\`${r}\``).join(", ")}. Ses sous-titres et ses\n   graphiques sont incrustés : n'y ajoute pas le fichier SRT.\n` : ""}
## Revenir dans studio

Exporte depuis OpenCut, puis \`studio run <export.mp4> --style <nom>\`. L'export est traité comme un nouveau rush :
studio le transcrit et propose une coupe, à valider comme d'habitude. Pars pour cela des plans, pas du rendu fini,
sinon les sous-titres seraient incrustés deux fois.
`;
}

/** A step's file, unless the step was invalidated since (its manifest is then emptied but its files stay). */
function freshOutputs(project: Project, step: StepName): string[] {
  const mf = project.path(step, "manifest.json");
  return existsSync(mf) ? (readJson<{ outputs?: string[] }>(mf).outputs ?? []).filter((f) => existsSync(f)) : [];
}

export async function exportOpenCut(project: Project, style: Style): Promise<OpenCutKit> {
  const planFile = project.path("cut", "cutplan.json");
  const src = project.path("cut", "cut.mp4");
  const plan = existsSync(planFile) ? readJson<CutPlan>(planFile) : null;
  if (!plan?.approved || !existsSync(src)) {
    throw new Error(`The cut of "${project.name}" is not applied yet: review the cut plan and apply it first`);
  }
  const probe = await ffprobe(src);
  const fps = Math.round(probe.fps) || 30;
  const ranges = planRanges(plan.keep, fps, probe.duration, project.meta.assembly);

  const dir = join(project.dir, "opencut");
  const plansDir = join(dir, "plans");
  mkdirSync(plansDir, { recursive: true });
  // A shorter cut must not leave the previous export's last plans behind; anything else in the folder is the user's.
  for (const f of readdirSync(plansDir)) if (/^\d+\.mp4$/.test(f)) rmSync(join(plansDir, f));
  for (const f of readdirSync(dir)) {
    if (f === "mix.wav" || (f.startsWith(`${project.name}_`) && f.endsWith(".mp4"))) rmSync(join(dir, f));
  }

  const width = Math.max(2, String(ranges.length).length);
  const plans: string[] = [];
  for (const [i, r] of ranges.entries()) {
    const file = `plans/${String(i + 1).padStart(width, "0")}.mp4`;
    // Re-encoded rather than stream-copied: a copy can only start on a keyframe, so plans would overlap.
    await run("ffmpeg", [
      "-v", "error", "-y", "-ss", String(r.start), "-i", src, "-t", String(r.end - r.start),
      "-frames:v", String(Math.round((r.end - r.start) * fps)),
      "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-g", String(fps), "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-movflags", "+faststart", join(dir, file),
    ]);
    plans.push(file);
  }
  copyFileSync(src, join(dir, "cut.mp4"));

  const beatsFile = project.path("compose", "beats.json");
  const captions = `${project.name}.srt`;
  const words = readJson<Word[]>(project.path("cut", "words.json"));
  const beats = existsSync(beatsFile) ? readJson<Beats>(beatsFile) : null;
  writeFileSync(join(dir, captions), toSrt(captionsFor(words, beats, style, probe.duration)));

  const mixSrc = freshOutputs(project, "audio").find((f) => basename(f) === "mix.wav");
  const mix = mixSrc ? "mix.wav" : undefined;
  if (mixSrc) copyFileSync(mixSrc, join(dir, "mix.wav"));
  const renders = freshOutputs(project, "render").filter((f) => f.endsWith(".mp4")).map((f) => {
    copyFileSync(f, join(dir, basename(f)));
    return basename(f);
  });

  const kit: OpenCutKit = { dir, plans, cut: "cut.mp4", captions, mix, renders };
  writeFileSync(join(dir, "LISEZMOI.md"), kitReadme(project.name, kit));
  return kit;
}
