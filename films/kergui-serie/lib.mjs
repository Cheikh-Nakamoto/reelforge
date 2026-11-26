// Shared builder for the Kergui tutorial films (9:16, music only, no voice): the brand look of kergui.click
// (dark green, Chakra Petch, mint accents), a phone that plays the shots from clips.mjs, a browser window for the
// box's own web page, headlines that hand over by waterfall cuts to the LEFT (the film's current), sound effects
// placed on their visible cause. One generated index.html per film, one paused GSAP timeline.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { homedir } from "node:os";

const HERE = new URL(".", import.meta.url).pathname;
const ROOT = join(HERE, "../..");
export const MEDIA = process.env.MEDIA ?? join(homedir(), "Vidéos/kergui/montage");
const SFX_LIB = join(ROOT, "assets/sfx");
export const W = 1080, H = 1920;
export const C = {
  deep: "#050e0b", bg: "#07140f", card: "#10201a", ink: "#e8f2ed", ink2: "#c5e3d5", muted: "#a9c2b6",
  green: "#6fd8ae", brand: "#0b6e4f", amber: "#f2a900", line: "rgba(111,216,174,0.14)", lineHi: "rgba(111,216,174,0.35)",
};
export const r3 = (x) => Math.round(x * 1000) / 1000;

// Stage geometry: headlines live in 170–560 px, the product below (the phone, or the box's page in a window).
const STAGE_TOP = 600;
export const PH = { sw: 560, pad: 16 };
PH.sh = Math.round((PH.sw * 1920) / 864);
PH.w = PH.sw + 2 * PH.pad; PH.h = PH.sh + 2 * PH.pad;
PH.left = (W - PH.w) / 2; PH.top = 40; // inside the stage
const WIN = { w: 1000, vh: Math.round((1000 * 644) / 960), bar: 58 };
WIN.left = (W - WIN.w) / 2; WIN.top = 150;

