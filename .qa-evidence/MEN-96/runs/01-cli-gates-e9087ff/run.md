# Run 01 — verify (cli)
- Fecha: 2026-12-13 · Commit: e9087ff · al cerrar: e9087ff · Rama: indice-busqueda-limpio → main
- Vehículo: cli · Resultado: verificado
## Evidencias
- `assets/generar-indice-comprobar.txt` — «El índice de búsqueda está al día», exit 0.
- `assets/validar.txt` — «Sin errores», exit 0.
- `assets/tests.txt` — 170/170 pass, exit 0.
- `assets/indice-en-memoria.json` — índice generado con `construir()`: 2.958.332 bytes (+0,26 % sobre 2.950.603), 369 entradas = 369 publicados, 0 faltan; 0 entidades numéricas crudas, 0 «8592»; NFC; 340 entradas con ñ; mayúsculas y acentos conservados. Las 13 «Copiar» y 2 «Lo que te llevas» que quedan son prosa (comprobado con `scripts/contexto.js`).
- `assets/longitud-original-vs-normalizado.json` — 0 de 369 entradas cambian de longitud al normalizar: el recorte 1:1 del fragmento vale para todas.
- `assets/tamano-documentado.txt` — sin «1,9 MB» fuera del índice; «~3 MB» en README, rules, offline.js y search.js.
## No probado
- No se lee `tutorials/search-index.js` directamente (hook de privacidad): el tamaño sale de `construir()`, que `--comprobar` confirma idéntico al fichero.
