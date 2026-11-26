// Episode 0 — « Kergui, c'est quoi ? » (9:16, 60 s, music only). Script: ~/Vidéos/kergui/plan-serie.md §0.
// Track: « Inspiring Cinematic Background Music » (MUSIC4VIDEO, royalty free), 99.4 BPM, measured: a quiet build to
// beat 31, the drop on beat 32 (19.64 s), then a section every 16 beats (29.42, 39.22, 49.02 s), the end at ~58.6 s.
// The film follows it: the old way (the box's own web page) until the drop, the reveal UP on the drop, one feature
// per section, the end card as an arrival (inverse zoom). Ordinary seams go LEFT.
//   node ep00.mjs   writes work/kergui-ep00/05-compose/9x16/index.html
import { join } from "node:path";
import { C, MEDIA, makeFilm } from "./lib.mjs";

const B = [0.07, 0.65, 1.277, 1.881, 2.485, 3.111, 3.715, 4.319, 4.923, 5.55, 6.153, 6.78, 7.384, 8.011, 8.615, 9.218, 9.822,
  10.449, 11.053, 11.68, 12.283, 12.91, 13.514, 14.141, 14.745, 15.348, 15.952, 16.579, 17.206, 17.81, 18.413, 19.017, 19.644,
  20.271, 20.875, 21.478, 22.082, 22.709, 23.313, 23.917, 24.543, 25.147, 25.774, 26.378, 26.982, 27.609, 28.212, 28.816,
  29.42, 30.047, 30.674, 31.277, 31.881, 32.508, 33.112, 33.715, 34.342, 34.946, 35.573, 36.177, 36.78, 37.407, 38.011,
  38.615, 39.219, 39.845, 40.449, 41.053, 41.68, 42.307, 42.91, 43.514, 44.118, 44.745, 45.349, 45.952, 46.579, 47.206,
  47.81, 48.414, 49.017, 49.644, 50.248, 50.852, 51.479, 52.106, 52.709, 53.313, 53.917, 54.544, 55.147, 55.751, 56.378];
const END = 60.0;
const f = makeFilm({
  name: "kergui-ep00", end: END,
  music: { file: join(MEDIA, "../musique/ROYALTY FREE Inspiring Cinematic Background Music ⧸ Epic Game Royalty Free Music by MUSIC4VIDEO [i9zWJBvo8H4].mp3"),
    duration: 60.0, volume: 0.95, fadeOut: 1.2 },
});
const { set, to, sfx, head, big, swapHead, wordsOut, wordsIn, wordsArrive, shot, swapShot, winShot, swapWin, enter, leave, push, release } = f;

// ---------------------------------------------------------------- headlines
head("h1", "Qui est *vraiment / connecté à votre / *Wi-Fi ?", "CHEZ VOUS");
head("h2", "Pour le savoir : / l'interface de / la *box.");
head("h3", "Des menus. / Des *tableaux.");
head("h4", "Des mots de / *technicien…");
head("h5", "Franchement, / qui comprend *ça ?");
head("h6", "Tous vos appareils, / d'un coup *d'œil.", "UNE APP SUR VOTRE TÉLÉPHONE");
head("h7", "Un *inconnu / se connecte ?");
head("h8", "Kergui vous / *prévient.");
head("h9", "Une touche…");
head("h10", "*Bloqué.");
head("h11", "Qui consomme / votre *connexion ?");
head("h12", "Vous le savez / *enfin.");
big("k1", "Pas besoin / d'être / *informaticien.", 640, "m");
big("k2", "En français. / Tout *simple.", 760, "m");

// ---------------------------------------------------------------- 0 → 19.64: the old way, on the box's own page
// Frame 0 is the hook: the question is already on screen, the window arrives under it.
for (const s of f.heads.h1) set(s, { opacity: 1 }, 0);
set("#win", { autoAlpha: 1 }, 0);
winShot("bx1", "box_login", 0, B[8], 0, 1);
swapWin("bx1", "bx2", B[8]);
winShot("bx2", "box_warn", B[8], B[16], 0, 0.93);
swapHead("h1", "h2", B[8]);
swapWin("bx2", "bx3", B[16]);
winShot("bx3", "box_topo", B[16], B[22], 0, 0.97);
swapHead("h2", "h3", B[16]);
swapWin("bx3", "bx4", B[22]);
winShot("bx4", "box_tables", B[22], B[32], 0, 0.8);
swapHead("h3", "h4", B[24]);
swapHead("h4", "h5", B[27]);
// The page scrolls on through the tables while the question holds still: stillness before the drop.

// ---------------------------------------------------------------- 19.64: the drop, the reveal goes UP
const DROP = B[32];
wordsOut("h5", DROP, "y", -230);
to("#win", { y: -320, duration: 0.3, ease: "power4.in" }, DROP - 0.3);
to("#win", { opacity: 0, duration: 0.22, ease: "power2.in" }, DROP - 0.22);
set("#win", { autoAlpha: 0 }, DROP);
f.html.push(`      <div id="brand" style="position:absolute;left:0;right:0;top:470px;display:flex;flex-direction:column;align-items:center;gap:10px;opacity:0;visibility:hidden">
        ${f.LOGO("lg1", 400)}
        <div class="word" id="wm1" style="font-size:86px">KERGUI</div>
      </div>`);
