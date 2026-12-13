#!/usr/bin/env bash
set -euo pipefail
WT=/Users/davidgran/projects/mentorai-wt-men96
MAIN=/Users/davidgran/projects/mentorai
S="$WT/.qa-evidence/MEN-96/scripts"
R="$WT/.qa-evidence/MEN-96/runs"
cd "$WT"
node scripts/generar-indice.js --comprobar
node scripts/validar.js
node --test 'scripts/tests/**/*.test.js'
node "$S/indice.js" "$WT"
node "$S/longitud.js" "$WT"
node "$S/browser.js" "$WT" 8151 "$R/02-ui-verify-e9087ff/assets" rama --shots --all-themes
node "$S/browser.js" "$MAIN" 8150 "$R/03-ui-antes-main-2fa4a49/assets" main --shots
QUERIES='["anomalías","anomalias","años","nino","niño"]' node "$S/browser.js" "$WT" 8151 "$R/04-ui-controles-positivos-e9087ff/assets" rama
