# Run 04 — verify del arreglo (.compare__col h4 code { flex-shrink: 0 })
- Fecha: 2026-12-13T08:28:32Z
- Commit: 73bc81d (sin push) · al cerrar: 73bc81d
- Rama/base: header-sin-desbordes → main
- Entorno: el del run 02 (http 8152 y file://; main en el 8150)
- Vehículo: ui
- Resultado: regresión (el defecto de escritorio está corregido, pero a 320 px sale uno nuevo)

## Observado
- Reproducción: `match` (rust-pattern-matching) y `?cursor=…`/`?pagina=…` (rest-diseno-de-urls) quedan en 1 línea a 900, 1024, 1100, 1280, 1440 y 1920 px, igual que en main (`assets/reproduccion.txt`, `codigo-en-linea/caso-*.png`).
- Barrido de 369 lecciones (`codigo-en-linea/inline-*.json`): de 600 a 1280 px, 0 `code` que se salen, 0 títulos de `.compare` que desbordan y nada nuevo frente al run 02. Los `code` cortos partidos bajan a 0 a 320 y a 1 a 600, 1024 y 1280 (sec-logging-seguro, que es largo por 1 px).
- **Nuevo a 320 px:** 4 de los 8 títulos de `.compare` con code desbordan su caja (h4 `scrollWidth` > `clientWidth`). En main, 0. Dos salen además por el borde de la tarjeta y se recortan:
  - cr-http-cache, «private o no-store cuando…»: +6 px, «cuando…» cortado.
  - rest-diseno-de-urls, `?pagina=2&por_pagina=20`: +3 px. `?cursor=…` llega justo al borde.
  - pm-attributes, «@Route»: se mete en el padding.
- Desde 375 px nada rebasa la tarjeta (`h4-rango-movil.txt`). El documento no tiene scroll horizontal en ningún caso.
- C1 repetido (9 páginas × 11 anchos × 2 temas, más Repaso 120/999): 0 desbordes y 0 errores de consola de 330 vistas, por http y por file://.

## Evidencias
- `codigo-en-linea/h4-*-320-*.png` (antes en el run 01): «cuando…» y `?pagina=2&por_pagina=20` recortados por el borde de la tarjeta.
- `h4-320.txt` y `h4-rango-movil.txt`: medidas.
- `sweep-{http,file}.json` y `out-fix-*.log`: C1.

## No probado
- El `VERSION` de `sw.js` sigue en v109 tras el cambio de CSS. El PR dice que se recalcula antes de mergear.
