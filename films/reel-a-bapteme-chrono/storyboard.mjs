// Reel A « Un site de baptême, chrono » (9:16, ~30 s, campagne du 16/11/2026), on "WA WA WA FUNK (Remix SLOWED)".
// A real rush (rush-a-bapteme-chrono.mp4: one person creates and publishes a baptism site on a phone in 35.9 s) shown
// in a phone, sped up between the app's own navigations; the chrono above it always shows the REAL time elapsed in
// the rush at the frame on screen (never less), and stops on « Votre site est en ligne » (36,0 s).
// Motion: motion-doctrine + cut-the-curve. One current (LEFT): every screen change inside the phone is cut-the-curve
// left over 12 % of the screen, every caption change a waterfall cut left. Reserved vector spent once: Z backward
// (pull back) for the end card, carried by the chrono. Sustained motion: the product working (sequenced UI life),
// punch-ins on the fields being typed (camera with intent), touches drawn from the rush's JSON points.
// `node storyboard.mjs` builds work/reel-a-bapteme-chrono/05-compose/9x16/{index.html, assets/media/edit.mp4} and the
// seam ledger next to this file. Run ./setup.sh once first.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const HERE = new URL(".", import.meta.url).pathname;
const ROOT = join(HERE, "../..");
const WORK = process.env.WORK ?? join(ROOT, "work/reel-a-bapteme-chrono");
const DIR = join(WORK, "05-compose", "9x16");
const SFX_LIB = join(ROOT, "assets/sfx");
const [W, H] = [1080, 1920];
const FPS = 30;
const r3 = (x) => Math.round(x * 1000) / 1000;

// ---------------------------------------------------------------- beat grid (same fit as video-intro-funk-v2)
const det = JSON.parse(readFileSync(join(ROOT, "films/video-intro-funk-v2/wawawa.beats.json"), "utf8")).beats.map((b) => b.time);
const pts = det.map((t, j) => [j, t]).filter(([j]) => (j >= 24 && j <= 56) || (j >= 104 && j <= 124));
const mx = pts.reduce((s, [j]) => s + j, 0) / pts.length, my = pts.reduce((s, [, t]) => s + t, 0) / pts.length;
const P = pts.reduce((s, [j, t]) => s + (j - mx) * (t - my), 0) / pts.reduce((s, [j]) => s + (j - mx) ** 2, 0);
const trackBeat = (j) => my + P * (j - mx);
const LEAD = 0.06;
// The film starts on the track's big hit (beat 10, 9.03 s): groove without bass until beat 26 (the bass enters on the
// « Baptême » touch), one-beat dip on 32, the drop on 34 (the « Créer mon site » touch opens the editor), full band
// until 57, the breakdown on 58 (the end card). Measured RMS per beat, low band < 150 Hz (REVIEW.md).
const MEDIA0 = r3(trackBeat(10) - LEAD);
const V = (j) => r3(LEAD + P * (j - 10));
const END = 30.6;
const FADE = 1.5;

// ---------------------------------------------------------------- brand, layout
const C = { cream: "#F0EEE9", ink: "#1F1B18", em: "#0F5C4A", gold: "#C9A34E", white: "#FFFFFF" };
const PW = 680, PAD = 14, SW = PW - 2 * PAD, SH = Math.round((SW * 2532) / 1170), PHH = SH + 2 * PAD;
const PL = (W - PW) / 2, PT = 430;

// ---------------------------------------------------------------- timeline helpers
const tl = [];
const lit = (o) => JSON.stringify(o);
const set = (s, v, at) => tl.push(`      tl.set(${lit(s)}, ${lit(v)}, ${r3(at)});`);
const to = (s, v, at) => tl.push(`      tl.to(${lit(s)}, ${lit({ ...v, duration: r3(v.duration) })}, ${r3(at)});`);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const NB = " ";

// ---------------------------------------------------------------- the rush: its touches and the edit
const RUSH = JSON.parse(readFileSync(join(WORK, "rush.json"), "utf8"));
const R0 = 0.3; // « accueil affiché (début du chrono) »
const R_LIVE = 36.25; // « site en ligne (fin du chrono) »

// Key film times, all on the beat grid.
const K = {
  hook: V(12), cutLogin: V(16), send: V(20), cutWiz: V(24), bap: V(26), drop: V(34), cutEd: V(34.5),
  cutPub: V(48), stop: V(49), cutLive: V(50), share: V(52), cutFin: V(58),
};
K.tapHome = r3(K.cutLogin - 0.3); // a touch ignites the screen change: the exit starts on its frame
K.tapLogin = r3(K.cutWiz - 0.3);
K.tapPub = r3(K.cutPub - 0.3);

