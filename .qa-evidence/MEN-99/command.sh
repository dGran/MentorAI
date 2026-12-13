#!/usr/bin/env bash
# QA funcional MEN-99 (PR #215). Levanta rama en :8155 y main en :8150, Chrome con SW bloqueados,
# perfil en ~/.cache/mentorai-qa-tmp (borrado en finally). Requiere Playwright en el directorio de node_modules.
set -euo pipefail
DOSSIER="$(cd "$(dirname "$0")" && pwd)"
NODE_DIR=/private/tmp/claude-501/s/486902593559/scratchpad/qa-buscador
cp "$DOSSIER/qa215.js" "$DOSSIER/qa215b.js" "$NODE_DIR/"
cd "$NODE_DIR"
node qa215.js "$DOSSIER/runs/01-verify-$(git -C /Users/davidgran/projects/mentorai-wt-men99 rev-parse --short HEAD)"
node qa215b.js
