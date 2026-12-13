# Run 01 — reproduce (main)
- Fecha: 2026-12-13T08:22:04Z
- Commit: aafccc6 · al cerrar: aafccc6
- Rama/base: main
- Entorno: http://127.0.0.1:8150 (ThreadingHTTPServer) y file:///Users/davidgran/projects/mentorai; Chromium headless 1255, un contexto por vista (localStorage aislado), SW bloqueado
- Vehículo: ui
- Resultado: reproducido
- Exit/status: 330 vistas por modo, 132 con desborde (http y file)

## Observado
- 561-1023 px: «Sin conexión» en dos líneas y el botón de tema fuera de pantalla a 561/600 (`sweep-http.json`, `sweep-file.json`); 60/60 vistas a 600/640 con `.nav__inner` desbordado; hueco para la lupa mínimo -12 px.
- Ninguna sección activa en `curso.html`, lección de curso ni artículo suelto.
- A 320/375 el breadcrumb de lección muestra el último tramo y desborda.
- Teclado a 600: el foco cae en el botón de tema fuera de pantalla (`teclado.json`).
- Código en línea: a 600 px 21 code se salen del párrafo (p. ej. +248 px en bd-anomalias-en-dos-terminales); a 320, 572 code cortos partidos.

## Evidencias
- `assets/header-http/*.png` — header por página, ancho y tema (comparativas en el run 02).
- `assets/sweep-{http,file}.json`, `assets/teclado.json`, `assets/axe.json`, `assets/codigo-en-linea/*`.