big("r1", "Kergui change / *tout.", 1210);
set("#brand", { autoAlpha: 1, y: 160 }, DROP);
to("#brand", { y: 0, duration: 0.5, ease: "power4.out" }, DROP);
f.drawLogo("lg1", DROP + 0.05);
set("#wm1", { opacity: 0, y: 50 }, 0);
set("#wm1", { opacity: 1 }, DROP + 0.25);
to("#wm1", { y: 0, duration: 0.4, ease: "power4.out" }, DROP + 0.25);
wordsIn("r1", B[34], "y", 160);
sfx("hit", DROP, 0.55);
sfx("whoosh", DROP, 0.3);

// ---------------------------------------------------------------- 24.54 → 49.02: the app, one feature per section
const S1 = B[40];
to("#brand", { x: -260, duration: 0.3, ease: "power4.in" }, S1 - 0.3);
to("#brand", { opacity: 0, duration: 0.22, ease: "power2.in" }, S1 - 0.22);
set("#brand", { autoAlpha: 0 }, S1);
wordsOut("r1", S1);
enter("#phone", S1, 180);
shot("p1", "app_list", S1, B[48], 0.5);
wordsIn("h6", S1);
sfx("whoosh", S1, 0.25);
push(S1 + 0.6, 1.4, 1.22, 0.5, 0.2, 980);
release(B[48] - 0.7, 0.6);

// Section 2: the stranger, and the alert.
swapShot("p1", "p2", B[48]);
shot("p2", "app_alert", B[48], B[56], 0);
swapHead("h6", "h7", B[48]);
const NOTIF = B[48] + 1.1;
sfx("notif", NOTIF, 0.45);
push(NOTIF, 0.55, 1.32, 0.5, 0.09, 830, "power3.out");
swapHead("h7", "h8", B[51]);
release(B[56] - 0.7, 0.6);

// Section 2b: one touch, blocked.
swapShot("p2", "p3", B[56]);
shot("p3", "app_block1", B[56], 36.6, 0.6);
swapHead("h8", "h9", B[56]);
sfx("click", B[56] + 1.2, 0.5);
shot("p4", "app_block2", 36.6, 37.75, 0.4);
sfx("click", 37.4, 0.5);
shot("p5", "app_block2", 37.75, B[64], 6.3);
const BLOCKED = 37.75 + (7.0 - 6.3);
swapHead("h9", "h10", BLOCKED);
push(BLOCKED - 0.1, 0.5, 1.25, 0.5, 0.58, 1180, "power3.out");
sfx("pop", BLOCKED, 0.4);
release(38.87, 0.32);

// Section 3: who uses the connection.
swapShot("p5", "p6", B[64]);
shot("p6", "app_conso", B[64], B[72], 0);
swapHead("h10", "h11", B[64]);
push(B[64] + 0.5, 1.2, 1.28, 0.42, 0.29, 860);
swapHead("h11", "h12", B[68]);
release(B[72] - 0.7, 0.6);

// ---------------------------------------------------------------- 44.12: no technician needed (type only)
const S4 = B[72];
leave("#phone", S4, -180);
wordsOut("h12", S4);
wordsIn("k1", S4);
sfx("whoosh", S4, 0.25);
swapHead("k1", "k2", B[76]);

// ---------------------------------------------------------------- 49.02: the end card arrives (inverse zoom)
const S5 = B[80];
for (const [i, el] of f.heads.k2.entries()) {
  to(el, { scale: 0.86, opacity: 0, duration: 0.26, ease: "power4.in" }, S5 - 0.26 + i * 0.01);
}
f.html.push(`      <div id="endc" data-hold style="position:absolute;left:0;right:0;top:300px;display:flex;flex-direction:column;align-items:center;opacity:0;visibility:hidden">
        ${f.LOGO("lg2", 300)}
        <div class="word" style="font-size:72px;margin-top:6px">KERGUI</div>
        <div id="eline" style="margin-top:70px;text-align:center;font:700 88px/1.05 'Chakra Petch',sans-serif;color:${C.ink}">Reprenez la main<br>sur votre <span style="font-style:italic;color:${C.green}">Wi-Fi.</span></div>
        <div id="epill" class="pill" style="margin-top:80px">Gratuit · kergui.click</div>
        <div id="eqr" style="margin-top:70px;display:flex;align-items:center;gap:34px">
          <img src="assets/img/qr.svg" style="width:220px;height:220px;border-radius:18px;border:10px solid ${C.ink}" />
          <div style="font:600 34px/1.3 'JetBrains Mono',monospace;color:${C.ink2}">Scannez<br>pour<br>télécharger</div>
        </div>
      </div>`);
set("#endc", { autoAlpha: 1, scale: 1.16, transformOrigin: "50% 40%" }, S5);
to("#endc", { scale: 1, duration: 0.7, ease: "power4.out" }, S5);
f.drawLogo("lg2", S5 + 0.1, 0.14);
set("#epill", { opacity: 0, y: 40 }, 0);
set("#epill", { opacity: 1 }, B[82]);
to("#epill", { y: 0, duration: 0.3, ease: "power4.out" }, B[82]);
sfx("pop", B[82], 0.35);
set("#eqr", { opacity: 0, y: 40 }, 0);
set("#eqr", { opacity: 1 }, B[84]);
to("#eqr", { y: 0, duration: 0.3, ease: "power4.out" }, B[84]);
sfx("whoosh", S5, 0.3);

f.write();
