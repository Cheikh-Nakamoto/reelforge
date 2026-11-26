// Kergui tutorial series: the shots the storyboards use, cut from the raw takes in ~/Vidéos/kergui/rec.
// Each clip: trimmed, colour tags fixed (scrcpy writes ycgco/log316, which stops every ffmpeg filter), private
// details blurred (family device names and MACs, phone number, box serial), sped up when asked, 30 fps, h264.
//   node clips.mjs            build the missing clips into $MEDIA/clips (default ~/Vidéos/kergui/montage/clips)
//   node clips.mjs --force    rebuild them all
//   node clips.mjs --check    one QA sheet per clip, 4 frames a second, into $MEDIA/clips/check
// Box coordinates are in source pixels (phone 1080×2400, box web page 1280×800 before its crop); `at` is a window in
// seconds from the clip's own start, at source speed.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const REC = process.env.REC ?? join(homedir(), "Vidéos/kergui/rec");
const MEDIA = process.env.MEDIA ?? join(homedir(), "Vidéos/kergui/montage");
const OUT = join(MEDIA, "clips");
const P = "ep09v2-parcours-client.mp4", A = "ep09v2-app.mp4", BOX = "web-ep00/ep00-interface-box.webm";

// The phone lists: every row (icon kept, name and MAC blurred) down to the tab bar.
const ROWS = [200, 760, 880, 1440];
const E1 = "ep01-connecter.mp4";
const BOXVID = "video de la box fibre f6600P pour les identifiant de base .mp4";
// When « Enregistrer » renames zone01-HP-EliteBook… to « PC du bureau » (its old name stays blurred until then).
const RENAMED = 150.35;
// The box page without the operator's logo and title (Kergui is independent of the operator).
const BOXCROP = [960, 645, 160, 115];

