# Run 02 — verify (ui)
- Fecha: 2026-12-13 · Commit: e9087ff · al cerrar: e9087ff · Rama: indice-busqueda-limpio
- Entorno: ThreadingHTTPServer :8151 sobre el worktree + file://; Chromium headless 1255, SW bloqueado, perfil en ~/.cache/mentorai-qa-tmp (borrado en finally)
- Vehículo: ui · Resultado: verificado
- Matriz: {http, file} × {escritorio 1280, 375 px} × {claro, oscuro}; inicio (#home-search) y Artículos (#catalog-search). No hay paleta en el header.
## Evidencias
- `salida.txt` y `assets/rama-resultados.json` — conteos por consulta, marcas, fragmentos y errores de consola (0).
- `assets/rama-*-home-autenticacion.png` — fragmentos «autenticación», «contraseña», «inútiles» con acentos y mayúsculas; sin el «#» del ancla.
- `assets/rama-*-home-anio.png` — 44 resultados, la marca cae en «año» dentro de «años».
- `assets/rama-*-home-copiar.png` — 40 resultados, todos prosa o código.
- `assets/rama-*-home-disenio.png`, `assets/rama-*-articulos-anio.png` — Artículos filtra con ñ.
