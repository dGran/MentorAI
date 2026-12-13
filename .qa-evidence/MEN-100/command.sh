#!/usr/bin/env bash
# QA funcional MEN-100 (PR #216). Requiere Playwright en qa-buscador y Chrome.
set -euo pipefail
S=/private/tmp/claude-501/s/486902593559/scratchpad
RUN="$(cd "$(dirname "$0")" && pwd)/runs/01-verify-295ccc4"
python3 $S/review209/server.py /Users/davidgran/projects/mentorai-wt-men100 8156 & B=$!
python3 $S/review209/server.py /Users/davidgran/projects/mentorai 8150 & M=$!
trap 'kill $B $M' EXIT
sleep 1
cd "$RUN/scripts"
for s in s1-mensajes s2-recuento s2b-cortas s2c-cortas-main s3-dialogo s4-entorno s5-perf s6-perf-fresh s7-extra s8-umbral; do node "$s.js"; done
