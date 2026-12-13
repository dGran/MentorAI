#!/usr/bin/env bash
set -euo pipefail
SCRIPTS="$(cd "$(dirname "$0")/scripts" && pwd)"
SERVER=/private/tmp/claude-501/s/486902593559/scratchpad/review209/server.py
python3 "$SERVER" /Users/davidgran/projects/mentorai 8150 & MAIN=$!
python3 "$SERVER" /Users/davidgran/projects/mentorai-wt-men97 8152 & BRANCH=$!
trap 'kill $MAIN $BRANCH' EXIT
sleep 1
cd "$SCRIPTS"
for target in main branch; do
  node sweep.js "$target" http
  node sweep.js "$target" file
  node keyboard.js "$target"
  node inline.js "$target" 320,600,768,1024,1280
  node axe.js "$target"
done
node analyze.js
node probe2.js
node probe3.js
node probe4.js
node shots-code.js
cd /Users/davidgran/projects/mentorai-wt-men97
node scripts/validar.js
node --test 'scripts/tests/**/*.test.js'
