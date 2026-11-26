// Episode 0b — « Entrer dans l'espace admin de sa box, sans casse-tête » (9:16, ~64 s, music only).
// For people who have never opened their box's page: turn the box over, read the label (login « user », the
// password just under it, NOT the Wi-Fi key), open a browser on the home Wi-Fi, type 192.168.1.1, log in. Then:
// those same two lines are what Kergui asks for, and Kergui turns that page into something readable.
// Shots: the user's own box video (wall, label: secrets blurred in the pixels by clips.mjs), Brave on the phone
// (ep00b-navigateur), the box page on a computer, the Kergui app.
// Track: « Lo Beat — PUB BEAT (instrumental) », 99.4 BPM, played from 9.0 s. Measured (film time = track − 9):
// the build at 5.37, the drop at 10.2, the full beat at 15.33, a breakdown 29.8 → 39.0, the beat back at 39.0.
//   node ep00b.mjs   writes work/kergui-ep00b/05-compose/9x16/index.html
import { join } from "node:path";
import { C, MEDIA, makeFilm, r3 } from "./lib.mjs";

const MO = 9.0;
const TB = [4.83, 5.433, 6.037, 6.641, 7.245, 7.825, 8.429, 9.033, 9.636, 10.24, 10.844, 11.424, 12.028, 12.632, 13.235,
  13.839, 14.443, 15.047, 15.766, 16.37, 17.113, 17.717, 18.297, 18.901, 19.528, 20.132, 20.735, 21.339, 21.943, 22.547,
  23.15, 23.731, 24.335, 24.938, 25.542, 26.146, 26.726, 27.33, 27.934, 28.537, 29.141, 29.745, 30.348, 30.929, 31.533,
  32.136, 32.74, 33.321, 33.948, 34.528, 35.132, 35.736, 36.339, 36.943, 37.547, 38.29, 39.033, 39.636, 40.24, 40.821,
  41.424, 42.028, 42.632, 43.236, 43.816, 44.42, 45.023, 45.627, 46.231, 46.835, 47.438, 48.042, 48.646, 49.25, 49.83,
  50.434, 51.037, 51.641, 52.245, 52.849, 53.452, 54.033, 54.637, 55.24, 55.844, 56.448, 57.051, 57.632, 58.236, 58.839,
  59.443, 60.024, 60.627, 61.254, 61.835, 62.438, 63.042, 63.646, 64.25, 64.83, 65.434, 66.038, 66.641, 67.245, 67.825,
  68.429, 69.033, 69.637, 70.24, 70.844, 71.448, 72.052, 72.632, 73.236];
const B = (i) => r3(TB[i] - MO);
const BUILD = 5.37, DROP = 10.2, FULL = B(32), BREAK = 29.8, BACK = B(71), K1 = B(81), K2 = B(91), FIN = B(101);
const END = r3(FIN + 7.2);
const f = makeFilm({
  name: "kergui-ep00b", end: END,
  music: { file: join(MEDIA, "../musique/Lo Beat   - PUB BEAT ( instrumental ) [a3Sd5Jbb54c].mp3"),
    from: MO, duration: END, volume: 0.85, fadeOut: 2.4 },
});
const { set, to, sfx, head, big, swapHead, wordsOut, wordsIn, shot, swapShot, winShot, swapWin, enter, leave, push,
  pushAt, release, asset, STAGE_TOP } = f;
const tap = (at) => sfx("click", at, 0.45);

// ---------------------------------------------------------------- headlines
head("h1", "Votre box a son / espace *admin.", "BOX FIBRE");
head("h2", "Voici comment / y entrer, *simplement.", "BOX FIBRE");
head("h3", "Retournez la box : / *l'étiquette.", "ÉTAPE 1");
head("h4", "Identifiant : / *user", "ÉTAPE 1");
head("h5", "Mot de passe : / la ligne *dessous.", "ÉTAPE 1");
head("h6", "Pas la *clé_Wi-Fi : / c'est un autre code.", "ATTENTION", "s");
head("h7", "Notez-les, ou prenez / l'étiquette en *photo.", "ÉTAPE 1", "s");
head("h8", "Wi-Fi de la maison, / ouvrez le *navigateur.", "ÉTAPE 2", "s");
head("h9", "Tapez / *192.168.1.1", "ÉTAPE 2");
head("h10", "La page de / votre *box.", "ÉTAPE 2");
head("h11", "Nom d'utilisateur : / *user", "ÉTAPE 3");
head("h12", "Mot de passe : / celui de *l'étiquette.", "ÉTAPE 3");
head("h13", "Vous êtes *dedans.", "SUR TÉLÉPHONE OU ORDINATEUR");
head("h14", "…des menus / de *technicien.");
head("h15", "Kergui demande / les *mêmes lignes.", "DANS L'APP KERGUI");
head("h16", "Et votre box devient / *simple.", "DANS L'APP KERGUI");

