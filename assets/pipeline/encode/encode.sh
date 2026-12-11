#!/usr/bin/env bash
set -euo pipefail

pipeline="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
frames="$pipeline/../out/hero"
stage=$(mktemp -d "$pipeline/../out/.encode.XXXXXX")
trap 'rm -r -- "$stage"' EXIT

for ((i=1; i<=72; i++)); do
  frame=$(printf '%04d.png' "$i")
  [[ -s "$frames/$frame" ]] || { printf 'Missing hero frame %s\n' "$frame" >&2; exit 1; }
done

input=(-framerate 24 -start_number 1 -i "$frames/%04d.png" -frames:v 72 -an)
bt709=(-vf 'scale=out_color_matrix=bt709,format=yuv420p' -colorspace bt709 -color_primaries bt709 -color_trc iec61966-2-1)

ffmpeg -hide_banner -loglevel error "${input[@]}" "${bt709[@]}" \
  -c:v libvpx-vp9 -b:v 0 -crf 34 -deadline good -cpu-used 3 -row-mt 1 "$stage/hero-ayu.webm"
ffmpeg -hide_banner -loglevel error "${input[@]}" "${bt709[@]}" \
  -c:v libx264 -crf 26 -preset slow -movflags +faststart "$stage/hero-ayu.mp4"
ffmpeg -hide_banner -loglevel error -i "$frames/0001.png" -frames:v 1 "${bt709[@]}" \
  -c:v libaom-av1 -b:v 0 -crf 28 -cpu-used 4 -still-picture 1 "$stage/hero-ayu-poster.avif"
ffmpeg -hide_banner -loglevel error -i "$frames/0001.png" -frames:v 1 \
  -c:v libwebp -quality 84 -compression_level 6 "$stage/hero-ayu-poster.webp"

node "$pipeline/tools/check_manifest.mjs" --record-hero "$stage" "$(ffmpeg -version | awk 'NR == 1 {print $3}')"
