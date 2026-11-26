#!/usr/bin/env bash
# Build the working folder of reel A ("Un site de baptême, chrono", 9:16) from the XewXew media folder (never versioned):
# the rush scaled for the phone screen, the stills, the music, fonts, GSAP and the HyperFrames config.
#   CAPT   the campaign captures (default ~/xewxew-medias/marketing/lancement-nov-2026/captures)
#   FUNK   the funk intro media (music and logos, default ~/xewxew-medias/marketing/videos/video-5-intro-funk)
#   FONTS  a folder with Fraunces.ttf, Fraunces-Italic.ttf and Geist.ttf (Google Fonts, OFL)
#   WORK   the working folder (default <repo>/work/reel-a-bapteme-chrono)
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SRC/../.." && pwd)"
CAPT=${CAPT:-$HOME/xewxew-medias/marketing/lancement-nov-2026/captures}
FUNK=${FUNK:-$HOME/xewxew-medias/marketing/videos/video-5-intro-funk}
FONTS=${FONTS:-$ROOT/work/video-intro-funk-v2/05-compose/9x16/assets/fonts}
WORK=${WORK:-$ROOT/work/reel-a-bapteme-chrono}
A="$WORK/05-compose/9x16/assets"
RUSH="$CAPT/videos/rush-a-bapteme-chrono.mp4"

for f in Fraunces.ttf Fraunces-Italic.ttf Geist.ttf; do
  [ -f "$FONTS/$f" ] || { echo "missing $FONTS/$f (set FONTS)" >&2; exit 1; }
done
[ -f "$RUSH" ] || { echo "no rush at $RUSH (set CAPT)" >&2; exit 1; }

mkdir -p "$A/fonts" "$A/music" "$A/media" "$WORK/07-render" "$WORK/08-qa"
cp "$FONTS"/Fraunces.ttf "$FONTS"/Fraunces-Italic.ttf "$FONTS"/Geist.ttf "$A/fonts/"
cp "$ROOT/node_modules/gsap/dist/gsap.min.js" "$A/"
cp "$FUNK/music/WA WA WA FUNK (Remix SLOWED).mp3" "$A/music/wawawa.mp3"
cp "$FUNK/images/logo/logo-xewxew.png" "$A/media/logo-xewxew.png"
cp "$CAPT/images/06b-apercu-du-lien-whatsapp.png" "$A/media/apercu-lien.png"
cp "$CAPT/videos/rush-a-bapteme-chrono.json" "$WORK/rush.json"
# The rush scaled to 1000 px wide (the screen shows it at 652 px, punch-ins go to 1.45x); every frame kept (30 fps).
[ -f "$WORK/rush-1000.mp4" ] || ffmpeg -v error -y -i "$RUSH" -vf "scale=1000:-2:flags=lanczos,fps=30" -an -c:v libx264 -crf 12 -preset slow -pix_fmt yuv420p "$WORK/rush-1000.mp4"
echo '{ "paths": { "blocks": "compositions", "components": "compositions/components", "assets": "assets" }, "media": { "autoProxy": true } }' > "$WORK/05-compose/9x16/hyperframes.json"
echo "ready: $WORK"
