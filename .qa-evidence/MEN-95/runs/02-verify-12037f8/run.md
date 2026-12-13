# Run 02: verify (tras corregir H1 y H2)

- Fecha: 2026-12-13
- Commit: rama `paleta-de-busqueda` 12037f8, igual al abrir y al cerrar; coincide con `origin`
- main: 2aa5a0c
- Entorno: el mismo que el run 01. Rama en :8154, main en :8150 y `file://`. Service workers bloqueados. El índice se genera con `construir()`.
- Vehículo: ui
- Resultado: verificado. Salidas con `QA_ASSETS` apuntando a este `assets/`.

## Esperado
- H1: sin `label-content-name-mismatch` en `.search-trigger` con la paleta cerrada, ni ningún otro nodo serio nuevo frente a main.
- H2: los fragmentos no repiten texto.
- El resto de criterios no se rompe.

## Observado
- `10-axe-closed.json`: 32 pasadas (claro y oscuro, 1024 y 1280 px; `index.html`, `articulos.html` y 2 tutoriales; rama y main).
  - 0 nodos nuevos en la rama y 0 violaciones en `.search-trigger`.
  - El botón ya no lleva `aria-label`; su texto es «Buscar⌘K».
  - El `label-content-name-mismatch` que queda en Artículos es `#open-filters`, que también sale en main.
- `01b-trigger.json`: 15 páginas a 320, 375, 768, 1023, 1024 y 1280 px (90 combinaciones), más 14 por `file://`, sin ningún fallo.
  - El nombre accesible es «Buscar» en todos los anchos (`getByRole` exacto).
  - El `kbd` lleva `aria-hidden`.
  - La píldora se ve solo a partir de 1024 px; por debajo, la lupa sola.
  - Sin desborde y con la lupa junto a la hamburguesa.
- `03-search.json` (46/46):
  - «X-Accel-Buffering», «hash_equals» y «docker-compose» ya no tienen `</mark><mark>`.
  - El texto de cada fragmento, sin las marcas, aparece tal cual en el texto de su lección.
  - Siguen pasando el teclado, la preselección y la selección que se mantiene con red lenta.
- `02-open-close.json`: 29/29.
- `04-failure-links-empty.json`: 32/32.
- `05-axe.json`: con la paleta abierta, 0 críticos o serios nuevos.
- `06-regression.json`: el inicio, el filtro de Artículos, la hamburguesa y el cajón de filtros se comportan igual que en main.
- `07-battery.json`: 47/47 con 3 o más letras.
- `08-perf-file.json`: con CPU normal, ninguna pulsación pasa de 40 ms y el handler llega a 16 ms.
- `09-platform.json`: la etiqueta del atajo sale bien en cada plataforma.
- Gates: `validar.js` sin errores. Tests: 356 pasan, 0 fallan y 2 `todo`.

## Evidencias
- `h1-pildora-1024-dark.png`, `h1-pildora-1280-tutorial.png`: la píldora con el texto «Buscar».
- `trigger-index-320.png`: lupa y hamburguesa a 320 px.
- `fragmento-resaltado-x-accel.png`: «X-Accel-Buffering» marcado una sola vez.

## No probado
- `verificar-offline.js`, que es de CI.
- Lector de pantalla real.
- `VERSION`: lo fija el coordinador al mergear.