// ---------------------------------------------------------------- photo cards (camera footage, not screens)
// The wall: the box in its place. The label: 2160×1500 still, shown 1000 px wide (×0.463).
const LS = 1000 / 2160, LW = 1000, LH = Math.round(1500 * LS), LX = (1080 - LW) / 2, LY = 90;
const lbl = (x1, y1, x2, y2) => [r3(x1 * LS - 12), r3(y1 * LS - 10), r3((x2 - x1) * LS + 24), r3((y2 - y1) * LS + 20)];
const HL = { login: lbl(548, 982, 795, 1028), pass: lbl(555, 1050, 1050, 1102), wifi: lbl(555, 1192, 1350, 1245) };
const box = (id, [x, y, w, h], cls) => `<div id="${id}" class="hl ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`;
f.stage.push(`        <div id="wall" class="photo" style="left:130px;top:40px;width:820px;height:1240px;opacity:0;visibility:hidden">
          <video id="wallv" class="clip" src="${asset("b_wall.mp4")}" data-start="0" data-duration="${BUILD}" data-playback-rate="0.5" data-track-index="${f.nextTrack()}" muted playsinline></video></div>
        <div id="label" class="photo" style="left:${LX}px;top:${LY}px;width:${LW}px;height:${LH}px;opacity:0;visibility:hidden">
          <img src="${asset("label.png")}" />
          ${box("hlLogin", HL.login, "")}${box("hlPass", HL.pass, "")}${box("hlWifi", HL.wifi, "bad")}
          <div id="noWifi" class="tag bad" style="left:${HL.wifi[0] + HL.wifi[2] + 10}px;top:${HL.wifi[1] - 6}px">✕</div>
        </div>`);
/** A label point, in frame coordinates. */
const LP = (x, y) => [LX + x * LS, STAGE_TOP + LY + y * LS];

// ---------------------------------------------------------------- 0 → 5.37: the hook, the box on the wall
for (const s of f.heads.h1) set(s, { opacity: 1 }, 0);
set("#wall", { autoAlpha: 1 }, 0);
pushAt(0.01, BUILD - 0.4, 1.12, 540, 1150, 540, 1110, "none");
swapHead("h1", "h2", B(12));