// Segments of the edit: film a → b shows rush r0 → r1 (r0 = r1: a held frame). Rush times are the video's own
// (checked frame by frame: blank frames 2.63–2.73, 12.23–12.33, 21.57–21.63, 33.60; red welcome 10.17–12.20;
// checklist with the internal code « douceur » 33.63–35.93: none of them is used).
const SEG = [];
const seg = (a, b, r0, r1) => SEG.push({ a: r3(a), b: r3(b), r0, r1, rate: r1 === r0 ? 0 : (r1 - r0) / (b - a) });
/** Plays r0 → rTouch so that rTouch lands on film tTouch, carries on at that speed to rEnd, then holds rEnd until b. */
function play(a, r0, tTouch, rTouch, rEnd, b) {
  const rate = (rTouch - r0) / (tTouch - a);
  const tEnd = rEnd === undefined ? tTouch : tTouch + (rEnd - rTouch) / rate;
  seg(a, tEnd, r0, rEnd ?? rTouch);
  if (b !== undefined && b > tEnd + 1e-6) seg(tEnd, b, rEnd ?? rTouch, rEnd ?? rTouch);
}
seg(0, K.hook, R0, R0); // the thumbnail: home page, chrono at zero
play(K.hook, R0, K.tapHome, 2.48, 77 / 30, K.cutLogin); // home → touch « Créer mon site, c'est gratuit »
play(K.cutLogin, 83 / 30, K.send, 6.39); // sign-in: e-mail typed, touch « Recevoir mon lien »
play(K.send, 6.39, K.tapLogin, 10.07, 304 / 30, K.cutWiz); // code typed, touch « Me connecter » (cut before the red welcome)
play(K.cutWiz, 12.4, K.bap, 13.79); // step 1, touch « Baptême » on the bass entry
play(K.bap, 13.79, K.drop, 21.43, 646 / 30, K.cutEd); // steps 2 and 3, touch « Créer mon site » on the drop
play(K.cutEd, 653 / 30, K.tapPub, 33.47, 1005 / 30, K.cutPub); // editor, touch « Publier »
play(K.cutPub, 1079 / 30, K.stop, R_LIVE); // publish page (address and plan, below the checklist), half speed
SEG.pop(); // …but the frames after 36.233 s are the page scrolling away: hold « Publication… » (frame 1087) instead
seg(K.cutPub, r3(K.cutPub + (1087 / 30 - 1079 / 30) / ((R_LIVE - 1079 / 30) / (K.stop - K.cutPub))), 1079 / 30, 1087 / 30);
seg(SEG.at(-1).b, K.cutLive, 1087 / 30, 1087 / 30);
seg(K.cutLive, K.cutFin, 1118 / 30, 41.0); // « Votre site est en ligne », until the end card

/** Rush time on screen at film time t (undefined outside the edit). */
function rushAt(t) {
  const s = SEG.find((x) => t >= x.a - 1e-9 && t < x.b - 1e-9) ?? (t >= SEG.at(-1).b - 1e-9 ? SEG.at(-1) : undefined);
  if (!s) return undefined;
  return s.rate ? s.r0 + (Math.min(t, s.b) - s.a) * s.rate : s.r0;
}
/** Film time at which rush time r plays (first moving segment holding it). */
function filmAt(r) {
  const s = SEG.find((x) => x.rate && r >= x.r0 - 1e-6 && r <= x.r1 + 1e-6);
  return s ? r3(s.a + (r - s.r0) / s.rate) : undefined;
}

