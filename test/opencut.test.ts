import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// project.ts reads the work directory at import time.
const WORK = mkdtempSync(join(tmpdir(), "studio-opencut-"));
process.env.STUDIO_WORK_DIR = WORK;
const { captionsFor, exportOpenCut, kitReadme, planRanges, srtTime, toSrt } = await import("../src/opencut.js");
const { Project, writeJson } = await import("../src/lib/project.js");
const { loadStyle } = await import("../src/lib/style.js");

const style = loadStyle("tech-explainer");
const words = (text: string, at = 0) =>
  text.split(" ").map((w, i) => ({ id: `w${i}`, text: w, start: at + i * 0.4, end: at + i * 0.4 + 0.3 }));
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test("SRT times carry the rounding into seconds, minutes and hours", () => {
  assert.equal(srtTime(0), "00:00:00,000");
  assert.equal(srtTime(59.9996), "00:01:00,000");
  assert.equal(srtTime(3661.5), "01:01:01,500");
  assert.equal(srtTime(-1), "00:00:00,000");
});

test("SRT: no empty or zero-length cue, and no overlap", () => {
  const srt = toSrt([
    { start: 0, end: 1.2, words: words("bonjour à tous") },
    { start: 1, end: 2, words: words("") },
    { start: 1, end: 2, words: words("on y va") },
    { start: 3, end: 3, words: words("rien") },
  ]);
  assert.equal(srt, "1\n00:00:00,000 --> 00:00:01,000\nbonjour à tous\n\n2\n00:00:01,000 --> 00:00:02,000\non y va\n");
});

test("plans of a rush lie end to end on the cut, up to its last frame", () => {
  const r = planRanges([{ start: 2, end: 3 }, { start: 5, end: 5.001 }, { start: 6.01, end: 7.51 }], 30, 2.5);
  assert.equal(r.length, 2, "a segment shorter than a frame is not a plan");
  near(r[0].start, 0);
  near(r[0].end, r[1].start);
  near(r[0].end, 1);
  near(r[1].end, 2.5);
});

test("plans of an assembly keep their place on the joined timeline, transitions included", () => {
  const r = planRanges([{ start: 0, end: 2 }, { start: 1.5, end: 3 }], 30, 3, true);
  near(r[0].end, 1.5);
  near(r[1].start, 1.5);
  near(r[1].end, 3);
});

test("reviewed captions are used, unless the cut moved under them", () => {
  const w = words("un site web");
  const reviewed = [{ id: "cap0", start: 0, end: 1.6, words: w.map((x) => ({ ...x, text: x.text.toUpperCase() })) }];
  assert.equal(captionsFor(w, { captions: reviewed }, style, 2), reviewed);
  const moved = captionsFor(words("un site web", 0.5), { captions: reviewed }, style, 3);
  assert.notEqual(moved, reviewed);
  assert.equal(moved.flatMap((g) => g.words).length, 3);
});

test("the readme only names files the kit holds", () => {
  const bare = kitReadme("p", { plans: ["plans/01.mp4"], captions: "p.srt", renders: [] });
  assert.doesNotMatch(bare, /mix\.wav|rendu fini : /);
  const full = kitReadme("p", { plans: ["plans/01.mp4"], captions: "p.srt", mix: "mix.wav", renders: ["p_9x16.mp4"] });
  assert.match(full, /mix\.wav/);
  assert.match(full, /p_9x16\.mp4/);
});

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
test("the exported plans hold every frame of the cut, once and in order", { skip: !hasFfmpeg && "needs ffmpeg" }, async () => {
  const p = new Project("demo");
  p.meta = { name: "demo", source: "demo.mp4", style: "tech-explainer", createdAt: "" };
  await assert.rejects(exportOpenCut(p, style), /not applied/);
  const cut = p.path("cut", "cut.mp4");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=320x180:r=30:d=3.1", "-f", "lavfi", "-i", "sine=d=3.1",
    "-c:v", "libx264", "-crf", "10", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", cut]);
  writeJson(p.path("cut", "cutplan.json"), { approved: true, keep: [{ start: 1, end: 1.7667 }, { start: 3, end: 4.1 }, { start: 5, end: 6.2333 }] });
  writeJson(p.path("cut", "words.json"), words("on teste le pont"));
  const dir = join(WORK, "demo", "opencut");
  mkdirSync(join(dir, "plans"), { recursive: true });
  for (const f of ["09.mp4", "perso.mp4"]) writeFileSync(join(dir, "plans", f), "x");
  // Emptied manifest: the mix belongs to an older cut.
  writeFileSync(p.path("audio", "mix.wav"), "old");
  writeFileSync(p.path("audio", "manifest.json"), "{}");

  const kit = await exportOpenCut(p, style);
  assert.deepEqual(readdirSync(join(dir, "plans")).sort(), ["01.mp4", "02.mp4", "03.mp4", "perso.mp4"], "stale plan gone, the user's file kept");
  assert.equal(kit.mix, undefined);
  assert.ok(!existsSync(join(dir, "mix.wav")));
  assert.match(readFileSync(join(dir, "demo.srt"), "utf8"), /-->/);

  const frames = (f: string) => Number(execFileSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", f]).toString().trim());
  assert.deepEqual(kit.plans.map((f) => frames(join(dir, f))), [23, 33, 37]);
  // Joined back, every frame matches the cut's: one frame off would drop well under this.
  const psnr = spawnSync("ffmpeg", ["-i", cut, ...kit.plans.flatMap((f) => ["-i", join(dir, f)]), "-filter_complex",
    "[1:v][2:v][3:v]concat=n=3:v=1[j];[0:v][j]psnr", "-f", "null", "-"]).stderr.toString();
  const min = Number(/min:([\d.]+)/.exec(psnr)?.[1]);
  assert.ok(min > 30, `worst frame at ${min} dB`);
});
