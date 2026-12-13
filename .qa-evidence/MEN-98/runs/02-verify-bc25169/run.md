# 02-verify-bc25169 — ui (Playwright 1.66, Chrome estable headless)

Mismo método que el run 01: rama en :8153 y main en :8150 (review209/server.py), más file:// de la rama. Escritura letra a letra con keyboard.type. Worktree limpio en bc25169.

| Caso | Resultado | Evidencia (assets/) |
|---|---|---|
| F1: sql c / CI/C / CI/C/D / contenedor c, inicio http (mediana de 5) | 8,3 / 6,6 / 9,2 / 6,3 ms (en el run 01: 70 / 53 / 89 / 56). Main: 4,2 / 8,6 / 8,4 / 4,5 | tiempos-peor-caso.json |
| F1, mismo escenario por file:// | 7,8 / 6,6 / 9,2 / 6,2 ms | tiempos-peor-caso.json |
| F1 en Artículos | 2,9-5 ms | tiempos-peor-caso.json |
| Peor caso de 39 consultas | 12,4 ms (a/b/c/d). Ninguna pasa de 20 ms | tiempos-peor-caso.json |
| Batería letra a letra, 455 pulsaciones: inicio http | p50 3,2, p95 8,6, máx. 21,1 ms. Más de 20 ms: solo la primera pulsación («t», 21 ms, la que inyecta el índice). Más de 50 ms: ninguna | tiempos-pulsacion.json (qa211e) |
| Batería letra a letra: inicio file:// | p50 3,1, p95 8,4, máx. 21,6 ms (de nuevo la primera, «t»). Más de 50 ms: ninguna | idem |
| Batería letra a letra: Artículos http | p50 0,9, p95 3,7, máx. 14,9 ms | idem |
| Batería letra a letra: main inicio (referencia) | máx. 10,4 ms | idem |
| Tarea larga al llegar el índice | 130-166 ms (sin cambios respecto al run 01; es preexistente) | tiempos-peor-caso.json |
| Batería de 42 en la UI | 40/42 por http y por file:// (Q39 y Q40 son todo). Main 27/42. La UI coincide con Node en el orden de 46 consultas | bateria-ui-*.json, resultado-battery.json |
| Fragmentos sin mark | 0 de 630 fragmentos (45 consultas: a-z, 0-9, «.», php, ro, eu, año…), por http y por file:// | marcas.json |
| Los 6 casos del recorte | En la UI: ro/phpunit-integracion-bbdd y eu/sb-primer-proyecto salen con mark. Los otros no muestran fragmento en la UI porque coinciden en metadatos; en el motor, los 11 fragmentos posibles llevan mark | marcas.json, recorte-6-casos-node.txt, rama-recorte-ro.png |
| «año» ya no marca «tamaño» | marcas: años, año | marcas.json |
| X-Accel-Buffer | 1 resultado, marcas «X», «Accel» (se pierde «Buffering», como se esperaba) | marcas.json |
| Resto de criterios | Sin regresión: letra a letra sin desplome, red lenta sin tarjetas perdidas, ñ, C#/go/ia, todos los términos primero, cursos y rutas por contenido, Artículos con todos los términos, vacía y zx | resultado-letters,...json, casos-inicio-*.json |
| Temas claro/oscuro a 1280/375 | sin desbordes; contraste de mark 5,96 / 8,57 | visual.json, rama-fragmento-*.png |
| Consola | 0 errores por http; por file:// solo el manifest (preexistente) | errors en los JSON |
| Enter en el inicio | sigue recargando (preexistente, igual en main) | rama-tras-enter.png |
| Gates | validar: sin errores. node --test: 243 pass, 0 fail, 2 todo; la consulta más lenta en Node, «CI/C/D», tarda 17,3 ms. CI todavía sin ejecución para bc25169 | gates.txt, node-test.txt |