// Build edit.mp4 from the scaled rush: exact frame counts per segment, held frames cloned.
const EDIT_DUR = K.cutFin;
function buildEdit() {
  const src = join(WORK, "rush-1000.mp4");
  const out = join(DIR, "assets/media/edit.mp4");
  const key = JSON.stringify(SEG);
  const stamp = join(WORK, "edit.segments.json");
  if (existsSync(out) && existsSync(stamp) && readFileSync(stamp, "utf8") === key) return;
  const parts = SEG.map((s, k) => {
    const n = Math.round(s.b * FPS) - Math.round(s.a * FPS);
    const pick = s.rate
      ? `trim=start=${s.r0.toFixed(4)}:end=${(s.r1 + 0.1).toFixed(4)},setpts=(PTS-STARTPTS)/${s.rate.toFixed(6)}`
      : `trim=start=${(s.r0 - 0.001).toFixed(4)}:duration=0.03,setpts=PTS-STARTPTS`;
    return `[0:v]${pick},fps=${FPS}:round=down,tpad=stop_mode=clone:stop_duration=2,trim=end_frame=${n},setpts=PTS-STARTPTS[s${k}]`;
  });
  const graph = parts.join(";") + ";" + SEG.map((_, k) => `[s${k}]`).join("") + `concat=n=${SEG.length}:v=1:a=0,format=yuv420p[v]`;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", src, "-filter_complex", graph, "-map", "[v]", "-r", String(FPS),
    "-c:v", "libx264", "-crf", "14", "-preset", "slow", "-g", "15", "-pix_fmt", "yuv420p", out]);
  writeFileSync(stamp, key);
}

// ---------------------------------------------------------------- sound
const catalog = JSON.parse(readFileSync(join(SFX_LIB, "catalog.json"), "utf8"));
let track = 30;
const audio = [];
const cues = [];
function sfx(file, at, volume = 0.5) {
  const info = catalog[file];
  const start = at - (file.startsWith("whoosh/") ? info.peak : info.onset);
  cues.push({ at: r3(at), file });
  mkdirSync(join(DIR, "assets/sfx", dirname(file)), { recursive: true });
  copyFileSync(join(SFX_LIB, file), join(DIR, "assets/sfx", file));
  audio.push(`      <audio id="sfx${track}" src="assets/sfx/${file}" data-start="${r3(Math.max(0, start))}" data-duration="${info.duration}" ` +
    `data-media-start="${r3(Math.max(0, -start))}" data-track-index="${track++}" data-volume="${volume}"></audio>`);
}
const WHOOSH = ["whoosh/swish-3.wav", "whoosh/swish-7.wav", "whoosh/swish-9.wav"];
let wn = 0;
const whoosh = (at, v = 0.42) => sfx(WHOOSH[wn++ % WHOOSH.length], at, v);
const TICKS = ["click/tick_001.wav", "click/tick_002.wav"];
/** Key taps while the rush types (film window a → b), seeded intervals. */
let seedT = 7;
const rndT = () => (seedT = (seedT * 1103515245 + 12345) % 2147483648) / 2147483648;
function typing(a, b, vol = 0.16) {
  for (let t = a, k = 0; t < b; k++) { sfx(TICKS[k % 2], t, vol); t += 0.11 + rndT() * 0.07; }
}

// ---------------------------------------------------------------- captions (waterfall cuts LEFT)
// Each line is a set of word spans; a line leaves word by word on power4.in, the next one ignites mid-path.
const LINES = [];
function line(id, text, a, b) {
  const ws = text.split(" ");
  const html = ws.map((w, i) => `<span id="${id}w${i}" class="w${w.startsWith("*") ? " acc" : ""}">${esc(w.replace(/^\*/, "").replaceAll("_", NB))}</span>`).join(" ");
  LINES.push({ id, html, a, b, n: ws.length });
}
const wids = (id) => Array.from({ length: LINES.find((l) => l.id === id).n }, (_, i) => `#${id}w${i}`);
function wordsOut(sels, cut) {
  let s = cut - 0.2 - 0.022 * (sels.length - 1);
  for (const el of sels) {
    to(el, { x: -230, duration: 0.2, ease: "power4.in" }, s);
    to(el, { opacity: 0, duration: 0.18, ease: "power1.in" }, s);
    s += 0.022;
  }
}
function wordsIn(sels, cut) {
  let off = 0, gap = 0.05;
  for (const el of sels) {
    set(el, { x: 230, opacity: 0 }, 0);
    set(el, { opacity: 0.35 }, cut + off);
    to(el, { x: 0, opacity: 1, duration: 0.3, ease: "power4.out" }, cut + off);
    off += gap;
    gap *= 0.84;
  }
}

// Where the rush navigates (film): step 2 and step 3 appear.
const STEP2 = filmAt(13.904), STEP3 = filmAt(16.72);
line("c0", "Baptême samedi.", 0, K.hook);
line("c1", `Le site_? `, K.hook, V(14));
line("c2", "*Maintenant.", V(14), K.cutLogin);
line("c3", "Pas de mot de passe", K.cutLogin, K.cutWiz);
line("c4", "Étape 1_: le type", K.cutWiz, STEP2);
line("c5", "Étape 2_: le modèle", STEP2, STEP3);
line("c6", "Étape 3_: les infos", STEP3, K.cutPub);
line("c7", "En ligne.", K.cutLive, K.cutFin);
line("c8", "*Partagé.", K.share, K.cutFin);

