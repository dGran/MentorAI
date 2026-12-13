# Run 05 — verify (flex-wrap en .compare__col h4 + code flex-shrink: 0)
- Fecha: 2026-12-13T08:32:35Z
- Commit: 764bf8b (sin push) · al cerrar: 764bf8b
- Rama/base: header-sin-desbordes → main
- Entorno: el de los runs 02 y 04 (http 8152 y file://; main en el 8150)
- Vehículo: ui
- Resultado: verificado
- Exit/status: 0 desbordes de 660 vistas en C1; 0 títulos de .compare que rebasen la tarjeta; 0 code nuevos partidos o desbordados frente al run 02

## Observado
- Sonda de títulos (`assets/titulos-compare.txt` y `.json`): 8 títulos con code en 6 lecciones × 10 anchos (320 a 1920). Ningún code ni texto rebasa la tarjeta ni su padding, ningún h4 tiene scroll interno y el documento no tiene scroll horizontal. Todos los code salen en 1 línea en todos los anchos; en main, `match` se partía a 320 y 375, y `?cursor`/`?pagina` a 320 y 375. De 900 en adelante coincide con main (1 línea).
- A 320 px (`titulo-{cr-http-cache,rest-diseno-de-urls,pm-attributes}-320-*.png`): legibles, el code entero y el texto que no cabe baja a la fila siguiente («cuando…», «en docblock»). El hueco entre filas, el `gap` del flex, es algo mayor que el interlineado normal; queda aireado, no roto.
- De 1024 a 1920, rest-diseno-de-urls queda en 2 filas («Por cursor —» y el code debajo), cuando main usaba 3 o 4, partiendo «Por cursor» (`titulo-rest-diseno-de-urls-1280.png`).
- Barrido de 369 lecciones a 320 y 1280: 0 code que se salen, 0 títulos que desbordan, 0 code de tabla partidos y nada nuevo frente al run 02. El único code corto partido a 1280 es sec-logging-seguro, que no cabe por 1 px y ya estaba en el run 02.
- C1 (9 páginas × 11 anchos × 2 temas, más Repaso 120/999): 0 desbordes y 0 errores de consola, por http y por file://.

## No probado
- C2 a C6 y el teclado no se repiten: el cambio solo toca `.compare__col h4` (ver runs 02 y 03). El `VERSION` de `sw.js` sigue en v109.