export const CLIPS = {
  // ---- introduction (episode 0)
  box_login: { src: BOX, from: 1.0, to: 7.6, crop: BOXCROP },
  box_warn: { src: BOX, from: 8.2, to: 12.8, crop: BOXCROP },
  box_topo: { src: BOX, from: 14.0, to: 17.6, crop: BOXCROP, blur: [[250, 300, 710, 180], [355, 555, 210, 45]] },
  box_tables: { src: BOX, from: 18.2, to: 23.2, crop: BOXCROP },
  app_list: { src: "ep01-connecter.mp4", from: 57.0, to: 64.0, blur: [ROWS] },
  app_alert: { src: "ep04b-arrivee.mp4", from: 50.2, to: 56.0, blur: [ROWS] },
  app_block1: { src: "ep03-bloquer.mp4", from: 13.0, to: 18.8, blur: [[60, 345, 580, 80]] },
  app_block2: { src: "ep03-bloquer.mp4", from: 31.0, to: 40.2, blur: [[60, 345, 580, 80]] },
  app_conso: { src: "ep06-conso.mp4", from: 8.0, to: 16.0,
    blur: [0, 1, 2, 3, 4, 5].map((k) => [40, 982 + 233 * k - 48, 740, 96]) },
  // ---- episode 9: the free 7-day Max trial
  web_hero: { src: P, from: 67.2, to: 77.0 },
  web_alert: { src: P, from: 78.5, to: 86.5 },
  web_couper: { src: P, from: 100.5, to: 105.5 },
  web_repondez: { src: P, from: 110.5, to: 116.0 },
  web_login: { src: P, from: 143.5, to: 149.0 },
  web_number: { src: P, from: 157.5, to: 165.55,
    blur: [{ box: [80, 720, 930, 200], at: [0, 8.1] }, { box: [80, 1330, 930, 150], at: [7.0, 8.3] },
      { box: [0, 1230, 620, 110], at: [0.8, 1.9] }, { box: [80, 480, 920, 140], at: [7.9, 9] }] },
  web_code_wa: { src: P, from: 166.6, to: 173.6, blur: [[80, 530, 900, 95], { box: [80, 480, 920, 800], at: [0, 0.3] }] },
  web_code_in: { src: P, from: 211.8, to: 220.8,
    blur: [{ box: [80, 1130, 900, 95], at: [0, 1.5] }, { box: [80, 480, 920, 800], at: [0.95, 1.6] }, { box: [80, 530, 900, 95], at: [0.9, 6.4] }, { box: [80, 1130, 900, 95], at: [5.8, 9.5] }] },
  web_trial: { src: P, from: 227.5, to: 239.2 },
  app_welcome: { src: A, from: 6.0, to: 19.6 },
  app_connect: { src: A, from: 19.5, to: 38.0, speed: 2 },
  app_list9: { src: A, from: 44.5, to: 50.5, blur: [[190, 740, 890, 1480]] },
  app_compte: { src: A, from: 57.5, to: 77.6, speed: 2,
    blur: [{ box: [450, 335, 420, 95], at: [5.0, 11.0] }, { box: [60, 600, 960, 190], at: [10.0, 21] }] },
  app_code: { src: A, from: 115.5, to: 126.0, speed: 1.5, blur: [[60, 590, 900, 90], { box: [0, 1480, 1080, 180], at: [0.3, 1.4] }] },
  app_max: { src: A, from: 126.0, to: 134.5, blur: [[450, 640, 420, 95]] },
  app_feat: { src: A, from: 147.6, to: 156.0 },

  // ---- episodes 1 and 2 (ep01-connecter: welcome 5–17, form 18–27, password typed blind 22–23, certificate 28–42,
  // list from 53, search « realme » 105–118, a device renamed « PC du bureau » 126–157, the list after 158)
  c01_steps: { src: P, from: 139.5, to: 147.6 },
  c01_welcome: { src: E1, from: 5.0, to: 17.6 },
  c01_form: { src: E1, from: 17.6, to: 21.9 },
  c01_form2: { src: E1, from: 24.0, to: 28.0 },
  c01_cert: { src: E1, from: 28.0, to: 45.0, speed: 2 },
  c01_list: { src: E1, from: 50.5, to: 62.0, blur: [ROWS] },
  c02_list: { src: E1, from: 55.0, to: 68.0, blur: [ROWS] },
  c02_search: { src: E1, from: 104.5, to: 118.5,
    blur: [{ box: ROWS, at: [0, 6.2] }, { box: [200, 845, 700, 65], at: [5.0, 15] }] },
  c02_detail: { src: E1, from: 125.9, to: 157.6, speed: 1.5,
    blur: [[50, 345, 560, 70], { box: [200, 150, 800, 100], at: [0, RENAMED - 125.9] }, { box: [0, 860, 1080, 720], at: [10.5, 16.6] }] },
  c02_list2: { src: E1, from: 158.0, to: 166.5, blur: [[200, 380, 880, 1075], [200, 1585, 880, 620]] },
  // ---- episode 3
  c03_tab: { src: "ep03b-onglet-bloques.mp4", from: 4.0, to: 14.0,
    blur: [{ box: [150, 250, 930, 1950], at: [0, 1.7] }, { box: [150, 705, 800, 50], at: [1.0, 10] }, { box: [150, 940, 930, 1300], at: [1.0, 10] }] },
  c03_free: { src: "ep03-gratuit.mp4", from: 12.5, to: 21.0, blur: [[60, 345, 580, 80], [200, 150, 800, 100]] },
  // ---- episode 4 (the alert setting, the notifications list, WhatsApp alerts)
  c04_toggle1: { src: "ep04-alertes.mp4", from: 5.5, to: 16.5 },
  c04_toggle2: { src: "ep04-alertes.mp4", from: 25.0, to: 31.5 },
  c04_notifs: { src: "ep04-alertes.mp4", from: 39.0, to: 58.0,
    blur: [427, 767, 1191, 1675, 2098].map((y) => [210, y - 45, 790, 135]) },
  c04_wa1: { src: "ep04-whatsapp.mp4", from: 14.0, to: 33.8, speed: 2 },
  c04_wa2: { src: "ep04-whatsapp.mp4", from: 37.0, to: 58.5, speed: 2 },
  c04_wa3: { src: "ep04-whatsapp-envoi.mp4", from: 0.0, to: 5.6 },
  c04_wa4: { src: "ep04-whatsapp-envoi.mp4", from: 7.0, to: 15.0 },
  // ---- episode 6 (names column blurred; the totals on the right stay)
  c06_conso: { src: "ep06-conso.mp4", from: 4.9, to: 28.0, blur: [[40, 950, 690, 1250]] },
  c06_month: { src: "ep06-conso.mp4", from: 28.5, to: 48.0, blur: [[40, 950, 690, 1250]] },
  c06_detail: { src: "ep06-conso.mp4", from: 55.0, to: 72.0,
    blur: [[200, 150, 800, 100], [50, 345, 560, 70], [60, 1640, 700, 90], { box: [0, 300, 1080, 1950], at: [0, 1.3] }] },
  // ---- episode 7 (the password is typed blind 28–33)
  c07_wifi: { src: "ep07-wifi.mp4", from: 0.0, to: 8.5 },
  c07_pwd: { src: "ep07-wifi.mp4", from: 8.5, to: 27.5 },
  c07_pwd2: { src: "ep07-wifi.mp4", from: 33.8, to: 43.0 },
  // ---- episode 8 (the account, from the app)
  c08_list: { src: "ep08-compte.mp4", from: 3.0, to: 13.8, blur: [{ box: [200, 250, 880, 1950], at: [0, 6.6] }] },
  c08_compte: { src: "ep08-compte.mp4", from: 13.8, to: 28.0, blur: [[450, 335, 420, 95]] },
  c08_number: { src: "ep08-compte.mp4", from: 28.0, to: 50.0, speed: 1.5,
    blur: [{ box: [60, 600, 960, 190], at: [11.5, 23] }, { box: [0, 1480, 1080, 180], at: [11.5, 21] }] },
  c08_code: { src: "ep08-compte.mp4", from: 64.0, to: 81.0, speed: 1.5,
    blur: [[60, 590, 900, 90], { box: [0, 1480, 1080, 180], at: [5.5, 10.5] }] },
  c08_max: { src: "ep08-compte.mp4", from: 81.0, to: 96.0, blur: [[450, 640, 420, 95]] },
  // ---- episode 12 (backup, lost phone)
  c12_reglages: { src: "ep12-sauvegarde.mp4", from: 0.0, to: 25.0, speed: 1.5 },
  c12_backup: { src: "ep12-sauvegarde.mp4", from: 25.0, to: 34.5 },
  c12_lost: { src: "ep12-sauvegarde.mp4", from: 34.5, to: 47.0 },
  // ---- episode 0b: reaching the box's admin page (the user's own box video, and Brave on the phone)
  b_wall: { src: BOXVID, from: 0.0, to: 1.25, wide: true },
  b_page: { src: "ep00b-navigateur.mp4", from: 4.2, to: 24.0, blur: [[20, 280, 320, 95]] },
  b_user: { src: "ep00b-navigateur.mp4", from: 24.4, to: 34.6,
    blur: [{ box: [20, 280, 320, 95], at: [0, 1.0] }] },
};

