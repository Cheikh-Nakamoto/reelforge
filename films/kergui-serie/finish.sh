#!/usr/bin/env bash
# Render one Kergui film, master its sound to -14 LUFS / -1.6 dBTP, tag it, make the QA sheet, and copy the export
# to the media folder. Regenerate the composition first (node ep00.mjs / node ep09.mjs).
#   FILM=kergui-ep00 ./finish.sh      (or kergui-ep09)
set -euo pipefail
export LC_ALL=C HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1 HYPERFRAMES_SKIP_SKILLS=1
SRC="$(cd "$(dirname "$0")" && pwd)"
NAME=${FILM:?set FILM=kergui-ep00 or kergui-ep09}
MEDIA=${MEDIA:-$HOME/Vidéos/kergui/montage}
cd "$SRC/../../work/$NAME"
t0=$(date +%s)
(cd 05-compose/9x16 && npx hyperframes render --output ../../07-render/picture.mp4 --quality ${QUALITY:-standard} --workers 1 > ../../07-render/render.log 2>&1)
t1=$(date +%s)
ffmpeg -v error -y -i 07-render/picture.mp4 -vn -ac 2 -ar 48000 -c:a pcm_s24le 07-render/mix-raw.wav
m=$(ffmpeg -hide_banner -nostats -i 07-render/mix-raw.wav -af loudnorm=I=-14:TP=-2.0:LRA=11:print_format=json -f null - 2>&1 | sed -n '/{/,/}/p')
get() { echo "$m" | python3 -c "import json,sys; print(json.load(sys.stdin)['$1'])"; }
ffmpeg -v error -y -i 07-render/mix-raw.wav -af "loudnorm=I=-14:TP=-2.0:LRA=11:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true,aresample=48000" -c:a pcm_s24le 07-render/mix.wav
ffmpeg -v error -y -i 07-render/picture.mp4 -i 07-render/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart -map_metadata -1 \
  -metadata title="$NAME" -metadata comment="Kergui — made with studio (local). Music: see films/kergui-serie/README.md" 07-render/$NAME.mp4
loud=$(ffmpeg -hide_banner -nostats -i 07-render/$NAME.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:" | tail -2 | tr -s ' ' | tr '\n' ' ')
ffmpeg -v error -y -i 07-render/$NAME.mp4 -vf "fps=1,scale=200:-2,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='%{pts\:hms}':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=4,tile=10x11:padding=6:margin=6:color=0x202020" -frames:v 1 -update 1 08-qa/sheet.png
mkdir -p "$MEDIA/exports"
v=1; while [ -e "$MEDIA/exports/${NAME}_v$v.mp4" ]; do v=$((v + 1)); done
cp 07-render/$NAME.mp4 "$MEDIA/exports/${NAME}_v$v.mp4"
echo "done: render $((t1 - t0)) s, $loud -> $MEDIA/exports/${NAME}_v$v.mp4"