// ---------------------------------------------------------------- build
mkdirSync(join(DIR, "assets/media"), { recursive: true });
buildEdit();

// Frame 0 already shows the hook line, the phone and the chrono at zero (the thumbnail).
for (const l of LINES) {
  const ids = wids(l.id);
  if (l.a > 0 && l.id !== "c8") wordsIn(ids, l.a);
  if (l.id === "c8") {
    // « Partagé. » joins « En ligne. » on the same line, arriving from the right on its beat.
    wordsIn(ids, l.a);
  }
  if (l.b < K.cutFin) wordsOut(ids, l.b);
}
// « Maintenant. » is a hit: it lands big and recoils.
set("#c2w0", { scale: 1.25, transformOrigin: "50% 60%" }, 0);
to("#c2w0", { scale: 1, duration: 0.35, ease: "power3.out" }, V(14));
sfx("hit/impactSoft_heavy_000.wav", V(14), 0.45);

// ---------------------------------------------------------------- the chrono (honest: rush time on screen − 0.30 s)
const fmt = (s) => {
  const d = Math.ceil(s * 10 - 1e-9);
  const sec = Math.floor(d / 10);
  return `00:${String(sec).padStart(2, "0")},${d % 10}`;
};
const FINAL = fmt(R_LIVE - R0); // 35.95 s → 00:36,0
let last = fmt(0);
for (let f = 1; f <= Math.round(K.cutFin * FPS); f++) {
  const t = f / FPS;
  let txt;
  if (t >= K.stop) txt = FINAL;
  else {
    const r = rushAt(t);
    // A frame of the edit may come from up to one source frame later than its ideal time: count from there (+1/30 s)
    // so the chrono never shows less than the real time of the frame on screen.
    txt = r === undefined || r <= R0 ? fmt(0) : fmt(r - R0 + 1 / FPS);
  }
  if (txt !== last) { set("#chT", { textContent: txt }, t); last = txt; }
}
if (last !== FINAL) set("#chT", { textContent: FINAL }, K.stop);
// It starts with a click; it stops on the beat the site goes live: the pill turns gold, punches and rings.
sfx("click/click_005.wav", K.hook, 0.6);
set("#chIcon", { rotation: 0, transformOrigin: "50% 58%" }, 0);
to("#chIcon .hand", { rotation: 360 * 9, duration: K.stop - K.hook, ease: "none", svgOrigin: "26 30" }, K.hook);
set("#chPill", { backgroundColor: C.gold }, K.stop);
set("#chIn", { scale: 1.16 }, K.stop);
to("#chIn", { scale: 1, duration: 0.35, ease: "power3.out" }, K.stop);
set("#chRing", { opacity: 1, scale: 1 }, K.stop);
to("#chRing", { scale: 1.6, opacity: 0, duration: 0.6, ease: "expo.out" }, K.stop);
sfx("click/click_005.wav", K.stop, 0.8);
sfx("pop/pluck_001.wav", K.stop, 0.45);

// ---------------------------------------------------------------- phone: swaps, punch-ins, touches
/** Screen change inside the phone: cut-the-curve LEFT over 12 % of the screen, the next screen mid-flight. */
const SWAPS = [K.cutLogin, K.cutWiz, K.cutEd, K.cutPub, K.cutLive];
const D = Math.round(SW * 0.12);
for (const cut of SWAPS) {
  to("#swp", { x: -D, duration: 0.3, ease: "power4.in" }, cut - 0.3);
  to("#swp", { opacity: 0, duration: 0.24, ease: "power2.in" }, cut - 0.26);
  set("#swp", { x: D, opacity: 0.35 }, cut);
  to("#swp", { x: 0, opacity: 1, duration: 0.3, ease: "power4.out" }, cut);
  whoosh(cut);
}
// Punch-ins on what is being typed: scale about the screen's top edge, the field kept in place (y = −fy·SH·(s−1)).
const cam = (s, fy, at, dur = 0.4, ease = "power2.inOut") => to("#zm", { scale: s, y: r3(-fy * SH * (s - 1)), duration: dur, ease }, at);
set("#zm", { transformOrigin: "50% 0%" }, 0);
const reset = (at) => set("#zm", { scale: 1, y: 0 }, at);
cam(1.32, 0.5, filmAt(3.15)); // the e-mail field and the code field
reset(K.cutWiz);
cam(1.34, 0.33, filmAt(16.85)); // title, date, time
cam(1, 0, filmAt(20.6));
cam(1.4, 0.47, filmAt(22.1)); // first name « Coumba »
cam(1.4, 0.62, filmAt(23.75), 0.45); // the « Lieux » section opens
cam(1.4, 0.77, filmAt(25.1), 0.45); // « Maison familiale », then « Grand Yoff, Dakar »
cam(1, 0, filmAt(31.0), 0.5);
reset(K.cutPub);
cam(1.3, 0.4, K.cutLive + 0.35, 0.5); // the real address of the site
reset(K.cutFin);