// Stills (png): the label under the box, its secrets blurred in the pixels themselves (password value, Wi-Fi network
// number and key, MAC, serials and their barcodes); the composition only adds highlights on top.
export const STILLS = {
  label: { src: BOXVID, at: 2.2, crop: [2160, 1500, 0, 200],
    blur: [[770, 1030, 320, 85], [1060, 1110, 170, 80], [785, 1175, 600, 85], [1415, 620, 745, 640]] },
    // y relative to the crop
};

const FIX = "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv,format=yuv420p";

function graph(c) {
  const parts = [`[0:v]${FIX}${c.crop ? `,crop=${c.crop.join(":")}` : ""}[v0]`];
  let cur = "v0";
  (c.blur ?? []).forEach((b, i) => {
    const { box, at } = Array.isArray(b) ? { box: b } : b;
    const [w, h, x, y] = [box[2], box[3], box[0], box[1]];
    const en = at ? `:enable='between(t,${at[0]},${at[1]})'` : "";
    parts.push(`[${cur}]split[a${i}][b${i}]`, `[b${i}]crop=${w}:${h}:${x}:${y},gblur=sigma=24:steps=3[c${i}]`,
      `[a${i}][c${i}]overlay=${x}:${y}${en}[v${i + 1}]`);
    cur = `v${i + 1}`;
  });
  const speed = c.speed ?? 1;
  const scale = c.crop ? "scale=trunc(iw/2)*2:-2" : c.wide ? "scale=1080:1920" : "scale=864:1920";
  parts.push(`[${cur}]setpts=PTS/${speed},fps=30,${scale},format=yuv420p[out]`);
  return parts.join(";");
}

function build(name, c) {
  const out = join(OUT, `${name}.mp4`);
  if (existsSync(out) && !process.argv.includes("--force")) return;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(c.from), "-to", String(c.to), "-i", join(REC, c.src),
    "-filter_complex", graph(c), "-map", "[out]", "-an", "-c:v", "libx264", "-crf", "15", "-preset", "medium",
    "-g", "15", "-movflags", "+faststart", out], { stdio: "inherit" });
  console.log("clip", name, ((c.to - c.from) / (c.speed ?? 1)).toFixed(2), "s");
}

function check(name) {
  mkdirSync(join(OUT, "check"), { recursive: true });
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", join(OUT, `${name}.mp4`), "-vf",
    "fps=4,scale=180:-2,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='%{pts\\:hms}':x=4:y=4:fontsize=13:fontcolor=yellow:box=1:boxcolor=black@0.7,tile=12x4:padding=3",
    "-frames:v", "1", "-update", "1", join(OUT, "check", `${name}.png`)]);
}

function still(name, c) {
  const out = join(OUT, `${name}.png`);
  if (existsSync(out) && !process.argv.includes("--force")) return;
  const g = graph({ ...c, speed: 1 }).replace(/setpts=PTS\/1,fps=30,[^,]+,format=yuv420p\[out\]$/, "format=rgb24[out]");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(c.at), "-i", join(REC, c.src), "-filter_complex", g,
    "-map", "[out]", "-frames:v", "1", out], { stdio: "inherit" });
  console.log("still", name);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(OUT, { recursive: true });
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  for (const [name, c] of Object.entries(CLIPS)) {
    if (only.length && !only.includes(name)) continue;
    if (process.argv.includes("--check")) check(name); else build(name, c);
  }
  if (!process.argv.includes("--check"))
    for (const [name, c] of Object.entries(STILLS)) if (!only.length || only.includes(name)) still(name, c);
}