// ---------------------------------------------------------------- 5.37 → 20.3: the label
// The card turns over on the build: the wall leaves LEFT, the label arrives mid-flight from the right.
to("#wall", { x: -260, duration: 0.3, ease: "power4.in" }, BUILD - 0.3);
to("#wall", { opacity: 0, duration: 0.24, ease: "power2.in" }, BUILD - 0.24);
set("#wall", { autoAlpha: 0 }, BUILD);
set("#cam", { scale: 1, x: 0, y: 0 }, BUILD);
enter("#label", BUILD, 200);
swapHead("h2", "h3", BUILD);
for (const id of ["#hlLogin", "#hlPass", "#hlWifi", "#noWifi"]) set(id, { opacity: 0, scale: 1.25, transformOrigin: "50% 50%" }, 0);
const mark = (id, at) => {
  set(id, { opacity: 1 }, at);
  to(id, { scale: 1, duration: 0.3, ease: "back.out(1.6)" }, at);
  sfx("pop", at, 0.35);
};
// While the label settles: a slow dolly toward its text block (camera with intent, not a wobble).
pushAt(BUILD + 0.5, DROP - 0.6 - BUILD - 0.5, 1.18, ...LP(800, 1000), 540, 1180, "power1.inOut");
// Drop: the camera goes to the login line.
pushAt(DROP - 0.5, 0.8, 1.9, ...LP(700, 1010), 540, 1060, "power3.inOut");
swapHead("h3", "h4", DROP);
mark("#hlLogin", DROP + 0.25);
// Down one line: the password (its value is blurred in the picture itself).
swapHead("h4", "h5", B(27));
pushAt(B(27) - 0.2, 0.6, 1.9, ...LP(800, 1080), 540, 1060, "power3.inOut");
mark("#hlPass", B(27) + 0.2);
// The trap: the Wi-Fi key is not the box's password.
swapHead("h5", "h6", FULL);
pushAt(FULL - 0.3, 0.7, 1.5, ...LP(950, 1150), 540, 1100, "power3.inOut");
mark("#hlWifi", FULL + 0.15);
set("#noWifi", { opacity: 1 }, FULL + 0.55);
to("#noWifi", { scale: 1, duration: 0.25, ease: "back.out(1.6)" }, FULL + 0.55);
sfx("hit", FULL + 0.55, 0.3);
swapHead("h6", "h7", B(37));
release(B(37), 0.8);
to("#hlWifi", { opacity: 0.25, duration: 0.4, ease: "power2.out" }, B(37));
to("#noWifi", { opacity: 0.25, duration: 0.4, ease: "power2.out" }, B(37));

// ---------------------------------------------------------------- 20.3 → 29.8: the browser, 192.168.1.1
const T2 = B(41);
to("#label", { x: -220, duration: 0.3, ease: "power4.in" }, T2 - 0.3);
to("#label", { opacity: 0, duration: 0.24, ease: "power2.in" }, T2 - 0.24);
set("#label", { autoAlpha: 0 }, T2);
enter("#phone", T2, 180);
swapHead("h7", "h8", T2);
// The address typed letter by letter on a big bar over the phone, the Go key, then the page.
const URL = "192.168.1.1";
f.html.push(`      <div id="urlbar" style="position:absolute;left:110px;right:110px;top:1060px;height:150px;border-radius:75px;background:#1b2622;
        box-shadow:0 0 0 3px ${C.green},0 40px 90px rgba(0,0,0,0.6);display:flex;align-items:center;padding:0 54px;gap:26px;opacity:0;visibility:hidden">
        <svg width="54" height="54" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7" stroke="${C.green}" stroke-width="2.6" fill="none"/><path d="M15.5 15.5 L21 21" stroke="${C.green}" stroke-width="2.6" stroke-linecap="round"/></svg>
        <span id="urlt" class="mono" style="font-size:72px;font-weight:600;color:${C.ink}"></span><span style="display:inline-block;width:6px;height:70px;background:${C.green}"></span></div>`);
const TYPE0 = B(48);
set("#urlbar", { autoAlpha: 1, y: 60 }, TYPE0 - 0.6);
to("#urlbar", { y: 0, duration: 0.35, ease: "power4.out" }, TYPE0 - 0.6);
swapHead("h8", "h9", TYPE0 - 0.6);
for (let k = 1; k <= URL.length; k++) {
  set("#urlt", { textContent: URL.slice(0, k) }, TYPE0 + (k - 1) * 0.13);
  if (k % 2) sfx("click", TYPE0 + (k - 1) * 0.13, 0.18);
}
const GO = r3(TYPE0 + URL.length * 0.13 + 0.45);
to("#urlbar", { scale: 0.94, duration: 0.08, ease: "power2.in" }, GO);
to("#urlbar", { scale: 1, duration: 0.18, ease: "back.out(1.6)" }, GO + 0.08);
tap(GO);
to("#urlbar", { y: -120, opacity: 0, duration: 0.3, ease: "power4.in" }, GO + 0.2);
set("#urlbar", { autoAlpha: 0 }, GO + 0.5);
shot("p1", "b_page", GO + 0.3, BREAK, 0.0);
swapHead("h9", "h10", GO + 0.9);
push(GO + 1.6, 0.85, 1.6, 0.5, 0.2, 1150);

