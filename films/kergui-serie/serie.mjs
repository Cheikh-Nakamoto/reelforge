// Generic builder for the shorter Kergui episodes: a list of scenes laid on a music beat grid.
// A scene: { beats, clip, from, rate, heads: [[beatOffset, id-less text, kicker, cls]], push: [beatOffset, durBeats, s,
// fx, fy, ty], taps: [clip seconds], big: [[text, cls, top]] (type-only scene, phone off) }.
// Episodes are described in episodes.mjs; `node episodes.mjs ep02` writes work/kergui-ep02/05-compose/9x16.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { C, MEDIA, makeFilm, r3 } from "./lib.mjs";

const TRACKS = {
  cine: "ROYALTY FREE Inspiring Cinematic Background Music ⧸ Epic Game Royalty Free Music by MUSIC4VIDEO [i9zWJBvo8H4].mp3",
  chill: "ROYALTY FREE Event Presentation Music ⧸ Chill Hop Instrumental Music Royalty Free by MUSIC4VIDEO [Op_fUZf_KQc].mp3",
  pub: "Lo Beat   - PUB BEAT ( instrumental ) [a3Sd5Jbb54c].mp3",
  trak: "TRAKELLA (Slowed) [sFTlIJVFmYI].mp3",
  sax: "(FREE FOR PROFIT) Tyga Type Beat - ＂SAX＂ ｜ Free Club Type Beat 2022 ｜ Free For Profit Beats 2022 [AFaSvA6eVKk].mp3",
  drums: "Action Drums & Upbeat  Percussion Background Music For Typography Videos Kinetic Typography Music [QNYnaKDSiV0].mp3",
};
// Beat grids measured with librosa (montage/log/<track>.json).
const grid = (t) => JSON.parse(readFileSync(join(MEDIA, "log", `${t}.json`), "utf8")).beats;

