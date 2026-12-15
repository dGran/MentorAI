#!/usr/bin/env bash
set -euo pipefail
python3 -m http.server 8000 --bind 127.0.0.1 &
echo "Abrir http://127.0.0.1:8000/tutorials/gk-behat-primeros-pasos.html, envolver speechSynthesis.speak para registrar texto, start y end, pulsar «Escuchar» y usar la barra, pausa, reanudar y cerrar."
node scripts/validar.js
node --test 'scripts/tests/**/*.test.js'
