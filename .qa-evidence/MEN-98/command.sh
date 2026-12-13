#!/usr/bin/env bash
set -euo pipefail
# Requiere el Playwright de scratchpad/qa-buscador (node_modules) y Chrome estable.
# Los scripts arrancan sus propios servidores: rama :8153, main :8150 (review209/server.py).
QA=/private/tmp/claude-501/s/486902593559/scratchpad/qa-buscador
DOSSIER=/Users/davidgran/projects/mentorai-wt-men98/.qa-evidence/MEN-98
export RUN_DIR="$DOSSIER/runs/01-verify-$(git -C /Users/davidgran/projects/mentorai-wt-men98 rev-parse --short HEAD)"
cp "$DOSSIER"/scripts/*.js "$QA"/
cd "$QA"
ONLY=battery node qa211.js >/dev/null
ONLY=letters,slow,features,articulos,visual,file node qa211.js >/dev/null
node qa211b.js >/dev/null   # tiempo por pulsación letra a letra + fragmentos
node qa211c.js >/dev/null   # peor caso por pulsación (5 repeticiones)
node qa211d.js >/dev/null   # temas claro/oscuro, 1280/375, contraste de <mark>
