// Three music-only 9:16 films of https://xewxew.click, one per track (trend alert 15 s, flow 20 s, us song 35 s).
// The picture is a phone showing a real screen recording of the public site (capture.mjs); the words are the site's
// own copy, set on the bars of the track; the last bars are the end card. Usage:  ID=trend|flow|us node storyboard.mjs
// Writes work/xewxew-click/<ID>/05-compose/9x16/index.html (generated, not versioned) and copies its assets.
// Motion: one monotonic push on the phone (camera with intent, no idle loop), words slam in on the beat with a
// 1.12→1 inverse zoom and leave on a power2.in ramp 0.22 s before the next line (cut-the-curve waterfall).
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const HERE = new URL(".", import.meta.url).pathname;
const ROOT = join(HERE, "../..");
const ID = process.env.ID ?? "trend";
const CAPTURES = process.env.CAPTURES ?? join(homedir(), "xewxew-medias", "captures", "click");
const DIR = join(ROOT, "work/xewxew-click", ID, "05-compose/9x16");
const r3 = (x) => Math.round(x * 1000) / 1000;
const [W, H] = [1080, 1920];

/** What each film says, in bars of its track (4 beats). `|` separates a big line from its small one; `*` marks the accent word. */
const FILMS = {
  trend: {
    capture: "pitch", end: 22, // 11 s: the end card takes the last 4 s
    lines: [
      [0, 4, "Le site de votre *événement"],
      [4, 8, "*prêt en 10 minutes."],
      [8, 16, "Un modèle, vos infos, un lien *WhatsApp."],
      [16, 22, "En trois *étapes."],
    ],
  },
  flow: {
    capture: "modeles", end: 40, // beats of 0.415 s, bars of 1.66 s; the second page starts at ~10 s
    lines: [
      [0, 8, "Des modèles *faits main."],
      [8, 24, "*Élégance|Mariage"],
      [24, 40, "*Douceur|Baptême"],
    ],
  },
  us: {
    capture: "etapes", end: 72, // on the recording: step 1 at 5 s, step 2 at 8 s, step 3 at 9 s, the templates from 11 s, the offers at 20 s
    lines: [
      [0, 6, "De l'idée au lien partagé,"],
      [6, 12, "en *trois étapes."],
      [12, 18, "Choisissez un *modèle."],
      [18, 22, "Ajoutez vos *infos."],
      [22, 26, "Partagez sur *WhatsApp."],
      [26, 48, "Des modèles *faits main.|Mariage · Baptême · Anniversaire · Religieux"],
      [48, 64, "Une formule pour *chaque événement.|Gratuit, sans carte bancaire"],
      [64, 72, "Sans *application. Sans compte invité."],
    ],
  },
};
const film = FILMS[ID];
if (!film) throw new Error(`ID=${ID}: trend, flow or us`);

// ---------------------------------------------------------------- beat grid: least squares over the detected beats
const det = JSON.parse(readFileSync(join(HERE, `${ID}.beats.json`), "utf8")).beats.map((b) => b.time);
const mx = (det.length - 1) / 2, my = det.reduce((s, t) => s + t, 0) / det.length;
const GAP = det.reduce((s, t, j) => s + (j - mx) * (t - my), 0) / det.reduce((s, _, j) => s + (j - mx) ** 2, 0);
const T0 = my - GAP * mx;
const beat = (j) => r3(T0 + GAP * j);
const DUR = r3(Number(process.env.DUR ?? { trend: 15, flow: 20, us: 35.2 }[ID]));
const END = beat(film.end);
if (END >= DUR) throw new Error(`end card at ${END} s, film ends at ${DUR} s`);

// ---------------------------------------------------------------- assets
const A = join(DIR, "assets");
mkdirSync(join(A, "media"), { recursive: true });
copyFileSync(join(ROOT, "node_modules/gsap/dist/gsap.min.js"), join(A, "gsap.min.js"));
const capFile = join(CAPTURES, `${film.capture}.mp4`);
if (!existsSync(capFile)) throw new Error(`no capture ${capFile}: node capture.mjs ${film.capture}`);
copyFileSync(capFile, join(A, "media", `${film.capture}.mp4`));
writeFileSync(join(DIR, "hyperframes.json"), JSON.stringify({ paths: { blocks: "compositions", components: "compositions/components", assets: "assets" }, media: { autoProxy: true } }) + "\n");
const capDur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", capFile]).toString());
// The recording plays over the whole film, push included: its length is fitted to the film's.
const RATE = r3(capDur / DUR);

