#!/usr/bin/env bash
# Render one film of xewxew-click (ID=trend|flow|us), master its sound to -14 LUFS / -1.6 dBTP, tag it, and make the QA sheet.
# Regenerate the composition first: ID=<id> node storyboard.mjs. Several ids: ./finish.sh trend flow us
set -euo pipefail
export LC_ALL=C HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1 HYPERFRAMES_SKIP_SKILLS=1
SRC="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SRC/../.." && pwd)"
declare -A TRACK=( [trend]="trend alert" [flow]="flow" [us]="us song" )
for ID in "${@:-${ID:-trend}}"; do
  W="$ROOT/work/xewxew-click/$ID"; NAME=xewxew-click-$ID
  mkdir -p "$W/07-render" "$W/08-qa"
  (cd "$SRC" && ID=$ID node storyboard.mjs)
  t0=$(date +%s)
  (cd "$W/05-compose/9x16" && "$ROOT/node_modules/.bin/hyperframes" render --output ../../07-render/picture.mp4 --quality delivery --workers 1 > ../../07-render/render.log 2>&1)
  t1=$(date +%s)
  cd "$W"
  ffmpeg -v error -y -i 07-render/picture.mp4 -vn -ac 2 -ar 48000 -c:a pcm_s24le 07-render/mix-raw.wav
  m=$(ffmpeg -hide_banner -nostats -i 07-render/mix-raw.wav -af loudnorm=I=-14:TP=-1.6:LRA=11:print_format=json -f null - 2>&1 | sed -n '/{/,/}/p')
  get() { echo "$m" | python3 -c "import json,sys; print(json.load(sys.stdin)['$1'])"; }
  ffmpeg -v error -y -i 07-render/mix-raw.wav -af "loudnorm=I=-14:TP=-1.6:LRA=11:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true,aresample=48000" -c:a pcm_s24le 07-render/mix.wav
  ffmpeg -v error -y -i 07-render/picture.mp4 -i 07-render/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart -map_metadata -1 \
    -metadata comment="Made with studio (local, PolyForm Noncommercial 1.0.0). Music: ${TRACK[$ID]}" -metadata encoder=studio 07-render/$NAME.mp4
  loud=$(ffmpeg -hide_banner -nostats -i 07-render/$NAME.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:" | tail -2 | tr -s ' ' | tr '\n' ' ')
  ffmpeg -v error -y -i 07-render/$NAME.mp4 -vf "fps=1,scale=200:-2,tile=8x5:padding=6:margin=6:color=0x202020" -frames:v 1 -update 1 08-qa/sheet.png
  echo "$ID: rendered in $((t1 - t0)) s, $loud"
  cd "$ROOT"
done
