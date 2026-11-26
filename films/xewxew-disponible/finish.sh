#!/usr/bin/env bash
# Rend le teaser réédité « Disponible » (wolof/fr/en, 9:16), fait les planches contact et copie vers les médias.
# La musique est déjà masterisée (~-14 LUFS, pic sain) : pas de re-loudnorm (comme le teaser d'origine).
set -euo pipefail
export LC_ALL=C HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1 HYPERFRAMES_SKIP_SKILLS=1
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="${WORK:-$ROOT/work/xewxew-disponible}"
OUT="${OUT:-$HOME/xewxew-medias/marketing/lancement-nov-2026/exports}"
HF="$ROOT/node_modules/.bin/hyperframes"
mkdir -p "$WORK/07-render" "$WORK/08-qa" "$OUT"

for LANG in ${LANGS:-wolof fr en}; do
  echo "== render $LANG =="
  (cd "$WORK/05-compose/$LANG" && "$HF" render --output "../../07-render/xewxew-disponible_$LANG.mp4" --quality delivery --workers 1 2>&1 | tail -4)
  ffmpeg -v error -y -i "$WORK/07-render/xewxew-disponible_$LANG.mp4" \
    -vf "fps=1,scale=200:-2,tile=8x4:padding=6:margin=6:color=0x202020" \
    -frames:v 1 -update 1 "$WORK/08-qa/sheet_$LANG.png"
  cp "$WORK/07-render/xewxew-disponible_$LANG.mp4" "$OUT/xewxew-disponible_$LANG.mp4"
  echo "done $LANG"
done
echo "ALL DONE"
