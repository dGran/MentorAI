# Run 03 — verify gates (cli)
- Fecha: 2026-12-13T08:22:04Z
- Commit: 92dea49 · al cerrar: 92dea49
- Vehículo: cli
- Resultado: verificado (validar y tests en local; verificar-offline, por el CI del mismo SHA)
- validar.js: «Sin errores.», exit 0 (`assets/validar.txt`). node --test: 175/175, exit 0 (`assets/tests.txt`).
- verificar-offline.js en local: bloqueado. Necesita `google-chrome` (no existe en macOS) y el puerto 8899 lo ocupa un `http.server` ajeno de hace 6 días (PID 90232, que no se ha tocado) (`assets/verificar-offline.txt`). En el CI, run 49064251965 con headSha 92dea49: «✓ sin scroll horizontal a 320, 375, 600, 640 px — 1628 vistas» (`assets/ci-offline-log.txt`). Caso negativo: en main, las 60 vistas medidas a 600 y 640 tienen `.nav__inner` desbordado, que es justo lo que la comprobación nueva detecta.