// Typing sounds where the rush types (seen on the rush: e-mail 3.2–6.3 s, code 7.5–9.6, title 16.9–18.9,
// first name 22.4–23.2, place 25.3–27.2, address 28.0–30.5).
for (const [a, b] of [[3.2, 6.3], [7.5, 9.6], [16.9, 18.9], [22.4, 23.2], [25.3, 27.2], [28.0, 30.5]]) typing(filmAt(a), filmAt(b));

// Touches: from the rush's JSON points (390 × 844 CSS px), kept only when their instant is on screen.
const TOUCHES = RUSH.reperes.filter((p) => p.x !== undefined).map((p) => ({ ...p, ft: filmAt(p.t) })).filter((p) => p.ft !== undefined);
const tapsHtml = TOUCHES.map((p, k) => `<i id="tp${k}" class="tap" style="left:${r3((p.x / 390) * 100)}%;top:${r3((p.y / 844) * 100)}%"><b class="dot"></b><b class="rip"></b></i>`).join("");
TOUCHES.forEach((p, k) => {
  const id = `#tp${k}`;
  set(`${id} .dot`, { opacity: 0, scale: 1.5 }, 0);
  set(`${id} .rip`, { opacity: 0, scale: 0.5 }, 0);
  to(`${id} .dot`, { opacity: 1, scale: 1, duration: 0.16, ease: "power2.out" }, p.ft - 0.16);
  to(`${id} .dot`, { scale: 0.82, duration: 0.08, ease: "power2.in" }, p.ft);
  set(`${id} .rip`, { opacity: 1 }, p.ft);
  to(`${id} .rip`, { scale: 2.6, opacity: 0, duration: 0.45, ease: "expo.out" }, p.ft);
  to(`${id} .dot`, { opacity: 0, duration: 0.22, ease: "power1.in" }, p.ft + 0.12);
  sfx("click/click_001.wav", p.ft, 0.45);
});
// The drop lands on the « Créer mon site » touch.
sfx("hit/impactSoft_heavy_001.wav", K.drop, 0.4);
// The site goes live: the panel arrives with a hit.
sfx("hit/impactPunch_heavy_000.wav", K.cutLive, 0.55);

// ---------------------------------------------------------------- the shared link (06b) in a message bubble
const BUB = { x: 110, y: 1190, w: 860 };
const BIMG = Math.round((BUB.w - 24) * 630 / 1200);
set("#bub", { x: 260, opacity: 0, rotation: 2, transformOrigin: "100% 100%" }, 0);
set("#bub", { opacity: 1 }, K.share);
to("#bub", { x: 0, rotation: 0, duration: 0.45, ease: "back.out(1.4)" }, K.share);
sfx("pop/maximize_003.wav", K.share, 0.5);

