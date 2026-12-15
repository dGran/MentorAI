#!/usr/bin/env bash
set -euo pipefail
python3 -m http.server 8002 --bind 127.0.0.1 &
echo "Abrir http://127.0.0.1:8002/tutorials/gk-behat-primeros-pasos.html en Chrome (puerto sin service worker previo). Envolver speechSynthesis.speak y cancel para registrar texto, hora de speak, start, end y error. Pulsar «Escuchar» y lanzar 6 saltos con la barra, cada uno 700 ms después de que empiece una frase; luego pausar y saltar, cerrar y volver a escuchar, y saltar al 99,9 %."
node scripts/validar.js
node --test 'scripts/tests/**/*.test.js'
