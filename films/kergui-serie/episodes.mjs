// The shorter Kergui episodes, described as scenes on a beat grid (see serie.mjs). Clips come from clips.mjs.
//   node episodes.mjs ep02     (one episode)      node episodes.mjs all
// Track choices: each episode starts on a measured section of its track (beat index `start` of montage/log/<t>.json).
import { episode } from "./serie.mjs";

const FREE = { line: "Gratuit pour<br><span style=\"font-style:italic;color:#6fd8ae\">commencer.</span>" };

export const EPISODES = {
  // 1 · Installer l'app et connecter sa box (TRAKELLA slowed, 73.8 BPM; from the build at 13.5 s, drop on beat 16)
  ep01: { track: "trak", start: 15, scenes: [
    { beats: 8, clip: "c01_steps", from: 1.0, heads: [[0, "Installer Kergui : / *trois étapes.", "ÉPISODE 1"]] },
    { beats: 8, clip: "c01_welcome", from: 1.0, heads: [[0, "Ouvrez l'app, / *Connecter_ma_box.", "ÉTAPE 1"]], push: [3, 3, 1.3, 0.5, 0.78, 1250], taps: [11.8] },
    { beats: 4, clip: "c01_form", from: 0.3, heads: [[0, "Sur le Wi-Fi / de la *maison.", "ÉTAPE 2"]] },
    { beats: 6, clip: "c01_form2", from: 0.0, heads: [[0, "Identifiant et mot de passe : / *sous_la_box.", "ÉTAPE 2", "s"]], push: [1, 3, 1.35, 0.5, 0.28, 1050], taps: [3.6] },
    { beats: 10, clip: "c01_cert", from: 0.0, heads: [[0, "« Faire *confiance » : / une seule fois.", "ÉTAPE 3", "s"], [6, "C'est la carte / d'identité de la *box.", "ÉTAPE 3", "s"]], push: [1, 3, 1.2, 0.5, 0.42, 1150], taps: [16.2] },
    { beats: 8, clip: "c01_list", from: 2.5, heads: [[0, "Vos appareils / *apparaissent.", "C'EST FAIT"], [4, "Le mot de passe reste / dans votre *téléphone.", "C'EST FAIT", "s"]] },
  ], end: FREE },

  // 2 · Voir qui est sur mon Wi-Fi (Action Drums, 117.5 BPM; from 25 s, the big section from 33 s)
  ep02: { track: "drums", start: 43, scenes: [
    { beats: 8, clip: "c02_list", from: 0.5, heads: [[0, "Qui est sur / votre *Wi-Fi ?", "ÉPISODE 2"]] },
    { beats: 8, clip: "c02_list", from: 4.5, heads: [[0, "Connectés, bloqués, / *nouveaux.", "EN UNE LIGNE"]], push: [1, 3, 1.5, 0.5, 0.115, 900] },
    { beats: 12, clip: "c02_search", from: 0.5, heads: [[0, "Cherchez / un *appareil.", "RECHERCHER"]], push: [2, 3, 1.35, 0.5, 0.2, 1000] },
    { beats: 8, clip: "c02_detail", from: 0.0, rate: 1.0, heads: [[0, "Touchez-le : / sa *fiche.", "RENOMMER"]] },
    { beats: 12, clip: "c02_detail", from: 7.4, rate: 1.2, heads: [[0, "Donnez-lui / un *nom.", "RENOMMER"], [7, "« PC du bureau » : / c'est plus *clair.", "RENOMMER", "s"]], push: [0, 3, 1.35, 0.5, 0.5, 1150] },
    { beats: 12, clip: "c02_list2", from: 0.0, heads: [[0, "Le nom *reste, / même quand il revient.", "", "s"], [6, "Un appareil inconnu ? / Il n'a rien à faire *là.", "", "s"]], push: [1, 4, 1.45, 0.5, 0.69, 1100] },
  ], end: FREE },

  // 3 · Bloquer un appareil (SAX, 103.4 BPM; from the kick at 14 s)
  ep03: { track: "sax", start: 23, scenes: [
    { beats: 8, clip: "app_block1", from: 0.0, heads: [[0, "Un appareil / *inconnu ?", "ÉPISODE 3"]], taps: [1.8] },
    { beats: 8, clip: "app_block1", from: 1.6, heads: [[0, "Touchez / *Bloquer.", "BLOQUER"]], push: [0, 2, 1.3, 0.5, 0.42, 1150] },
    { beats: 8, clip: "app_block2", from: 0.0, heads: [[0, "Kergui demande à la box, / puis *vérifie.", "BLOQUER", "s"]], taps: [1.2] },
    { beats: 8, clip: "app_block2", from: 3.6, heads: [[0, "*Bloqué : / plus d'Internet pour lui.", "", "s"]], push: [1, 2, 1.3, 0.5, 0.86, 1250] },
    { beats: 10, clip: "c03_tab", from: 0.0, heads: [[0, "Il passe dans / l'onglet *Bloqués.", ""]], push: [3, 3, 1.4, 0.5, 0.3, 1000] },
    { beats: 8, clip: "app_block2", from: 5.6, heads: [[0, "Une erreur ? / *Débloquer.", "TOUJOURS GRATUIT"]], push: [0, 2, 1.3, 0.5, 0.86, 1250] },
    { beats: 8, clip: "c03_free", from: 2.0, heads: [[0, "Bloquer fait partie / du pass *Basic.", "", "s"]], taps: [3.6] },
  ], end: { line: "Décidez qui<br>entre <span style=\"font-style:italic;color:#6fd8ae\">chez vous.</span>", prices: [["Basic", "650 F", true]], note: "Débloquer reste toujours gratuit." } },

  // 4 · Un inconnu arrive : l'alerte (Chill Hop, 95.7 BPM; from the bass return at 59 s, groove at 69.8 s)
  ep04: { track: "chill", start: 89, scenes: [
    { beats: 8, clip: "app_alert", from: 0.0, heads: [[0, "Un inconnu / sur votre *Wi-Fi ?", "ÉPISODE 4"]], push: [2, 1, 1.32, 0.5, 0.09, 830], sounds: [[1.1, "notif"]] },
    { beats: 8, clip: "c04_toggle1", from: 1.0, rate: 1.3, heads: [[0, "Activez / *l'alerte.", "RÉGLAGES"]], push: [2, 3, 1.3, 0.5, 0.33, 1100] },
    { beats: 8, clip: "c04_toggle1", from: 8.2, heads: [[0, "Autorisez les / *notifications.", "RÉGLAGES"]] },
    { beats: 8, clip: "c04_notifs", from: 0.5, rate: 1.5, heads: [[0, "Kergui vous / *prévient.", ""]] },
    { beats: 8, clip: "c04_notifs", from: 15.0, heads: [[0, "Vous le connaissez ? / *Approuvez.", "", "s"]], push: [0, 2, 1.3, 0.5, 0.75, 1200] },
    { beats: 8, clip: "c04_wa1", from: 0.0, heads: [[0, "Encore plus simple : / *WhatsApp.", "AVEC KERGUI MAX", "s"]], push: [3, 2, 1.3, 0.5, 0.24, 1050], taps: [16.0] },
    { beats: 8, clip: "c04_wa2", from: 2.0, rate: 1.5, heads: [[0, "Envoyez le message / *prérempli.", "AVEC KERGUI MAX", "s"]] },
    { beats: 8, clip: "c04_wa3", from: 0.0, heads: [[0, "*C'est_fait.", "AVEC KERGUI MAX"]], push: [1, 3, 1.4, 0.5, 0.82, 1150] },
    { beats: 8, clip: "c04_wa4", from: 0.5, heads: [[0, "L'alerte arrive / sur *WhatsApp.", "", "s"], [4, "Répondez « 1 » : / c'est *bloqué.", "", "s"]] },
  ], end: { line: "Plus rien<br>à <span style=\"font-style:italic;color:#6fd8ae\">surveiller.</span>", prices: [["Max", "2 000 F", true]], note: "L'alerte dans l'app est gratuite." } },

  // 6 · Qui consomme ma connexion ? (PUB BEAT, 99.4 BPM; from the beat back at 48 s)
  ep06: { track: "pub", start: 71, scenes: [
    { beats: 8, clip: "c06_conso", from: 2.0, heads: [[0, "Votre connexion / est *lente ?", "ÉPISODE 6"]] },
    { beats: 8, clip: "c06_conso", from: 6.0, heads: [[0, "Ouvrez l'onglet / *Conso.", ""]], push: [0, 3, 1.4, 0.5, 0.29, 950] },
    { beats: 8, clip: "c06_conso", from: 12.0, heads: [[0, "Qui consomme / le *plus.", ""]], push: [0, 3, 1.3, 0.75, 0.45, 1100] },
    { beats: 8, clip: "c06_month", from: 0.0, rate: 1.4, heads: [[0, "Remontez les / *mois.", "AVEC KERGUI MAX"]], push: [0, 2, 1.4, 0.5, 0.21, 950] },
    { beats: 8, clip: "c06_detail", from: 1.3, heads: [[0, "Chaque appareil, / sur *6_mois.", "AVEC KERGUI MAX"]], push: [1, 3, 1.4, 0.6, 0.27, 1050] },
  ], end: { line: "La conso du mois :<br><span style=\"font-style:italic;color:#6fd8ae\">gratuite.</span>", prices: [["Max", "2 000 F", true]], note: "L'historique avec Kergui Max." }, endBeats: 14 },

  // 7 · Mes réseaux Wi-Fi et leur mot de passe (SAX, from the drop at 73 s)
  ep07: { track: "sax", start: 125, scenes: [
    { beats: 8, clip: "c07_wifi", from: 0.0, heads: [[0, "Le mot de passe / a trop *circulé ?", "ÉPISODE 7"]] },
    { beats: 8, clip: "c07_wifi", from: 3.5, heads: [[0, "Tous les réseaux / de votre *box.", "ONGLET WI-FI"]] },
    { beats: 8, clip: "c07_pwd", from: 2.0, heads: [[0, "« Changer le / *mot_de_passe »", "ONGLET WI-FI"]], push: [0, 3, 1.4, 0.5, 0.25, 1000] },
    { beats: 8, clip: "c07_pwd2", from: 0.0, heads: [[0, "Le nouveau, / puis *Enregistrer.", "ONGLET WI-FI"]], push: [0, 3, 1.4, 0.5, 0.25, 1000], taps: [3.6] },
    { beats: 8, clip: "c07_pwd2", from: 4.2, heads: [[0, "C'est sur la box. / Sans *technicien.", "", "s"]] },
  ], end: { line: "Votre Wi-Fi,<br>vos <span style=\"font-style:italic;color:#6fd8ae\">règles.</span>", prices: [["Max", "2 000 F", true]] }, endBeats: 14 },

  // 8 · Créer son compte avec WhatsApp (Action Drums, from the big section at 66 s)
  ep08: { track: "drums", start: 125, scenes: [
    { beats: 8, clip: "c08_list", from: 6.6, heads: [[0, "Votre compte : / votre *WhatsApp.", "ÉPISODE 8"]], taps: [7.4] },
    { beats: 12, clip: "c08_compte", from: 0.5, heads: [[0, "Réglages → *Compte.", ""], [6, "Pas d'e-mail, / pas de *mot_de_passe.", "", "s"]], push: [2, 3, 1.35, 0.5, 0.16, 1000] },
    { beats: 12, clip: "c08_number", from: 3.0, heads: [[0, "Votre numéro / *WhatsApp.", ""]], push: [3, 3, 1.35, 0.5, 0.26, 1000] },
    { beats: 12, clip: "c08_code", from: 2.0, heads: [[0, "Le code arrive / sur *WhatsApp.", ""], [6, "Recopiez-le : / c'est *fait.", ""]], push: [1, 3, 1.35, 0.5, 0.26, 1000] },
    { beats: 12, clip: "c08_max", from: 0.0, heads: [[0, "Le compte porte / votre *pass.", "", ""], [6, "Nouveau téléphone ? / Même *numéro.", "", "s"]], push: [1, 3, 1.4, 0.5, 0.13, 900] },
  ], end: FREE, endBeats: 16 },

  // 12 · Sauvegarde et changement de téléphone (TRAKELLA, from the beat back at 66 s)
  ep12: { track: "trak", start: 79, scenes: [
    { beats: 6, clip: "c12_reglages", from: 0.0, heads: [[0, "Vos noms, vos réglages : / *sauvegardés.", "ÉPISODE 12", "s"]] },
    { beats: 6, clip: "c12_reglages", from: 6.0, heads: [[0, "Tout seul, / *automatiquement.", "RÉGLAGES"]], push: [0, 3, 1.35, 0.5, 0.45, 1150] },
    { beats: 6, clip: "c12_backup", from: 1.0, heads: [[0, "Ou un fichier / à *garder.", "RÉGLAGES"]], push: [0, 3, 1.35, 0.5, 0.6, 1150] },
    { beats: 6, clip: "c12_backup", from: 5.0, heads: [[0, "Nouveau téléphone ? / *Importez-le.", "", "s"]] },
    { beats: 8, clip: "c12_lost", from: 0.0, heads: [[0, "Téléphone *perdu ?", ""], [4, "Le mot de passe de la box / rend le *foyer.", "", "s"]], push: [1, 3, 1.3, 0.5, 0.25, 1050] },
  ], end: FREE, endBeats: 10 },

  // 13 · Pourquoi Kergui (récap; Inspiring Cinematic, from beat 28 so the drop lands on the second cut)
  ep13: { track: "cine", start: 28, scenes: [
    { beats: 4, clip: "app_list", from: 1.0, heads: [[0, "Voir qui est / *connecté.", "POURQUOI KERGUI"]] },
    { beats: 4, clip: "app_block2", from: 0.6, heads: [[0, "Bloquer d'une / *touche.", "POURQUOI KERGUI"]], taps: [1.2] },
    { beats: 4, clip: "app_alert", from: 0.6, heads: [[0, "Être *prévenu.", "POURQUOI KERGUI"]], sounds: [[1.1, "notif"]] },
    { beats: 4, clip: "c04_wa3", from: 0.5, heads: [[0, "Même sur / *WhatsApp.", "POURQUOI KERGUI"]] },
    { beats: 4, clip: "c06_conso", from: 4.0, heads: [[0, "Savoir qui / *consomme.", "POURQUOI KERGUI"]] },
    { beats: 4, clip: "c07_wifi", from: 0.5, heads: [[0, "Gérer son / *Wi-Fi.", "POURQUOI KERGUI"]] },
    { beats: 4, clip: "c12_reglages", from: 4.0, heads: [[0, "Tout est / *sauvegardé.", "POURQUOI KERGUI"]] },
    { beats: 8, big: [["Sans technicien, / en *français.", "m", 700], ["Depuis votre téléphone.", "sm", 1060]] },
  ], end: { line: "Reprenez la main<br>sur votre <span style=\"font-style:italic;color:#6fd8ae\">Wi-Fi.</span>" }, endBeats: 12 },
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const which = process.argv[2] === "all" ? Object.keys(EPISODES) : process.argv.slice(2);
  for (const id of which) {
    const r = episode({ name: `kergui-${id}`, ...EPISODES[id] });
    console.log(id, "end", r.END, "music from", r.MO);
  }
}
