# QA funcional MEN-100 (PR #216)

**Veredicto: APROBADO** (run 02, cc9e646). El run 01 (295ccc4) quedó RECHAZADO porque, a 320 px, una consulta larga sin espacios desbordaba en horizontal. cc9e646 añade `overflow-wrap: anywhere` a `.cards__empty` y lo corrige sin romper nada más. Los 6 criterios del issue pasaban ya en el run 01.

## Run 02: `runs/02-verify-cc9e646/`

Antes es 295ccc4, sacado con `git archive` y servido en el 8158. Después es cc9e646, en el 8156. Lo he probado a 320×640 y a 375×740, en claro y en oscuro. Script: `scripts/r2.js`; datos en `assets/r2.json` y `r2.out`; 36 capturas `antes-*` y `despues-*`.

| Caso | Antes (295ccc4) | Después (cc9e646) |
|---|---|---|
| URL larga por `?q=` | `scrollWidth` 347/320 y 376/375 | 320/320 y 375/375 |
| URL larga pegada en el campo | 347/320 y 376/375 | 320/320 y 375/375 |
| 33 y 34 caracteres sin espacios | Sin scroll, pero el texto se sale del margen (4–316 px) | Dentro del contenedor (36–284 px) |
| 43 caracteres sin espacios | 359/320 y 388/375 | 320/320 y 375/375 |
| 56 caracteres sin espacios | 416/320 y 445/375 | 320/320 y 375/375 |
| Vacío con consulta normal («jardinería ornamental mediterránea») | Ninguna palabra cortada | Ninguna palabra cortada |
| Vacío con filtro activo | Ninguna palabra cortada | Igual |
| Botón «Buscar … en todo MentorAI» | Dentro del ancho; solo se parte la consulta larga | Igual |
| Aviso de índice abortado con «Reintentar» | 20–300 px, sin cortes | Igual: la regla no le afecta |
| axe a 320 px en estado vacío (`zzqxw` y la URL), claro y oscuro | 0 violaciones | 0 violaciones |
| Consola | Solo los `ERR_FAILED` que provoqué al abortar el índice | Igual |

Las palabras solo se cortan cuando son tokens largos que no caben en una línea.

---

## Run 01 (295ccc4), RECHAZADO: desborde a 320 px, corregido en cc9e646

- Rama `articulos-sin-callejon`, HEAD 295ccc4, servida en el 8156; `main` (3d1dd00) en el 8150.
- Navegador: Chrome headless con Playwright, service workers bloqueados, perfil en `~/.cache/mentorai-qa-tmp` borrado en `finally`, axe 4.14.1.
- No se escribieron datos: solo `localStorage` de perfiles temporales.
- Run: `runs/01-verify-295ccc4/`. Scripts en `scripts/`; volcados y capturas en `assets/`.

