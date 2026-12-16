#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
python3 -m http.server 8007 --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1
OUT=".qa-evidence/issue-MEN-104/runs/${1:-NN-verify-$(git rev-parse --short HEAD)}/assets"
mkdir -p "$OUT"
node .qa-evidence/issue-MEN-104/qa.js http://127.0.0.1:8007 "$OUT"
