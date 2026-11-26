// Episode 9 — « Essayer Kergui Max gratuitement pendant 7 jours » (9:16, ~100 s, music only).
// Script: ~/Vidéos/kergui/plan-serie.md §9 (version tournée). Shots: the customer's path on kergui.click in Brave
// (account by WhatsApp code, free trial asked), then the app at home (box connected, account, Max for 7 days).
// Track: « Event Presentation Music / Chill Hop » (MUSIC4VIDEO, royalty free), 95.7 BPM, measured: the groove enters
// at 9.13 s, a breakdown from 50.4 s (bass back at 59.0 s), the full groove again at 69.77 s, sections every 16 beats
// (79.8, 89.8 s). The web part fills the first groove, the breakdown is the chapter « now, at home », Max lands on
// the 79.8 s section, the prices on the next one. Ordinary seams go LEFT; the Max reveal is a Z push.
//   node ep09.mjs   writes work/kergui-ep09/05-compose/9x16/index.html
import { join } from "node:path";
import { C, MEDIA, makeFilm } from "./lib.mjs";

const P = 0.6274; // one beat
const HIT = 9.13, BREAK = 50.4, BASS = 59.0, GROOVE = 69.77, MAX = 79.8, PRICES = 89.8;
const END = 100.4;
const f = makeFilm({
  name: "kergui-ep09", end: END,
  music: { file: join(MEDIA, "../musique/ROYALTY FREE Event Presentation Music ⧸ Chill Hop Instrumental Music Royalty Free by MUSIC4VIDEO [Op_fUZf_KQc].mp3"),
    duration: END, volume: 0.9, fadeOut: 2.6 },
});
const { set, to, sfx, head, big, swapHead, wordsOut, wordsIn, shot, swapShot, enter, leave, push, release } = f;
const tap = (at) => sfx("click", at, 0.45);

// ---------------------------------------------------------------- headlines
head("h1", "Essayez / Kergui *Max.", "KERGUI.CLICK");
head("h2", "7 jours, / *sans_payer.", "KERGUI.CLICK");
head("h3", "Bloquer un / *inconnu.", "AVEC KERGUI MAX");
head("h4", "Couper / *Internet.", "AVEC KERGUI MAX");
head("h5", "Bloquer depuis / *WhatsApp.", "AVEC KERGUI MAX");
head("h6", "Touchez / « *Se_connecter ».", "ÉTAPE 1 · SUR KERGUI.CLICK");
head("h7", "Votre numéro / *WhatsApp.", "ÉTAPE 1 · SUR KERGUI.CLICK");
head("h8", "Pas d'e-mail. / Pas de *mot_de_passe.", "ÉTAPE 1 · SUR KERGUI.CLICK", "s");
head("h9", "Le code arrive / sur *WhatsApp.", "ÉTAPE 2");
head("h10", "Recopiez-le…", "ÉTAPE 2");
head("h11", "Compte *créé.", "ÉTAPE 2");
head("h12", "« Demander / l'essai *gratuit »", "ÉTAPE 3");
head("h13", "Confirmé sur / *WhatsApp.", "ÉTAPE 3");
big("k1", "Maintenant, / *chez_vous.", 760);
big("k2", "Sur le Wi-Fi / de la maison.", 1080, "sm");
head("h14", "Ouvrez / l'app *Kergui.", "ÉTAPE 4 · DANS L'APP");
head("h15", "Connectez / votre *box.", "ÉTAPE 4 · DANS L'APP");
head("h16", "« Faire *confiance » : / une seule fois.", "ÉTAPE 4 · DANS L'APP", "s");
head("h17", "Vos appareils / sont *là.");
head("h18", "Réglages → *Compte.", "ÉTAPE 5");
head("h19", "Le même numéro / *WhatsApp.", "ÉTAPE 5");
head("h20", "Encore un code…", "ÉTAPE 5");
head("h21", "*Validé.", "ÉTAPE 5");
head("h22", "Vous êtes en / Kergui *Max.", "C'EST FAIT");
head("h23", "Pour 7 jours, / jusqu'au *3_décembre.", "C'EST FAIT", "s");
head("h24", "11 fonctions sur 11 : / tout est *ouvert.", "C'EST FAIT", "s");

// ---------------------------------------------------------------- 0 → 9.13: the hook, on the landing page
for (const s of f.heads.h1) set(s, { opacity: 1 }, 0);
set("#phone", { autoAlpha: 1 }, 0);
shot("s1", "web_hero", 0, HIT, 0);
swapHead("h1", "h2", 5.108);

