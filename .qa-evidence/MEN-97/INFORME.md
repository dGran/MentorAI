# QA funcional — MEN-97 · PR #209 (header sin desbordes entre 561 y 1023 px)

**Objetivo:** ejercitar los 6 criterios del issue y el cambio final del código en línea («solo se parte si no cabe») contra `main` (aafccc6) y la rama (92dea49), por http y por file://.
**Alcance:** 9 páginas (inicio, rutas, cursos, artículos, perfil, offline, `curso.html?slug=testing`, tdd-ciclo y composer) × 11 anchos (320 a 1280) × 2 temas, «Repaso (120/999)» sembrado en `academia-repaso`, teclado, axe y las 369 lecciones para el código en línea.

| Run | Fase | SHA | Vehículo | Resultado | Evidencia |
|---|---|---|---|---|---|
| 01 | reproduce | aafccc6 | ui | reproducido | runs/01-reproduce-aafccc6/run.md |
| 02 | verify | 92dea49 | ui | regresión (code en `.compare__col h4`) | runs/02-verify-92dea49/run.md |
| 03 | verify | 92dea49 | cli | verificado (verificar-offline, por CI) | runs/03-verify-92dea49-cli/run.md |
| 04 | verify | 73bc81d | ui | regresión: corregido en escritorio, desborde nuevo a 320 | runs/04-verify-73bc81d/run.md |
| 05 | verify | 764bf8b | ui | verificado | runs/05-verify-764bf8b/run.md |

| Criterio | Resultado (764bf8b) | Evidencia |
|---|---|---|
| C1 Sin scroll horizontal ni header fuera de pantalla | OK: 0/660 vistas (http y file); main, 132 por modo | 05/assets/out-fix05-*.log, sweep-*.json; 02/comparativa-*.png |
| C2 Perfil y Sin conexión, al drawer; hueco ≥ 40 px | OK: hueco mínimo de 66 px (run 02) | 02/assets/resumen-barrido.txt, teclado/drawer-*.png |
| C3 verificar-offline con 600 y 640 | OK en el CI con 92dea49 (run 03); 764bf8b no cambia el script | 03/assets/ci-offline-log.txt |
| C4 Sección activa, sin aria-current | OK (run 02; 05 lo vuelve a medir en el barrido) | 05/assets/sweep-http.json |
| C5 Breadcrumb < 560 | OK a 320 y 375 (run 02 y 05) | 05/assets/sweep-http.json; 02/comparativa-leccion-articulo-dark.png |
| C6 Contraste AA y axe | OK: ningún hallazgo crítico o serio nuevo (run 02) | 0{1,2}/assets/axe.json |
| Teclado | OK (run 02) | 02/assets/teclado.json |
| Errores de consola | 0 | 05/assets/sweep-*.json |
| Code en línea | OK: 0 desbordes, 0 títulos de .compare que rebasen la tarjeta, 1 línea de 900 en adelante, nada nuevo frente al run 02 | 05/assets/titulos-compare.*, codigo-en-linea/ |

**Veredicto final (764bf8b):** APROBADO. Los 6 criterios en verde, el defecto del code en los títulos de .compare corregido sin desborde nuevo, y C1 sin regresiones.

**Veredicto (73bc81d):** RECHAZADO. El arreglo corrige el caso de escritorio, pero a 320 px mete un desborde nuevo en los títulos de `.compare` (cr-http-cache +6 px, rest-diseno-de-urls +3 px, recortados). C1 sigue en verde.

**Veredicto anterior (92dea49):** RECHAZADO. Los 6 criterios del issue pasan. El cambio del code en línea introduce una regresión visible frente a main: los code cortos de los títulos flex de `.compare` se parten a mitad de palabra en escritorio.

**Residuos locales:** ninguno. Los servidores 8150 y 8152 se pararon y los perfiles de Chrome se borraron.
**Repetir:** `./command.sh`