// ---------------------------------------------------------------- the end card (pull back: Z backward = arrival)
// The phone, the bubble and the caption recede (scale shrinks, power3.in); the card arrives oversized and retracts
// (scale shrinks too, expo.out): same Z sign. The chrono is the carrier: it travels into the card and grows there.
const CF = K.cutFin;
to("#phZoom", { scale: 0.8, duration: 0.22, ease: "power3.in" }, CF - 0.22);
to("#phZoom", { opacity: 0.15, duration: 0.22, ease: "none" }, CF - 0.22);
set("#phZoom", { autoAlpha: 0 }, CF);
set("#ground", { autoAlpha: 0 }, CF);
show("#fin", CF);
set("#finZoom", { scale: 1.25, opacity: 0.15 }, 0);
to("#finZoom", { scale: 1, opacity: 1, duration: 0.5, ease: "expo.out" }, CF);
sfx("hit/impactSoft_heavy_002.wav", CF, 0.6);
// Chrono pill: from the top bar into the card (morph across the seam, intent: morph).
to("#chWrap", { y: 500, scale: 1.5, duration: 0.6, ease: "power3.inOut" }, CF - 0.3);
set("#chPill", { backgroundColor: C.em, color: C.cream }, CF);
// Staged: the brand, the line, the address, then the offer.
set("#fLogo", { opacity: 0, y: 40 }, 0);
set("#fLogo", { opacity: 1 }, CF + 0.35);
to("#fLogo", { y: 0, duration: 0.5, ease: "expo.out" }, CF + 0.35);
sfx("pop/drop_004.wav", CF + 0.35, 0.45);
for (const [sel, at] of [["#fTag", CF + 0.8], ["#fUrl", CF + 1.15], ["#fLegal", CF + 1.5]]) {
  set(sel, { opacity: 0, filter: "blur(8px)", y: 24 }, 0);
  set(sel, { opacity: 1 }, at);
  to(sel, { filter: "blur(0px)", y: 0, duration: 0.3, ease: "power2.out" }, at);
}
to("#finIn", { scale: 1.03, duration: END - CF - 0.5, ease: "none" }, CF + 0.5);
// A short fade to black with the music's fade (the last 0.6 s).
set("#fade", { opacity: 0 }, 0);
to("#fade", { opacity: 1, duration: 0.6, ease: "power1.in" }, END - 0.6);

function show(sel, a, b) {
  set(sel, { autoAlpha: 1 }, a);
  if (b !== undefined) set(sel, { autoAlpha: 0 }, b);
}

// ---------------------------------------------------------------- page
const MARK = `<svg id="chIcon" viewBox="0 0 52 56" width="62" height="66"><circle cx="26" cy="30" r="20" fill="none" stroke="currentColor" stroke-width="4.5"/>
          <rect x="21" y="2" width="10" height="6" rx="2" fill="currentColor"/><rect x="24" y="7" width="4" height="4" fill="currentColor"/>
          <line class="hand" x1="26" y1="30" x2="26" y2="16" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/><circle cx="26" cy="30" r="3.5" fill="${C.gold}"/></svg>`;
const capHtml = LINES.filter((l) => l.id !== "c8").map((l) => {
  const extra = l.id === "c7" ? " " + LINES.find((x) => x.id === "c8").html : "";
  return `        <p id="${l.id}" class="cap">${l.html}${extra}</p>`;
}).join("\n");

