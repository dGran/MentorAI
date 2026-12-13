# QA funcional — MEN-96 «Limpiar el índice de búsqueda» (PR #208)

Objetivo: verificar los 7 criterios del issue contra la app levantada (http :8151 y file://), con antes/después contra main (:8150).
Alcance: buscador del inicio y filtro de Artículos. No existe paleta en el header (no hay `type="search"` fuera de index.html y articulos.html).

| Run | Fase | SHA | Vehículo | Resultado | Evidencia |
|---|---|---|---|---|---|
| 01 | verify | e9087ff | cli | verificado | runs/01-cli-gates-e9087ff/ |
| 02 | verify | e9087ff | ui | verificado | runs/02-ui-verify-e9087ff/ |
| 03 | antes | 2fa4a49 (main) | ui | reproducido | runs/03-ui-antes-main-2fa4a49/ |
| 04 | verify | e9087ff | ui | verificado | runs/04-ui-controles-positivos-e9087ff/ |

## Criterios

| # | Criterio | Antes (main) | Después (rama) | Resultado |
|---|---|---|---|---|
| C1 | Sin Copiar/anclas/«Lo que te llevas»: copiar <50, resumen <100 | 342 / 369; Artículos 13/14, 14/14 | 40 / 25; Artículos 1/14, 0/14 | OK |
| C2 | Entidades numéricas decodificadas: 8592 = 0 | 3 | 0 (y «←» presente en 6 entradas) | OK |
| C3 | ñ conservada; año no encuentra bd-anomalias; autenticación ×3 iguales | año 89 con bd-anomalias | año/AÑO 44 sin bd-anomalias; autenticación/AUTENTICACION/autenticacion/AuTeNtIcAcIóN 30 | OK |
| C4 | Texto original, fragmentos con acentos, peso ≤ +5 % | 0 fragmentos con acentos | 27/27 en autenticación; 2.958.332 B (+0,26 %); 0 entradas con desfase de longitud | OK |
| C5 | 369 publicados; --comprobar y validar verdes | — | 369/369; ambos exit 0 | OK |
| C6 | Tamaño documentado real | «~1,9 MB» | «~3 MB» en 4 sitios, 0 «1,9 MB» | OK |
| C7 | Tests del generador | 148 | 170/170 (indice-de-busqueda, search-fragmento) | OK |

Transversales: 0 errores de consola en 16 combinaciones (http/file × 1280/375 × claro/oscuro × inicio/Artículos); marcas resaltadas siempre sobre el término (0 marcas desalineadas).

## Observaciones (no son fallos de criterio)
- «diseno», «pequeno» y «nino» dan 0 (antes 81, 87, …): consecuencia declarada en el PR; la tolerancia sin ñ va a MEN-98.
- Incidente sin residuo: `scripts/indice.js` contra main ejecutó el generador de main (sin `require.main`), que reescribió su `search-index.js` con contenido idéntico; `git status` de main sigue limpio.

Veredicto: APROBADO. Repetir: `./command.sh`.
