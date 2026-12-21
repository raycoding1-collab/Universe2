#!/bin/bash
# Joins the rendered shares and adds the score: tools/join.sh <folder of parts> <output folder>
set -euo pipefail
parts=$(cd "$1" && pwd); out=$2; here=$(cd "$(dirname "$0")/.." && pwd)
score=$here/assets/score-master.m4a; [ -f "$score" ] || score=$here/assets/score.mp3
frames=$(for f in "$parts"/part-??.mp4; do ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$f"; done | paste -sd+ | bc)
[ "$frames" = 8640 ] || { echo "the pieces hold $frames frames, expected 8640"; exit 1; }
case $score in *.m4a) sound=(-c:a copy);; *) sound=(-c:a aac -b:a 320k -ar 48000);; esac
for kind in 4k: hd:.half; do
  for f in "$parts"/part-??${kind#*:}.mp4; do echo "file '$f'"; done > "$parts/list-${kind%%:*}.txt"
  ffmpeg -y -loglevel error -f concat -safe 0 -i "$parts/list-${kind%%:*}.txt" -i "$score" -map 0:v -map 1:a -c:v copy "${sound[@]}" \
    -metadata title='Point of light' -movflags +faststart -t 360 "$out/point-of-light-${kind%%:*}.mp4"
done