// ---------------------------------------------------------------- 9.13 → 21.68: what Max opens
const T2 = HIT + 8 * P, T3 = HIT + 12 * P, T4 = HIT + 20 * P;
swapShot("s1", "s2", HIT);
shot("s2", "web_alert", HIT, T2, 0.4);
swapHead("h2", "h3", HIT);
swapShot("s2", "s3", T2);
shot("s3", "web_couper", T2, T3, 0);
swapHead("h3", "h4", T2);
swapShot("s3", "s4", T3);
shot("s4", "web_repondez", T3, T4, 0);
swapHead("h4", "h5", T3);

// ---------------------------------------------------------------- 21.68 → 50.4: account and trial on kergui.click
const T5 = T4 + 5 * P, T6 = T5 + 10 * P, T7 = T6 + 8 * P, T8 = T7 + 10 * P;
swapShot("s4", "s5", T4);
shot("s5", "web_login", T4, T5, 1.8);
swapHead("h5", "h6", T4);
tap(T4 + (4.5 - 1.8));

swapShot("s5", "s6", T5);
shot("s6", "web_number", T5, T6, 1.75);
swapHead("h6", "h7", T5);
swapHead("h7", "h8", T5 + 5 * P);
tap(T5 + (7.5 - 1.75));

swapShot("s6", "s7", T6);
shot("s7", "web_code_wa", T6, T7, 0.3);
swapHead("h8", "h9", T6);
const WA1 = T6 + (1.4 - 0.3);
sfx("notif", WA1, 0.45);
push(WA1, 0.55, 1.3, 0.5, 0.09, 830, "power3.out");
release(T7 - 0.75, 0.6);

swapShot("s7", "s8", T7);
shot("s8", "web_code_in", T7, T8, 1.2, 1.2);
swapHead("h9", "h10", T7);
tap(T7 + (6.4 - 1.2) / 1.2);
swapHead("h10", "h11", T7 + (8.2 - 1.2) / 1.2);

swapShot("s8", "s9", T8);
shot("s9", "web_trial", T8, BREAK, 2.0);
swapHead("h11", "h12", T8 + 2 * P);
push(T8 + 0.6, 1.0, 1.18, 0.5, 0.62, 1180);
const ASK = T8 + (6.5 - 2.0), PENDING = T8 + (7.5 - 2.0);
tap(ASK);
release(ASK - 0.05, 0.5);
swapHead("h12", "h13", PENDING);
sfx("notif", PENDING, 0.45);
push(PENDING + 0.1, 0.5, 1.28, 0.5, 0.08, 830, "power3.out");

// ---------------------------------------------------------------- 50.4 → 59.0: the breakdown, « now, at home »
leave("#phone", BREAK, -180);
set("#cam", { scale: 1, x: 0, y: 0 }, BREAK + 0.02);
wordsOut("h13", BREAK);
wordsIn("k1", BREAK);
sfx("whoosh", BREAK, 0.25);
wordsIn("k2", BREAK + 4 * P, "y", 120);
const HOME = BREAK + 8 * P;
wordsOut("k1", HOME);
wordsOut("k2", HOME);
enter("#phone", HOME, 180);
shot("s10", "app_welcome", HOME, BASS, 2.0);
wordsIn("h14", HOME);
sfx("whoosh", HOME, 0.25);

// ---------------------------------------------------------------- 59.0 → 69.77: connect the box
swapShot("s10", "s11", BASS);
// The phone blanks its screen while the password is typed (source 22.9–24.9 s): a jump cut over it.
const JUMP = BASS + 1.65;
shot("s11", "app_connect", BASS, JUMP, 0);
shot("s11b", "app_connect", JUMP, BASS + 7.5, 2.75);
const AT = (local) => JUMP + (local - 2.75);
swapHead("h14", "h15", BASS);
tap(AT(3.75));
const CERT = AT(4.25);
swapHead("h15", "h16", CERT);
push(CERT + 0.1, 0.8, 1.2, 0.5, 0.33, 1150);
tap(AT(7.5));
release(AT(7.5) + 0.05, 0.5);
const LIST = BASS + 7.5;
swapShot("s11b", "s12", LIST);
shot("s12", "app_list9", LIST, GROOVE, 0.6);
swapHead("h16", "h17", LIST);

// ---------------------------------------------------------------- 69.77 → 79.8: the same WhatsApp account in the app
const T9 = GROOVE + 8 * P;
swapShot("s12", "s13", GROOVE);
shot("s13", "app_compte", GROOVE, T9, 0.3, 1.9);
swapHead("h17", "h18", GROOVE);
tap(GROOVE + (2.5 - 0.3) / 1.9);
tap(GROOVE + (4.75 - 0.3) / 1.9);
swapHead("h18", "h19", GROOVE + (5.0 - 0.3) / 1.9);