| Criterio | Resultado | Evidencia |
|---|---|---|
| Sin coincidencias ni filtros: «No hay artículos para «…».» y «Buscar “…” en todo MentorAI» abre la paleta con la consulta; al cerrar (Esc o botón) el foco vuelve | OK; en main culpaba a los filtros | `assets/s1.json` (`no-match-no-filters`, `search-everywhere-*`, `after-*`), `branch-01`, `branch-02`, `main-01` |
| Con un filtro activo (categoría, subfiltro o Guardados) propone quitar filtros, sin botón | OK | `s1.json` (`no-match-with-*`, `saved-empty-no-query`), `branch-03` |
| XSS por `?q=` y por el campo | Se muestra como texto, sin inyección (también en la paleta) | `s1.json` (`xss-*`), `branch-04` |
| Índice lento (5 s): «Buscando dentro del contenido…» y nunca el vacío | OK en 32 de 32 muestras; main mostraba el vacío en 32 de 32 | `s1.json` (`slow-*`), `branch-05-*`, `main-05-*` |
| Índice abortado: aviso con «Reintentar», sin afirmar que no hay artículos; al reintentar aparecen (`nginx` → `php-fpm`) | OK; también si el índice llega después del plazo de 20 s | `s1.json` (`aborted-*`, `after-retry`), `s2.json` (`beyond-timeout`), `branch-06`, `branch-07` |
| `articulos.html?q=` y el recuento estricto: la paleta y la página coinciden | Iguales en recuento y filas con «api rest» 5/5, «base de datos» 12/12, «docker» 4/4, «php» 13/13, «redis», «cache php» y «nginx». En main, 12/5, 14/12 y 11/10 | `s2.json`, `branch-08`, `branch-09`, `main-08` |
| Panel de filtros a menos de 560 px: diálogo con `role` y `aria-modal`, foco dentro y atrapado (25 Tab y 25 Shift+Tab); Esc, X y el fondo lo cierran y devuelven el foco a «Filtrar» | OK a 375 y 320 | `s3-drawer.json`, `branch-10-*` |
| Ctrl+K y Cmd+K bloqueados con el panel abierto | OK; en main abrían la paleta encima | `s3-drawer.json` (`ctrlKWhileOpen`) |
| «Filtrar» indica los filtros activos | «Filtrar 2»; el nombre accesible es «Filtrar 1» con un filtro | `s3-drawer.json`, `s4.json` (`mobile-filtering`), `branch-11-*` |
| Menú hamburguesa en index, rutas, cursos, artículos y 3 tutoriales: abrir, Esc, fondo, X, foco y trampa | El JSON sale idéntico al de main en las 7 páginas | `s3.json` (`*:burger:*`) |
| A 320 px: chips con su altura natural; `#filters` y `#subfilters` no se pintan | Chips de 30 px (60 en main); `display:none` | `s3.json` (`layout:320*`), `branch-12-*` |
| Por encima de 560 px, igual que main | Mismos rectángulos de chips y campo a 561, 800 y 1280 px | `s3.json` (`layout:561/800/1280`) |
| **A 320 px, sin desborde** | **FALLA** con una consulta de más de unos 36 caracteres sin espacios | `s7-extra.out`, `s8-umbral.out`, `branch-15-palabra-larga-320` |
| Contraste medido en el navegador | Borde del campo: 3,32:1 en claro y 3,37:1 en oscuro sobre el campo; 3,13:1 y 3,68:1 sobre `--bg`. Placeholder: 5,50:1 y 5,41:1. En main: 1,23:1, 1,27:1, 4,61:1 y 3,89:1 | `s4.json` (`contrast:*`), `gate-contraste.txt` |
| axe en la página entera (1280 y 375, claro y oscuro, base, vacío y panel) | Ningún crítico ni serio. Desaparece `label-content-name-mismatch` (serio, en main) | `s4.json` (`axe:*`) |
| `file://` y sin conexión | `?q=docker` → 4, vacío, paleta, panel y foco, todo OK | `s4.json` (`branch:file`), `branch-13` |
| Errores de consola | 0. Solo los `ERR_FAILED` provocados por el aborto | `console-errors` en cada JSON |
| Rendimiento por pulsación | p50 1,7 ms y p95 4,3 ms (8,3 y 20 ms con la CPU 4× más lenta); main, 1,9 y 4,5 ms. Hay una tarea larga única de unos 160 ms al llegar el índice, también en main (157 ms) | `s4.json` (`perf:*`), `s6-perf-fresh.out` |
| Gates | `validar.js`: sin errores. `contraste.js`: OK. Tests: 438 pasan, 0 fallan, 2 todo, en Node 26. `verificar-offline.js` no corre en macOS (exige `google-chrome`); en CI pasa con 295ccc4 | `gate-*.txt` |

## Fallo: desborde horizontal a 320 px con una consulta larga sin espacios

1. A 320×640, abre `articulos.html?q=https://dgran.github.io/MentorAI/articulos.html`, o escribe esa URL en el campo.
2. Sale «No hay artículos para «…».» y la página se desplaza en horizontal: `scrollWidth` vale 347 con 320 de ancho.
3. Con 43 caracteres sin espacios llega a 349, y con 56 a 383. Con 33 o 34, que es el caso de `AbstractSingletonProxyFactoryBean`, no desborda.

La causa es que `#cards-empty-text` no parte las palabras: el botón `.cards__search-everywhere` sí lleva `overflow-wrap: anywhere`. En main no pasa porque el mensaje no repite la consulta.

## Observaciones (no fallan ningún criterio)

- Con 1 o 2 letras la paleta solo busca en títulos, que es el diseño de MEN-95. La página, en cambio, busca en el contenido. Con «re», la paleta dice 6 y la página muestra 12. Pasa igual en main y no hay «Ver todos» (`s2-cortas*.json`).
- Si se abre el panel a 375 px y se ensancha la ventana a 1280, el panel sigue abierto y el scroll bloqueado hasta pulsar Esc. Pasa igual en main.
