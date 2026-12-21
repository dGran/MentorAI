#!/usr/bin/env bash
set -euo pipefail
REPO="$(git rev-parse --show-toplevel)"
OUT="$REPO/.qa-evidence/issue-MEN-108/runs/01-verify-$(git rev-parse --short HEAD)/assets"
mkdir -p "$OUT"
node "$REPO/.qa-evidence/issue-MEN-108/servidor.js" "$REPO" 8011 & SERVER=$!
trap 'kill $SERVER' EXIT
node "$REPO/.qa-evidence/issue-MEN-108/qa.js" "$REPO" "$OUT" http://127.0.0.1:8011
node "$REPO/scripts/generar-presentacion.js" --desfasados