swapShot("s13", "s14", T9);
shot("s14", "app_code", T9, MAX, 2.0);
swapHead("h19", "h20", T9);
const VALID = T9 + (4.33 - 2.0);
tap(VALID);
swapHead("h20", "h21", VALID + 0.6);
// 0.4 s of stillness, then Max.

// ---------------------------------------------------------------- 79.8: Max (Z push into the card)
const FEAT = MAX + 8 * P;
shot("s15", "app_max", MAX, FEAT, 0);
swapHead("h21", "h22", MAX, true);
to("#cam", { scale: 1.08, duration: 0.3, ease: "power4.in" }, MAX - 0.3);
push(MAX, 0.9, 1.5, 0.5, 0.19, 900, "power4.out");
sfx("hit", MAX, 0.45);
sfx("whoosh", MAX, 0.2);
swapHead("h22", "h23", MAX + 4 * P);
release(FEAT - 0.7, 0.6);

swapShot("s15", "s16", FEAT);
shot("s16", "app_feat", FEAT, PRICES, 0.5);
swapHead("h23", "h24", FEAT);
push(FEAT + 0.5, 1.2, 1.25, 0.5, 0.1, 880);

// ---------------------------------------------------------------- 89.8: after the trial (end card, arrival)
leave("#phone", PRICES, -180);
wordsOut("h24", PRICES);
f.html.push(`      <div id="endc" data-hold style="position:absolute;left:0;right:0;top:230px;display:flex;flex-direction:column;align-items:center;opacity:0;visibility:hidden">
        ${f.LOGO("lg2", 230)}
        <div id="ek" class="mono" style="margin-top:40px;font-weight:600;font-size:32px;letter-spacing:0.08em;color:${C.green}">[ APRÈS L'ESSAI ]</div>
        <div id="et" style="margin-top:20px;text-align:center;font:700 80px/1.05 'Chakra Petch',sans-serif">Gardez ce qui<br>vous <span style="font-style:italic;color:${C.green}">plaît.</span></div>
        <div style="margin-top:60px;display:flex;gap:30px">
          <div id="pb" class="price"><span class="pn">Basic</span><span class="pv">650 F</span><span class="pu">par mois</span></div>
          <div id="pm" class="price hi"><span class="pn">Max</span><span class="pv">2 000 F</span><span class="pu">par mois</span></div>
        </div>
        <div id="ep" style="margin-top:56px;text-align:center;font:600 40px/1.35 'Chakra Petch',sans-serif;color:${C.ink2}">Wave ou Orange Money.<br>Sans abonnement : rien n'est<br>prélevé tout seul.</div>
        <div id="ef" class="mono" style="margin-top:22px;font-size:30px;color:${C.muted}">+ frais de paiement</div>
        <div id="epill" class="pill" style="margin-top:60px">kergui.click</div>
      </div>`);
set("#endc", { autoAlpha: 1, scale: 1.16, transformOrigin: "50% 30%" }, PRICES);
to("#endc", { scale: 1, duration: 0.7, ease: "power4.out" }, PRICES);
f.drawLogo("lg2", PRICES + 0.1, 0.14);
sfx("whoosh", PRICES, 0.3);
const reveal = (sel, at, dy = 50) => {
  set(sel, { opacity: 0, y: dy }, 0);
  set(sel, { opacity: 1 }, at);
  to(sel, { y: 0, duration: 0.32, ease: "power4.out" }, at);
};
reveal("#pb", PRICES + 4 * P);
sfx("pop", PRICES + 4 * P, 0.3);
reveal("#pm", PRICES + 5 * P);
sfx("pop", PRICES + 5 * P, 0.3);
reveal("#ep", PRICES + 8 * P);
reveal("#ef", PRICES + 9 * P, 20);
reveal("#epill", PRICES + 12 * P);
sfx("pop", PRICES + 12 * P, 0.35);

f.write(`
      .price { width: 400px; padding: 30px 0 34px; border-radius: 22px; border: 2px solid ${C.lineHi}; background: rgba(16,32,26,0.9);
        display: flex; flex-direction: column; align-items: center; gap: 6px; }
      .price.hi { border-color: ${C.green}; box-shadow: 0 0 60px rgba(111,216,174,0.18); }
      .price .pn { font: 600 34px "JetBrains Mono", monospace; letter-spacing: 0.06em; color: ${C.green}; }
      .price .pv { font: 700 84px/1 "Chakra Petch", sans-serif; color: ${C.ink}; }
      .price .pu { font: 600 30px "Chakra Petch", sans-serif; color: ${C.muted}; }`);