const css = `
      @font-face { font-family: "Fraunces"; src: url("assets/fonts/Fraunces.ttf"); font-weight: 100 900; font-style: normal; }
      @font-face { font-family: "Fraunces"; src: url("assets/fonts/Fraunces-Italic.ttf"); font-weight: 100 900; font-style: italic; }
      @font-face { font-family: "Geist"; src: url("assets/fonts/Geist.ttf"); font-weight: 100 900; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: ${C.em}; }
      #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: ${C.em}; font-family: "Geist", sans-serif; color: ${C.cream}; }
      .fill { position: absolute; inset: 0; }
      #ground { background: radial-gradient(circle at 50% 46%, #17795f 0%, ${C.em} 58%, #0a4537 100%); }
      #ground .g2 { position: absolute; left: -200px; right: -200px; bottom: -300px; height: 900px; background: radial-gradient(ellipse at 50% 50%, rgba(201,163,78,0.22), rgba(201,163,78,0) 65%); }
      /* chrono */
      #chWrap { position: absolute; left: 0; right: 0; top: 112px; display: flex; justify-content: center; z-index: 9; transform-origin: 50% 50%; }
      #chIn { position: relative; }
      #chPill { display: flex; align-items: center; gap: 22px; height: 128px; padding: 0 46px 0 36px; border-radius: 999px; background: ${C.cream}; color: ${C.ink};
        box-shadow: 0 18px 50px rgba(0,0,0,0.28); }
      #chT { font-size: 86px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; line-height: 1; }
      #chRing { position: absolute; inset: -6px; border-radius: 999px; border: 5px solid ${C.gold}; opacity: 0; }
      /* captions */
      #caps { position: absolute; left: 60px; right: 60px; top: 268px; height: 130px; z-index: 8; }
      .cap { position: absolute; left: 0; right: 0; top: 0; text-align: center; font-family: "Fraunces", serif; font-size: 88px; line-height: 1.2;
        letter-spacing: -0.015em; color: ${C.white}; white-space: nowrap; text-shadow: 0 6px 24px rgba(0,0,0,0.25); }
      .w { display: inline-block; }
      .acc { font-style: italic; color: ${C.gold}; }
      /* phone */
      #phZoom { position: absolute; inset: 0; transform-origin: 50% 55%; z-index: 5; }
      #ph { position: absolute; left: ${PL}px; top: ${PT}px; width: ${PW}px; height: ${PHH}px; border-radius: 86px; background: #0E0D0C; padding: ${PAD}px;
        box-shadow: 0 0 0 3px #3A3633, 0 60px 120px rgba(0,0,0,0.45), inset 0 0 0 2px #24211F; }
      #scr { position: relative; width: 100%; height: 100%; border-radius: 72px; overflow: hidden; background: #FAF7F2; }
      #swp, #zm { position: absolute; inset: 0; }
      #zm video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 0%; }
      .tap { position: absolute; width: 0; height: 0; }
      .tap b { position: absolute; left: -38px; top: -38px; width: 76px; height: 76px; border-radius: 50%; }
      .tap .dot { background: rgba(15,92,74,0.38); border: 4px solid rgba(255,255,255,0.95); box-shadow: 0 6px 18px rgba(0,0,0,0.3); }
      .tap .rip { border: 5px solid ${C.gold}; }
      /* bubble */
      #bub { position: absolute; left: ${BUB.x}px; top: ${BUB.y}px; width: ${BUB.w}px; z-index: 7; }
      .bshell { position: relative; padding: 12px 12px 0; border-radius: 34px 34px 34px 10px; background: ${C.white}; box-shadow: 0 40px 100px rgba(0,0,0,0.38); }
      .bshell img { display: block; width: 100%; height: ${BIMG}px; object-fit: cover; border-radius: 24px; }
      .bmeta { height: 86px; display: flex; align-items: center; justify-content: space-between; padding: 0 18px; font-size: 38px; color: #5f5a55; }
      .bmeta b { color: ${C.em}; font-weight: 700; }
      .bmeta span { font-size: 30px; }
      /* end card */
      #fin { background: ${C.cream}; opacity: 0; visibility: hidden; z-index: 6; }
      #fin .b1 { position: absolute; width: 900px; height: 900px; left: -320px; top: -260px; border-radius: 50%; background: radial-gradient(circle, rgba(15,92,74,0.14), rgba(15,92,74,0) 70%); }
      #fin .b2 { position: absolute; width: 1000px; height: 1000px; right: -380px; bottom: -300px; border-radius: 50%; background: radial-gradient(circle, rgba(201,163,78,0.22), rgba(201,163,78,0) 70%); }
      #fLogo { position: absolute; left: 50%; top: 300px; width: 760px; margin-left: -380px; }
      #fLogo img { display: block; width: 100%; }
      #fTag { position: absolute; left: 60px; right: 60px; top: 900px; text-align: center; font-family: "Fraunces", serif; font-size: 84px; line-height: 1.1; color: ${C.ink}; }
      #fTag em { font-style: italic; color: ${C.em}; }
      #fUrl { position: absolute; left: 0; right: 0; top: 1040px; text-align: center; font-size: 66px; font-weight: 700; color: ${C.em}; }
      #fLegal { position: absolute; left: 120px; right: 120px; top: 1250px; text-align: center; font-size: 32px; line-height: 1.4; color: ${C.ink}; opacity: 0.8; }
      #fade { background: #000; opacity: 0; z-index: 20; pointer-events: none; }`;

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
    <div id="root" data-composition-id="main" data-start="0" data-duration="${END}" data-width="${W}" data-height="${H}">
      <div id="ground" class="fill"><div class="g2"></div></div>
      <div id="fin" class="fill"><div class="b1"></div><div class="b2"></div>
        <div id="finZoom" class="fill"><div id="finIn" class="fill">
          <div id="fLogo"><img src="assets/media/logo-xewxew.png" alt="XewXew"></div>
          <p id="fTag">Sa xew, ci sa <em>téléphone</em></p>
          <p id="fUrl">xewxew.click</p>
          <p id="fLegal">Offre gratuite${NB}: un site en ligne à la fois par compte, avec le badge Fait avec XewXew.</p>
        </div></div>
      </div>
      <div id="phZoom">
        <div id="ph"><div id="scr"><div id="swp"><div id="zm">
          <video id="rush" class="clip" src="assets/media/edit.mp4" data-start="0" data-duration="${EDIT_DUR}" data-track-index="2" muted playsinline></video>
          ${tapsHtml}
        </div></div></div></div>
        <div id="caps">