// ---------------------------------------------------------------- layout
const C = { bg: "#F6F2EA", ink: "#141210", terra: "#C9421C", white: "#FFFFFF" };
const PW = 700, PAD = 14, SW = PW - 2 * PAD, SH = Math.round((SW * 1688) / 780), PHH = SH + 2 * PAD;
const PL = (W - PW) / 2, PT = 560;

const tl = [];
const lit = (o) => JSON.stringify(o);
const set = (s, v, at) => tl.push(`      tl.set(${lit(s)}, ${lit(v)}, ${r3(at)});`);
const to = (s, v, at) => tl.push(`      tl.to(${lit(s)}, ${lit({ ...v, duration: r3(v.duration) })}, ${r3(at)});`);

// ---------------------------------------------------------------- words
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const lineHtml = [];
film.lines.forEach(([a, b, text], k) => {
  const [big, small] = text.split("|");
  const t0 = beat(a), t1 = beat(b);
  const spans = big.split(" ").map((w, i) => `<span id="l${k}w${i}" class="w${w.startsWith("*") ? " acc" : ""}">${esc(w.replace(/^\*/, ""))}</span>`);
  lineHtml.push(`      <div id="l${k}" class="line clip" data-start="${t0}" data-duration="${r3(t1 - t0)}" data-track-index="${2 + k}"><div class="big">${spans.join(" ")}</div>` +
    (small ? `<div class="small" id="l${k}s">${esc(small)}</div>` : "") + `</div>`);
  const ids = spans.map((_, i) => `#l${k}w${i}`);
  // Baseline first, then the move (no repeated fromTo on one target).
  // The first line is already on screen at 0 s (the first frame is the thumbnail): it only settles from 1.06.
  if (k === 0) {
    set(ids, { opacity: 1, y: 0, scale: 1.06 }, 0);
    to(ids, { scale: 1, duration: 0.5, ease: "power3.out" }, 0);
  } else {
    set(ids, { opacity: 0, y: 56, scale: 1.12 }, 0);
    ids.forEach((id, i) => to(id, { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "power3.out" }, t0 + 0.02 + i * (GAP / 2)));
  }
  if (small) {
    set(`#l${k}s`, { opacity: k === 0 ? 1 : 0, y: k === 0 ? 0 : 24 }, 0);
    if (k > 0) to(`#l${k}s`, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, t0 + 0.02 + ids.length * (GAP / 2) + 0.1);
  }
  const out = r3(t1 - 0.22);
  to(`#l${k} .big`, { opacity: 0, y: -44, duration: 0.2, ease: "power2.in" }, out);
  if (small) to(`#l${k}s`, { opacity: 0, duration: 0.2, ease: "power2.in" }, out);
});

// ---------------------------------------------------------------- phone: rises in, one slow push, leaves for the end card
set("#phMove", { y: 760 }, 0);
to("#phMove", { y: 0, duration: 0.95, ease: "power3.out" }, 0);
set("#phPush", { scale: 1 }, 0);
to("#phPush", { scale: 1.07, duration: END, ease: "none" }, 0);
to("#phMove", { y: 1600, duration: 0.55, ease: "power3.in" }, r3(END - 0.2));

// ---------------------------------------------------------------- end card
const endIds = ["#eLogo", "#eUrl", "#eCta", "#eLegal"];
set(endIds, { opacity: 0, y: 48 }, 0);
endIds.forEach((id, i) => to(id, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, END + 0.3 + i * (GAP / 2)));
set("#eShine", { x: -200 }, 0);
to("#eShine", { x: 900, duration: 0.7, ease: "power2.inOut" }, END + 0.3 + 2.5 * GAP);