// ---------------------------------------------------------------- 29.8 → 39.0: the breakdown, log in
release(BREAK - 0.5, 0.45);
swapShot("p1", "p2", BREAK);
shot("p2", "b_user", BREAK, BACK, 0.8);
swapHead("h10", "h11", BREAK);
push(BREAK + 0.3, 0.8, 1.45, 0.5, 0.17, 1000);
swapHead("h11", "h12", BREAK + 4.6);
release(BACK - 0.6, 0.5);

// ---------------------------------------------------------------- 39.0 → 45.0: inside the box's page (computer)
leave("#phone", BACK, -180);
enter("#win", BACK, 180);
winShot("w1", "box_topo", BACK, B(76), 0, 1);
winShot("w2", "box_tables", B(76), K1, 0, 0.9);
swapWin("w1", "w2", B(76));
swapHead("h12", "h13", BACK);
sfx("whoosh", BACK, 0.25);
swapHead("h13", "h14", B(76));

// ---------------------------------------------------------------- 45.0 → 57.0: the same two lines in Kergui
leave("#win", K1, -180);
set("#p2", { autoAlpha: 0 }, K1);
enter("#phone", K1, 180);
shot("k1", "c01_form", K1, B(87), 0.9);
shot("k2", "c01_form2", B(87), K2, 0.0);
swapShot("k1", "k2", B(87));
swapHead("h14", "h15", K1);
push(K1 + 0.4, 1.0, 1.35, 0.5, 0.25, 1050);
release(K2 - 0.6, 0.5);
swapShot("k2", "k3", K2);
shot("k3", "c01_list", K2, FIN, 2.5);
swapHead("h15", "h16", K2);

// ---------------------------------------------------------------- 57.0: end card (arrival)
leave("#phone", FIN, -180);
wordsOut("h16", FIN);
f.html.push(`      <div id="endc" data-hold style="position:absolute;left:0;right:0;top:330px;display:flex;flex-direction:column;align-items:center;opacity:0;visibility:hidden">
        ${f.LOGO("lg2", 280)}
        <div class="word" style="font-size:66px;margin-top:6px">KERGUI</div>
        <div style="margin-top:60px;text-align:center;font:700 84px/1.05 'Chakra Petch',sans-serif">Votre box,<br>en <span style="font-style:italic;color:${C.green}">français.</span></div>
        <div id="epill" class="pill" style="margin-top:70px">Gratuit · kergui.click</div>
        <div id="eqr" style="margin-top:64px;display:flex;align-items:center;gap:34px">
          <img src="assets/img/qr.svg" style="width:220px;height:220px;border-radius:18px;border:10px solid ${C.ink}" />
          <div style="font:600 34px/1.3 'JetBrains Mono',monospace;color:${C.ink2}">Scannez<br>pour<br>télécharger</div>
        </div>
      </div>`);
set("#endc", { autoAlpha: 1, scale: 1.16, transformOrigin: "50% 40%" }, FIN);
to("#endc", { scale: 1, duration: 0.7, ease: "power4.out" }, FIN);
f.drawLogo("lg2", FIN + 0.1, 0.14);
sfx("whoosh", FIN, 0.3);
for (const [sel, at] of [["#epill", B(103)], ["#eqr", B(105)]]) {
  set(sel, { opacity: 0, y: 40 }, 0);
  set(sel, { opacity: 1 }, at);
  to(sel, { y: 0, duration: 0.3, ease: "power4.out" }, at);
  sfx("pop", at, 0.35);
}

f.write(`
      .photo { position: absolute; border-radius: 34px; overflow: hidden; background: #0f1714;
        box-shadow: 0 0 0 2px #2b3d36, 0 60px 120px rgba(0,0,0,0.6); }
      .photo video, .photo img { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }
      .hl { position: absolute; border-radius: 12px; border: 5px solid ${C.green}; box-shadow: 0 0 0 4000px rgba(5,14,11,0.0), 0 0 30px rgba(111,216,174,0.55); }
      .hl.bad { border-color: #ff8a7a; box-shadow: 0 0 30px rgba(255,138,122,0.5); }
      .tag { position: absolute; width: 46px; height: 46px; border-radius: 23px; display: flex; align-items: center; justify-content: center;
        font: 700 30px "Chakra Petch", sans-serif; color: #fff; background: #e0533f; }`);