export function makeFilm({ name, end, music }) {
  const WORK = join(ROOT, "work", name);
  const DIR = join(WORK, "05-compose/9x16");
  const A = join(DIR, "assets");
  for (const d of ["fonts", "clips", "music", "sfx", "img"]) mkdirSync(join(A, d), { recursive: true });
  mkdirSync(join(WORK, "07-render"), { recursive: true });
  mkdirSync(join(WORK, "08-qa"), { recursive: true });
  for (const f of ["ChakraPetch-700.woff2", "ChakraPetch-700i.woff2", "ChakraPetch-600.woff2", "JetBrainsMono.woff2", "Inter.woff2"])
    copyFileSync(join(MEDIA, "fonts", f), join(A, "fonts", f));
  copyFileSync(join(ROOT, "node_modules/gsap/dist/gsap.min.js"), join(A, "gsap.min.js"));
  copyFileSync(join(MEDIA, "qr-telecharger.svg"), join(A, "img/qr.svg"));
  copyFileSync(music.file, join(A, "music/track.mp3"));
  writeFileSync(join(DIR, "hyperframes.json"),
    JSON.stringify({ paths: { blocks: "compositions", components: "compositions/components", assets: "assets" }, media: { autoProxy: true } }, null, 2));
  writeFileSync(join(WORK, "project.json"), JSON.stringify({ name, source: MEDIA, style: "kergui", formats: ["9x16"] }, null, 2));

  const html = [], stage = [], screens = [], wins = [], tl = [], audio = [], cues = [], seams = [];
  const lit = (o) => JSON.stringify(o);
  // A state at 0 is an initial state: set immediately, outside the paused timeline (a set at 0 is not rendered
  // while the playhead sits on 0).
  const inits = [];
  const set = (s, v, at) => (at === 0 ? inits : tl).push(at === 0 ? `      gsap.set(${lit(s)}, ${lit(v)});` : `      tl.set(${lit(s)}, ${lit(v)}, ${r3(at)});`);
  const to = (s, v, at) => tl.push(`      tl.to(${lit(s)}, ${lit({ ...v, duration: r3(v.duration) })}, ${r3(at)});`);
  let track = 1;

  // ------------------------------------------------------------ sound
  const catalog = JSON.parse(readFileSync(join(SFX_LIB, "catalog.json"), "utf8"));
  const POOLS = {
    whoosh: ["whoosh/swish-3.wav", "whoosh/swish-7.wav", "whoosh/swish-9.wav"],
    pop: ["pop/drop_002.wav", "pop/drop_003.wav"],
    click: ["click/click_002.wav", "click/click_004.wav"],
    hit: ["hit/impactSoft_heavy_001.wav"],
    notif: ["pop/maximize_002.wav"],
  };
  const rot = {};
  /** A sound that lands at `at`: a whoosh's peak, any other sound's attack. */
  function sfx(kind, at, volume = 0.5) {
    const pool = POOLS[kind];
    const f = pool[(rot[kind] = ((rot[kind] ?? -1) + 1)) % pool.length];
    const info = catalog[f];
    const start = at - (kind === "whoosh" ? info.peak : info.onset);
    mkdirSync(join(A, "sfx", dirname(f)), { recursive: true });
    copyFileSync(join(SFX_LIB, f), join(A, "sfx", f));
    cues.push({ kind, at: r3(at), file: f });
    audio.push(`      <audio id="sfx${cues.length}" src="assets/sfx/${f}" data-start="${r3(Math.max(0, start))}" data-duration="${info.duration}" ` +
      `data-media-start="${r3(Math.max(0, -start))}" data-track-index="${40 + cues.length}" data-volume="${volume}"></audio>`);
  }

  // ------------------------------------------------------------ words
  /** Words as spans; *word is the accent (italic, mint), / breaks the line. */
  const wordsHtml = (prefix, text) => {
    let i = 0;
    return text.split(" ").map((w) => (w === "/" ? "<br>" :
      `<span id="${prefix}${i++}" class="w${w.startsWith("*") ? " acc" : ""}">${w.replace(/^\*/, "").replace(/_/g, " ")}</span>`)).join(" ");
  };
  const wordIds = (prefix, text) => text.split(" ").filter((w) => w !== "/").map((_, i) => `#${prefix}${i}`);
  const heads = {};
  /** A headline in the top band: an optional kicker in mono, then one or two lines. */
  function head(id, text, kicker = "", cls = "") {
    const k = kicker ? `<div class="kick"><span id="${id}k">[ ${kicker} ]</span></div>` : "";
    html.push(`      <div class="hd ${cls}" id="${id}">${k}<div class="tt">${wordsHtml(id + "w", text)}</div></div>`);
    heads[id] = [...(kicker ? [`#${id}k`] : []), ...wordIds(id + "w", text)];
    for (const s of heads[id]) set(s, { opacity: 0 }, 0);
  }
  /** Big centred type for the scenes without the product. */
  function big(id, text, top, cls = "") {
    html.push(`      <div class="big ${cls}" id="${id}" style="top:${top}px">${wordsHtml(id + "w", text)}</div>`);
    heads[id] = wordIds(id + "w", text);
    for (const s of heads[id]) set(s, { opacity: 0 }, 0);
  }
  // Waterfall cut (cut-the-curve §4): outgoing words ramp out LEFT on power4.in, the last fade ending 0.02 s before
  // the cut; incoming words ignite mid-path from the right, each a little sooner than the last.
  function wordsOut(id, cut, axis = "x", dist = -230) {
    const sels = heads[id];
    let s = cut - 0.2 - 0.022 * (sels.length - 1);
    for (const el of sels) {
      to(el, { [axis]: dist, duration: 0.2, ease: "power4.in" }, s);
      to(el, { opacity: 0, duration: 0.18, ease: "power1.in" }, s);
      s += 0.022;
    }
  }
  function wordsIn(id, cut, axis = "x", dist = 230) {
    let off = 0, gap = 0.05;
    for (const el of heads[id]) {
      set(el, { [axis]: dist, opacity: 0 }, 0);
      set(el, { opacity: 0.35 }, cut + off);
      to(el, { [axis]: 0, opacity: 1, duration: 0.3, ease: "power4.out" }, cut + off);
      off += gap;
      gap *= 0.84;
    }
  }
  // Waterfall entry (§6): binary reveal, whip up from below, each word starting as the previous one settles.
  function wordsArrive(id, t0, heavy = []) {
    let at = t0;
    heads[id].forEach((el, i) => {
      const [dy, dur] = heavy.includes(i) ? [76, 0.19] : [46, 0.15];
      set(el, { opacity: 0, y: dy }, 0);
      set(el, { opacity: 1 }, at);
      to(el, { y: 0, duration: dur, ease: "power4.out" }, at);
      at += dur - 1 / 30;
    });
    return at;
  }
  /** Headline hand-over on the current: `from` leaves left as `next` arrives from the right. */
  function swapHead(from, next, cut, quiet = false) {
    if (from) wordsOut(from, cut);
    wordsIn(next, cut);
    seams.push({ t: r3(cut), kind: "waterfall", from, next });
    if (!quiet) sfx("whoosh", cut, 0.22);
  }

  // ------------------------------------------------------------ the phone and its shots
  /** One shot in the phone screen: a clip of clips.mjs from `a` to `b`, starting `from` s into the clip. */
  function shot(id, clip, a, b, from = 0, rate = 1) {
    copyFileSync(join(MEDIA, "clips", `${clip}.mp4`), join(A, "clips", `${clip}.mp4`));
    screens.push(`            <div class="sh" id="${id}"><video id="${id}v" class="clip" src="assets/clips/${clip}.mp4" data-start="${r3(a)}" ` +
      `data-duration="${r3(b - a)}" data-media-start="${r3(from)}" data-playback-rate="${rate}" data-track-index="${track++}" muted playsinline></video></div>`);
  }
  /** Screen change inside the phone: cut-the-curve LEFT over 12 % of the screen, the next screen mid-flight. */
  function swapShot(outId, inId, cut) {
    const d = Math.round(PH.sw * 0.12);
    if (outId) {
      to(`#${outId}`, { x: -d, duration: 0.3, ease: "power4.in" }, cut - 0.3);
      to(`#${outId}`, { opacity: 0.4, duration: 0.24, ease: "power2.in" }, cut - 0.26);
    }
    set(`#${inId}`, { x: d * 0.55, opacity: 0.6 }, cut);
    to(`#${inId}`, { x: 0, opacity: 1, duration: 0.38, ease: "power4.out" }, cut);
    seams.push({ t: r3(cut), kind: "screen", from: outId, next: inId });
  }
  /** The phone (or the window) enters on the current: from the right, mid-flight at the cut. */
  function enter(sel, cut, dist = 150) {
    set(sel, { autoAlpha: 1, x: dist * 0.55 }, cut);
    to(sel, { x: 0, duration: 0.45, ease: "power4.out" }, cut);
  }
  function leave(sel, cut, dist = -150) {
    to(sel, { x: dist, duration: 0.3, ease: "power4.in" }, cut - 0.3);
    set(sel, { autoAlpha: 0 }, cut);
  }
  /**
   * Camera with intent: push the phone so the point (fx, fy) of its screen comes to (tx, ty) of the frame, at scale s.
   * The stage clips anything that grows past its top edge.
   */
  function push(at, dur, s, fx, fy, ty = 1150, ease = "power2.inOut") {
    pushAt(at, dur, s, PH.left + PH.pad + fx * PH.sw, STAGE_TOP + PH.top + PH.pad + fy * PH.sh, W / 2, ty, ease);
  }
  /** The same camera move toward any frame point (px, py), brought to (tx, ty). */
  function pushAt(at, dur, s, px, py, tx = W / 2, ty = 1150, ease = "power2.inOut") {
    const ox = W / 2, oy = STAGE_TOP + PH.top + PH.h / 2;
    const x = tx - (ox + s * (px - ox)), y = ty - (oy + s * (py - oy));
    to("#cam", { scale: s, x: r3(x), y: r3(y), duration: dur, ease }, at);
  }
  /** Copy a clip (mp4) or still (png) of clips.mjs into the composition; returns its asset path. */
  function asset(file) {
    copyFileSync(join(MEDIA, "clips", file), join(A, "clips", file));
    return `assets/clips/${file}`;
  }
  const release = (at, dur = 0.6) => to("#cam", { scale: 1, x: 0, y: 0, duration: dur, ease: "power2.inOut" }, at);

  // ------------------------------------------------------------ the box's web page in a browser window
  function winShot(id, clip, a, b, from = 0, rate = 1) {
    copyFileSync(join(MEDIA, "clips", `${clip}.mp4`), join(A, "clips", `${clip}.mp4`));
    wins.push(`          <div class="sh" id="${id}"><video id="${id}v" class="clip" src="assets/clips/${clip}.mp4" data-start="${r3(a)}" ` +
      `data-duration="${r3(b - a)}" data-media-start="${r3(from)}" data-playback-rate="${rate}" data-track-index="${track++}" muted playsinline></video></div>`);
  }
  function swapWin(outId, inId, cut) {
    const d = Math.round(WIN.w * 0.12);
    if (outId) {
      to(`#${outId}`, { x: -d, duration: 0.3, ease: "power4.in" }, cut - 0.3);
      to(`#${outId}`, { opacity: 0.4, duration: 0.24, ease: "power2.in" }, cut - 0.26);
    }
    set(`#${inId}`, { x: d * 0.55, opacity: 0.6 }, cut);
    to(`#${inId}`, { x: 0, opacity: 1, duration: 0.38, ease: "power4.out" }, cut);
    seams.push({ t: r3(cut), kind: "window", from: outId, next: inId });
  }

  // ------------------------------------------------------------ brand pieces
  const LOGO = (id, size) => `<svg id="${id}" class="logo" width="${size}" height="${size}" viewBox="0 0 512 512">
          <path id="${id}r" d="M98 256 L256 110 L414 256" stroke="${C.green}" />
          <path id="${id}a1" d="M170 334 Q256 262 342 334" stroke="${C.green}" />
          <path id="${id}a2" d="M206 371 Q256 330 306 371" stroke="${C.green}" />
          <circle id="${id}d" cx="256" cy="412" r="28" fill="${C.amber}" /></svg>`;
  /** The mark draws itself: roof, then the two waves, then the amber dot pops, one beat apart. */
  function drawLogo(id, t0, step = 0.18) {
    [["r", 420], ["a1", 200], ["a2", 140]].forEach(([p, len], k) => {
      set(`#${id}${p}`, { strokeDasharray: len, strokeDashoffset: len }, 0);
      to(`#${id}${p}`, { strokeDashoffset: 0, duration: 0.34, ease: "power3.out" }, t0 + k * step);
    });
    set(`#${id}d`, { scale: 0, transformOrigin: "50% 50%" }, 0);
    to(`#${id}d`, { scale: 1, duration: 0.32, ease: "back.out(1.6)" }, t0 + 3 * step);
    sfx("pop", t0 + 3 * step, 0.35);
  }

  // ------------------------------------------------------------ page
  function write(extraCss = "", tail = "") {
    const css = `
      @font-face { font-family: "Chakra Petch"; src: url("assets/fonts/ChakraPetch-700.woff2") format("woff2"); font-weight: 700; font-style: normal; }
      @font-face { font-family: "Chakra Petch"; src: url("assets/fonts/ChakraPetch-700i.woff2") format("woff2"); font-weight: 700; font-style: italic; }
      @font-face { font-family: "Chakra Petch"; src: url("assets/fonts/ChakraPetch-600.woff2") format("woff2"); font-weight: 600; font-style: normal; }
      @font-face { font-family: "JetBrains Mono"; src: url("assets/fonts/JetBrainsMono.woff2") format("woff2"); font-weight: 500 600; }
      @font-face { font-family: "Inter"; src: url("assets/fonts/Inter.woff2") format("woff2"); font-weight: 100 900; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: ${C.deep}; }
      #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: ${C.bg}; font-family: "Inter", sans-serif; color: ${C.ink}; }
      #ground { position: absolute; inset: 0; background:
        radial-gradient(900px 700px at 18% 8%, rgba(11,110,79,0.42), rgba(11,110,79,0) 70%),
        radial-gradient(900px 900px at 90% 88%, rgba(11,110,79,0.22), rgba(11,110,79,0) 70%), ${C.bg}; }
      #grid { position: absolute; inset: 0; opacity: 0.5; background-image:
        linear-gradient(${C.line} 1px, transparent 1px), linear-gradient(90deg, ${C.line} 1px, transparent 1px);
        background-size: 90px 90px; background-position: 45px 30px;
        -webkit-mask-image: radial-gradient(circle at 50% 40%, #000 0%, rgba(0,0,0,0.35) 55%, transparent 80%); }
      .w { display: inline-block; }
      .acc { font-style: italic; color: ${C.green}; }
      .hd { position: absolute; left: 70px; right: 70px; top: 190px; height: 380px; display: flex; flex-direction: column; justify-content: flex-end; }
      .hd .kick { font-family: "JetBrains Mono", monospace; font-weight: 600; font-size: 30px; letter-spacing: 0.08em; color: ${C.green}; margin-bottom: 22px; }
      .hd .kick span { display: inline-block; }
      .hd .tt { font-family: "Chakra Petch", sans-serif; font-weight: 700; font-size: 82px; line-height: 1.04; letter-spacing: -0.01em; color: ${C.ink}; }
      .hd.s .tt { font-size: 70px; }
      .big { position: absolute; left: 60px; right: 60px; text-align: center; font-family: "Chakra Petch", sans-serif; font-weight: 700;
        font-size: 112px; line-height: 1.04; letter-spacing: -0.015em; color: ${C.ink}; }
      .big.m { font-size: 92px; } .big.sm { font-size: 60px; font-weight: 600; color: ${C.ink2}; }
      #stage { position: absolute; left: 0; right: 0; top: ${STAGE_TOP}px; bottom: 0; overflow: hidden; }
      #cam { position: absolute; inset: 0; transform-origin: ${W / 2}px ${PH.top + PH.h / 2}px; }
      #phone { position: absolute; left: ${PH.left}px; top: ${PH.top}px; width: ${PH.w}px; height: ${PH.h}px; border-radius: 74px; padding: ${PH.pad}px;
        background: linear-gradient(145deg, #1d2b26, #0b1411); box-shadow: 0 0 0 2px #2b3d36, 0 0 0 4px #0a110f, 0 60px 120px rgba(0,0,0,0.6), 0 0 160px rgba(111,216,174,0.10); }
      .scr { position: relative; width: ${PH.sw}px; height: ${PH.sh}px; border-radius: 58px; overflow: hidden; background: #0f1714; }
      .sh { position: absolute; inset: 0; }
      .sh video { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }
      #win { position: absolute; left: ${WIN.left}px; top: ${WIN.top}px; width: ${WIN.w}px; border-radius: 22px; overflow: hidden; background: #fff;
        box-shadow: 0 0 0 2px #2b3d36, 0 60px 120px rgba(0,0,0,0.55); }
      #win .bar { height: ${WIN.bar}px; background: #1b2622; display: flex; align-items: center; gap: 12px; padding: 0 24px; }
      #win .bar i { width: 16px; height: 16px; border-radius: 50%; background: #3c4c46; display: block; }
      #win .bar b { margin-left: 18px; flex: 1; height: 42px; border-radius: 21px; background: #0f1714; color: ${C.muted};
        font: 500 28px "JetBrains Mono", monospace; display: flex; align-items: center; padding-left: 20px; }
      #win .wscr { position: relative; width: ${WIN.w}px; height: ${WIN.vh}px; overflow: hidden; background: #f4f4f4; }
      .logo path { fill: none; stroke-width: 34; stroke-linecap: round; stroke-linejoin: round; }
      .word { font-family: "Chakra Petch", sans-serif; font-weight: 700; letter-spacing: 0.22em; color: ${C.ink}; }
      .pill { display: inline-flex; align-items: center; gap: 16px; padding: 22px 40px; border-radius: 16px; background: ${C.green}; color: #06281c;
        font: 700 46px "Chakra Petch", sans-serif; }
      .chip { display: inline-block; padding: 14px 26px; border-radius: 12px; border: 2px solid ${C.lineHi}; background: rgba(16,32,26,0.85);
        color: ${C.ink}; font: 600 38px "Chakra Petch", sans-serif; }
      .mono { font-family: "JetBrains Mono", monospace; }
      ${extraCss}`;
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
    <div id="root" data-composition-id="main" data-start="0" data-duration="${end}" data-width="${W}" data-height="${H}">
      <div id="ground"></div><div id="grid" data-layout-ignore></div>
      <div id="stage" data-layout-allow-overflow><div id="cam">
        <div id="win" style="opacity:0;visibility:hidden"><div class="bar"><i></i><i></i><i></i><b>https://192.168.1.1</b></div><div class="wscr">
${wins.join("\n")}
        </div></div>
        <div id="phone" style="opacity:0;visibility:hidden"><div class="scr">
${screens.join("\n")}
        </div></div>
${stage.join("\n")}
      </div></div>
${html.join("\n")}
${tail}
      <audio id="music" src="assets/music/track.mp3" data-timeline-role="music" data-start="0" data-duration="${r3(music.duration ?? end)}" data-media-start="${music.from ?? 0}" data-track-index="30" data-volume="${music.volume ?? 0.9}" data-fade-out="${music.fadeOut ?? 0.05}"></audio>
${audio.join("\n")}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
${inits.join("\n")}
      const tl = gsap.timeline({ paused: true });
${tl.join("\n")}
      tl.to({}, { duration: ${end} }, 0);
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
    writeFileSync(join(DIR, "index.html"), page);
    writeFileSync(join(WORK, "05-compose/plan.json"), JSON.stringify({ end, seams, sfx: cues }, null, 2));
    console.log(`wrote ${join(DIR, "index.html")} (${end} s, ${seams.length} seams, ${cues.length} sounds)`);
  }

  return { WORK, DIR, html, stage, set, to, sfx, head, big, wordsIn, wordsOut, wordsArrive, swapHead, shot, swapShot,
    winShot, swapWin, enter, leave, push, pushAt, asset, release, STAGE_TOP, nextTrack: () => track++, LOGO, drawLogo, write, heads };
}