${capHtml}
        </div>
        <div id="bub"><div class="bshell"><img src="assets/media/apercu-lien.png" alt=""><div class="bmeta"><b>xewxew.click</b><span>✓✓</span></div></div></div>
      </div>
      <div id="chWrap"><div id="chIn"><div id="chPill">${MARK}<span id="chT">00:00,0</span></div><div id="chRing"></div></div></div>
      <div id="fade" class="fill"></div>
      <audio id="music" src="assets/music/wawawa.mp3" data-timeline-role="music" data-start="0" data-duration="${END}" data-media-start="${MEDIA0}" data-track-index="20" data-volume="0.9" data-fade-out="${FADE}"></audio>
${audio.join("\n")}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
${tl.join("\n")}
      tl.to({}, { duration: ${END} }, 0);
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
writeFileSync(join(DIR, "index.html"), page);

// ---------------------------------------------------------------- seam ledger (checked by seam-gate)
const ledger = {
  fps: 30,
  seams: [
    { id: "Baptême samedi → Le site ?", cut: K.hook, technique: "waterfall cut LEFT", exit: { selector: "#c0w1", axis: "x", dir: -1 }, entry: { selector: "#c1w0", axis: "x", dir: -1 } },
    { id: "Le site ? → Maintenant", cut: V(14), technique: "waterfall cut LEFT", exit: { selector: "#c1w1", axis: "x", dir: -1 }, entry: { selector: "#c2w0", axis: "x", dir: -1 } },
    { id: "accueil → connexion", cut: K.cutLogin, technique: "cut-the-curve LEFT (phone) + waterfall", exit: { selector: "#c2w0", axis: "x", dir: -1 }, entry: { selector: "#c3w0", axis: "x", dir: -1 } },
    { id: "connexion → étape 1", cut: K.cutWiz, technique: "cut-the-curve LEFT (phone) + waterfall", exit: { selector: "#c3w4", axis: "x", dir: -1 }, entry: { selector: "#c4w0", axis: "x", dir: -1 } },
    { id: "étape 1 → 2", cut: STEP2, technique: "waterfall cut LEFT", exit: { selector: "#c4w3", axis: "x", dir: -1 }, entry: { selector: "#c5w0", axis: "x", dir: -1 } },
    { id: "étape 2 → 3", cut: STEP3, technique: "waterfall cut LEFT", exit: { selector: "#c5w3", axis: "x", dir: -1 }, entry: { selector: "#c6w0", axis: "x", dir: -1 } },
    { id: "éditeur (écran)", cut: K.cutEd, technique: "cut-the-curve LEFT (phone)", exit: { selector: "#swp", axis: "x", dir: -1 }, entry: { selector: "#swp", axis: "x", dir: -1 } },
    { id: "publication (écran)", cut: K.cutPub, technique: "cut-the-curve LEFT (phone)", exit: { selector: "#swp", axis: "x", dir: -1 }, entry: { selector: "#swp", axis: "x", dir: -1 } },
    { id: "en ligne", cut: K.cutLive, technique: "cut-the-curve LEFT (phone)", exit: { selector: "#swp", axis: "x", dir: -1 }, entry: { selector: "#c7w0", axis: "x", dir: -1 } },
    { id: "carton final (inverse zoom)", cut: K.cutFin, technique: "inverse zoom-through", exit: { selector: "#phZoom", axis: "z", dir: -1 }, entry: { selector: "#finZoom", axis: "z", dir: -1, scanRoot: "#fin" } },
  ],
};
writeFileSync(join(HERE, "ledger.json"), JSON.stringify(ledger, null, 2));

console.log(`${(60 / P).toFixed(1)} BPM, music from ${MEDIA0} s, ${END} s, ${tl.length} timeline lines, ${audio.length} sounds, ${TOUCHES.length} touches`);
console.log("segments:", SEG.map((s) => `${s.a}-${s.b} r${s.r0.toFixed(2)}→${s.r1.toFixed(2)} ×${s.rate.toFixed(2)}`).join(" | "));
console.log("keys:", JSON.stringify({ ...K, STEP2, STEP3 }));
console.log("touches:", TOUCHES.map((p) => `${p.t}→${p.ft}`).join(" "));
