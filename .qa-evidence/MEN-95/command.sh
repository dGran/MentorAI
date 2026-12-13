#!/bin/sh
# QA funcional MEN-95 (PR #214). Rama paleta-de-busqueda en :8154, main en :8150.
set -e
SCRATCH=/private/tmp/claude-501/s/486902593559/scratchpad
python3 $SCRATCH/review209/server.py /Users/davidgran/projects/mentorai-wt-men95 8154 & B=$!
python3 $SCRATCH/review209/server.py /Users/davidgran/projects/mentorai 8150 & M=$!
trap 'kill $B $M' EXIT
cd "$(dirname "$0")/scripts"
for s in 01-trigger 01b-trigger 10-axe-closed 02-open-close 03-search 04-failure-links-empty 05-axe axe-trigger 06-regression 07-battery 08-perf-file 09-platform; do node $s.js; done