export function episode({ name, track, start, scenes, end, endBeats = 12, volume = 0.9 }) {
  const T = grid(track);
  // Film time 0 = a little before beat `start`, so the first cut lands on a beat.
  const i0 = start, MO = r3(T[i0] - 0.05);
  const at = (k) => r3(T[i0 + k] - MO);
  const totalBeats = scenes.reduce((n, s) => n + s.beats, 0);
  const FIN = at(totalBeats);
  const END = r3(at(totalBeats + endBeats));
  const f = makeFilm({ name, end: END, music: { file: join(MEDIA, "../musique", TRACKS[track]), from: MO, duration: END, volume, fadeOut: 2.0 } });
  const { set, to, sfx, head, big, swapHead, wordsOut, wordsIn, shot, swapShot, enter, leave, push, release } = f;

  let k = 0, prevShot = null, prevHead = null, phoneOn = false, n = 0;
  for (const sc of scenes) {
    const a = at(k), b = at(k + sc.beats);
    if (sc.big) {
      if (phoneOn) leave("#phone", a, -180);
      phoneOn = false;
      sc.big.forEach(([text, cls, top], j) => {
        const id = `b${n}_${j}`;
        big(id, text, top ?? 760 + j * 300, cls ?? "m");
        if (j === 0) { if (prevHead) wordsOut(prevHead, a); wordsIn(id, a); sfx("whoosh", a, 0.22); }
        else wordsIn(id, a + (sc.bigGap ?? 4) * j * (T[1] - T[0]), "y", 120);
      });
      prevHead = null;
      // the type scene leaves with the next cut
      const ids = sc.big.map((_, j) => `b${n}_${j}`);
      sc._out = ids;
      k += sc.beats; n++; prevShot = null;
      continue;
    }
    // shot
    const id = `s${n}`;
    shot(id, sc.clip, n === 0 ? 0 : a, b, sc.from ?? 0, sc.rate ?? 1);
    if (n === 0) set("#phone", { autoAlpha: 1 }, 0);
    else if (!phoneOn) {
      const last = scenes[scenes.indexOf(sc) - 1];
      if (last?._out) for (const x of last._out) wordsOut(x, a);
      enter("#phone", a, 180);
    } else swapShot(prevShot, id, a);
    phoneOn = true;
    // headlines
    (sc.heads ?? []).forEach(([off, text, kicker, cls], j) => {
      const hid = `h${n}_${j}`;
      head(hid, text, kicker ?? "", cls ?? "");
      const t = j === 0 && off === 0 ? a : at(k + off);
      if (n === 0 && j === 0) for (const s of f.heads[hid]) set(s, { opacity: 1 }, 0);
      else swapHead(prevHead, hid, t);
      prevHead = hid;
    });
    // camera
    if (sc.push) {
      const [off, dur, s, fx, fy, ty] = sc.push;
      push(at(k + off), r3(at(k + off + dur) - at(k + off)), s, fx, fy, ty ?? 1150);
      release(r3(b - 0.65), 0.55);
    }
    for (const t of sc.taps ?? []) {
      const ft = a + (t - (sc.from ?? 0)) / (sc.rate ?? 1);
      if (ft > a && ft < b) sfx("click", r3(ft), 0.45);
    }
    for (const [t, kind] of sc.sounds ?? []) {
      const ft = a + (t - (sc.from ?? 0)) / (sc.rate ?? 1);
      if (ft > a && ft < b) sfx(kind, r3(ft), 0.45);
    }
    prevShot = id; k += sc.beats; n++;
  }

  // ---------------------------------------------------------------- end card (arrival)
  if (phoneOn) leave("#phone", FIN, -180);
  if (prevHead) wordsOut(prevHead, FIN);
  for (const x of scenes[scenes.length - 1]._out ?? []) wordsOut(x, FIN);
  const prices = (end.prices ?? []).map(([n2, v, hi]) =>
    `<div class="price${hi ? " hi" : ""}"><span class="pn">${n2}</span><span class="pv">${v}</span><span class="pu">par mois</span></div>`).join("");
  f.html.push(`      <div id="endc" data-hold style="position:absolute;left:0;right:0;top:${end.top ?? 300}px;display:flex;flex-direction:column;align-items:center;opacity:0;visibility:hidden">
        ${f.LOGO("lg2", 240)}
        <div class="word" style="font-size:60px;margin-top:6px">KERGUI</div>
        <div style="margin-top:56px;text-align:center;font:700 80px/1.06 'Chakra Petch',sans-serif">${end.line}</div>
        ${prices ? `<div id="eprice" style="margin-top:56px;display:flex;gap:30px">${prices}</div>` : ""}
        ${end.note ? `<div id="enote" style="margin-top:44px;text-align:center;font:600 38px/1.35 'Chakra Petch',sans-serif;color:${C.ink2}">${end.note}</div>` : ""}
        <div id="epill" class="pill" style="margin-top:60px">${end.pill ?? "Gratuit · kergui.click"}</div>
      </div>`);
  set("#endc", { autoAlpha: 1, scale: 1.16, transformOrigin: "50% 40%" }, FIN);
  to("#endc", { scale: 1, duration: 0.7, ease: "power4.out" }, FIN);
  f.drawLogo("lg2", FIN + 0.1, 0.14);
  sfx("whoosh", FIN, 0.3);
  const reveal = (sel, t) => {
    set(sel, { opacity: 0, y: 40 }, 0);
    set(sel, { opacity: 1 }, t);
    to(sel, { y: 0, duration: 0.3, ease: "power4.out" }, t);
    sfx("pop", t, 0.3);
  };
  if (prices) reveal("#eprice", at(totalBeats + 3));
  if (end.note) reveal("#enote", at(totalBeats + (prices ? 5 : 3)));
  reveal("#epill", at(totalBeats + (prices || end.note ? 7 : 4)));

  f.write(`
      .price { width: 400px; padding: 28px 0 32px; border-radius: 22px; border: 2px solid ${C.lineHi}; background: rgba(16,32,26,0.9);
        display: flex; flex-direction: column; align-items: center; gap: 6px; }
      .price.hi { border-color: ${C.green}; box-shadow: 0 0 60px rgba(111,216,174,0.18); }
      .price .pn { font: 600 34px "JetBrains Mono", monospace; letter-spacing: 0.06em; color: ${C.green}; }
      .price .pv { font: 700 80px/1 "Chakra Petch", sans-serif; color: ${C.ink}; }
      .price .pu { font: 600 30px "Chakra Petch", sans-serif; color: ${C.muted}; }`);
  return { END, MO };
}