const css = `
      html, body { margin: 0; width: ${W}px; height: ${H}px; background: ${C.bg}; overflow: hidden; }
      #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: ${C.bg}; font-family: "Inter", sans-serif; color: ${C.ink}; }
      .line { position: absolute; left: 50px; right: 50px; top: 150px; height: 380px; text-align: center; z-index: 5; }
      .big { font-weight: 800; font-size: 108px; line-height: 1.04; letter-spacing: -0.03em; }
      .w { display: inline-block; will-change: transform, opacity; }
      .acc { font-family: "Playfair Display", serif; font-style: italic; font-weight: 500; color: ${C.terra}; letter-spacing: -0.01em; }
      .small { margin-top: 28px; font-size: 44px; font-weight: 500; line-height: 1.25; color: #5b554e; }
      #phMove { position: absolute; left: ${PL}px; top: ${PT}px; width: ${PW}px; height: ${PHH}px; z-index: 3; }
      #phPush { width: 100%; height: 100%; transform-origin: 50% 0%; }
      #ph { position: relative; width: 100%; height: 100%; border-radius: 100px; background: #0d0c0b; box-shadow: 0 50px 110px rgba(20,18,16,0.35), inset 0 0 0 3px #3a3631; }
      #scr { position: absolute; left: ${PAD}px; top: ${PAD}px; width: ${SW}px; height: ${SH}px; border-radius: 86px; overflow: hidden; background: ${C.white}; }
      #scr video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .island { position: absolute; left: 50%; top: ${PAD + 22}px; width: 150px; height: 40px; margin-left: -75px; border-radius: 20px; background: #0d0c0b; z-index: 2; }
      #end { position: absolute; inset: 0; z-index: 8; }
      #eLogo { position: absolute; left: 0; right: 0; top: 420px; text-align: center; font-family: "Playfair Display", serif; font-style: italic; font-size: 190px; letter-spacing: -0.02em; }
      #eUrl { position: absolute; left: 0; right: 0; top: 760px; text-align: center; font-weight: 800; font-size: 84px; letter-spacing: -0.02em; }
      #eCta { position: absolute; left: 50%; top: 960px; width: 860px; margin-left: -430px; height: 140px; display: grid; place-items: center; border-radius: 999px; background: ${C.ink};
        color: ${C.white}; font-weight: 700; font-size: 50px; white-space: nowrap; overflow: hidden; }
      #eShine { position: absolute; top: -20%; bottom: -20%; left: 0; width: 140px; background: linear-gradient(100deg, rgba(255,255,255,0), rgba(255,255,255,0.45), rgba(255,255,255,0)); }
      #eLegal { position: absolute; left: 0; right: 0; top: 1150px; text-align: center; font-size: 38px; color: #5b554e; }`;

const page = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <script src="assets/gsap.min.js"></script>
    <style>${css}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}">
${lineHtml.join("\n")}
      <div id="phMove"><div id="phPush"><div id="ph"><div id="scr">
        <video id="cap" src="assets/media/${film.capture}.mp4" data-start="0" data-duration="${DUR}" data-media-start="0" data-playback-rate="${RATE}" data-track-index="1" muted playsinline></video>
      </div></div></div></div>
      <div id="end" class="clip" data-start="${END}" data-duration="${r3(DUR - END)}" data-track-index="30">
        <div id="eLogo">XewXew</div>
        <div id="eUrl">xewxew.click</div>
        <div id="eCta">Créer mon site — c'est gratuit<i id="eShine"></i></div>
        <div id="eLegal">Gratuit, sans carte bancaire</div>
      </div>
      <audio id="mu1" src="assets/music/${ID}.mp3" data-timeline-role="music" data-start="0" data-duration="${DUR}" data-track-index="20" data-volume="1" data-fade-out="0.4"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
${tl.join("\n")}
      tl.to({}, { duration: ${DUR} }, 0);
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
writeFileSync(join(DIR, "index.html"), page);
console.log(`${ID}: ${(60 / GAP).toFixed(1)} BPM, beat ${GAP.toFixed(4)} s from ${T0.toFixed(3)} s, end card at ${END} s of ${DUR} s, capture rate ${RATE}, ${tl.length} timeline lines`);
