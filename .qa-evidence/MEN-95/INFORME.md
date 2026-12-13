# QA funcional MEN-95: buscador global en el header (PR #214)

**Objetivo.** Comprobar los 15 criterios del issue, con las dos precisiones del comentario del
2026-12-13, sobre la app levantada: la rama b58cf24 en :8154, `main` 2aa5a0c en :8150 y `file://`.
**Alcance.** Los casos de diseño del encargo. Los escenarios son propios; las suites del autor no se
reutilizaron. **Veredicto: RECHAZADO.** Falla el criterio 8 por dos motivos: un serio nuevo de axe y
`VERSION` sin subir. Los demás criterios están verdes.

| Run | Fase | SHA | Vehículo | Resultado | Evidencia |
|---|---|---|---|---|---|
| 01 | verify | b58cf24 | ui | verificado con 2 hallazgos | `runs/01-verify-b58cf24/` |
| 02 | verify | 12037f8 | ui | verificado: H1 y H2 corregidos, sin regresiones | `runs/02-verify-12037f8/` |

## Criterio → resultado

| # | Criterio | Resultado | Evidencia |
|---|---|---|---|
| 1 | Lupa «Buscar», inyectada por JS, junto a la hamburguesa a 320 px | ✅ 75 combinaciones (15 páginas × 5 anchos) y 14 por `file://`, sin fallos ni desborde; los 390 HTML cargan el módulo antes de `init.js`; el diff de los HTML solo añade `<script>` | `01-trigger.json`, `trigger-*.png` |
| 2 | Clic, Ctrl+K, ⌘K y `/` (no desde un campo); diálogo modal; foco atrapado; Esc, clic fuera y «Cerrar» devuelven el foco | ✅ | `02-open-close.json` |
| 3 | Grupos en orden, orden del motor, fragmento resaltado, sin acentos | ✅ con observación: el fragmento duplica texto (H2, ya pasa en main) | `03-search.json`, `fragmento-*.png` |
| 4 | Máximo 6 por grupo; «Ver todos»; `?q=` en Artículos | ✅ | `03-search.json`, `ver-todos-articulos-pagina.png` |
| 5 | ↑/↓ (cíclico), Enter y región viva | ✅ | `03-search.json` |
| 6 | Enlaces de ruta, curso, artículo y lección, desde la raíz y desde `tutorials/`, por http y `file://` | ✅ 16/16 | `04-failure-links-empty.json` |
| 7 | El índice solo se pide con 3 o más letras y una sola vez; «Buscando…»; «Sin resultados» | ✅ | `03-search.json`, `escribir-*.png`, `sin-resultados.png` |
| 8 | `file://` y offline, `VERSION` sube, solo tokens, axe sin serios nuevos | ❌ H1 (axe) y `VERSION` en v110, igual que main. Verde: `file://`, los 6 módulos en el shell de `sw.js` y el CSS nuevo sin colores literales | `05-axe.json`, `05b-axe-label-in-name.json`, `08-perf-file.json` |
| 9 | «Ver todos» de Lecciones, Cursos y Rutas despliega dentro; el de Artículos lleva a la página | ✅ | `03-search.json`, `ver-todos-*.png` |
| 10 | Con 1-2 letras, solo títulos y la línea de aviso; paleta vacía con «Seguir viendo» y accesos, sin índice | ✅ | `03-search.json`, `paleta-vacia-seguir-viendo.png` |
| 11 | Primer resultado preseleccionado; la selección se mantiene al llegar el índice (red lenta de 2,5 s) | ✅ | `seleccion-*.png` |
| 12 | Fallo del índice con Reintentar; se conservan los títulos; plazo de 20 s; teclear no vuelve a pedirlo | ✅ | `indice-*.png` |
| 13 | Cada fila dice qué es | ✅ | `03-search.json` |
| 14 | Hoja por debajo de 560 px; píldora con `<kbd>` desde 1024 (⌘K en Mac, Ctrl K en el resto); lupa con `aria-keyshortcuts` | ✅ | `hoja-*.png`, `09-platform.json` |
| 15 | La batería da lo mismo en la paleta que en el motor | ✅ 47/47 con 3 o más caracteres; las cortas difieren donde se espera (C#, go, ñ) | `07-battery.json` |
| — | Ctrl+K desde el cajón de filtros abierto: al cerrar, el foco no queda tapado | ✅ | `filtros-ctrlk-*.png` |
| — | Regresión frente a main: inicio, filtro de Artículos, hamburguesa y cajón de filtros | ✅ idénticos (`?q=` es la única diferencia, la esperada) | `06-regression.json` |
| — | Rendimiento por pulsación | ✅ con CPU x1: evento ≤ 40 ms y handler ≤ 16 ms. Con x4, una pulsación durante la carga del índice tarda 416 ms | `08-perf-file.json` |
| — | Consola | ✅ 0 errores, salvo el `ERR_FAILED` provocado | todos los JSON |

## Hallazgos

**H1. axe `label-content-name-mismatch` (serio, WCAG 2.5.3) en `.search-trigger` desde 1024 px, nuevo frente a main.**
Pasos: abrir `articulos.html` o cualquier página a 1024 o 1280 px, sin abrir la paleta, y pasar axe 4.14.1
con los tags WCAG del barrido (`wcag2a … wcag22aa`). El texto visible es «Buscar⌘K» y el nombre accesible
`aria-label="Buscar"`. Con la paleta abierta no sale porque la página queda inerte; por eso la medición
del PR («0 violaciones con la paleta abierta») no lo vio. Hay quien defiende que el atajo no forma parte
de la etiqueta, pero el barrido lo cuenta como serio.

**H2 (ya estaba en main, de MEN-98). El fragmento duplica texto cuando dos coincidencias se solapan.**
Pasos: buscar «X-Accel-Buffering» y se ve «X-Accel-BufferingAccel-Buffering»; con «hash_equals» se ve
«hash_equalsequals». Pasa igual en el buscador del inicio de main. La paleta lo hereda de `Search.fragmento`.

**Observación.** Cargar el índice cuesta una tarea larga de 134 ms con CPU x1 (549 ms con x4). Una pulsación
que coincida con ella espera. No es coste del handler.

## No cubierto

- `verificar-offline.js` en local: necesita `google-chrome`, que es de CI. Con un shim a Chrome for Testing se colgó y hubo que pararlo.
- Lector de pantalla real, Safari y Firefox.

## Residuos

- Ninguno en el repo: `.qa-evidence/` está en `.gitignore`.
- Los perfiles de Chrome se borraron.
- Al limpiar el perfil del intento de `verificar-offline` se borraron también 20 directorios
  `mentorai-offline-*` huérfanos en `$TMPDIR`, de ejecuciones anteriores. No había ningún Chrome vivo.

## Repetir

`./command.sh`, que levanta los dos servidores y ejecuta `scripts/0*.js`. Las salidas van a `runs/01-verify-b58cf24/assets/`.

## Run 02 (12037f8): veredicto APROBADO

- H1 corregido: axe con la paleta cerrada a 1024 y 1280 px no da ningún nodo nuevo frente a main en raíz ni en tutorial.
- H2 corregido: los fragmentos son fieles al texto de la lección.
- `VERSION` lo fija el coordinador al mergear y no cuenta como fallo.
- Detalle en `runs/02-verify-12037f8/run.md`.
