# Run 01 — verify

- Fecha: 2026-12-13
- Commit: b58cf24 · al cerrar: b58cf24 (rama `paleta-de-busqueda`); `main` 2aa5a0c al abrir y al cerrar
- Rama/base: paleta-de-busqueda → main (merge-base 2aa5a0c)
- Entorno: worktree `mentorai-wt-men95` servido en http://127.0.0.1:8154/, `main` en http://127.0.0.1:8150/
  (server.py de review209), más `file://` del worktree. Chrome headless shell 1255 (Playwright),
  service workers bloqueados, perfil en `~/.cache/mentorai-qa-tmp/cdp-*` borrado en `finally`.
- Índice de búsqueda: por http lo sirve `page.route` con `construir()` de `scripts/generar-indice.js`
  (en memoria). Por `file://` `route` no intercepta: carga el fichero del worktree.
- Datos: `localStorage` del perfil temporal (lectura y progreso sembrados solo en el caso de «Seguir viendo»).
- Vehículo: ui
- Resultado: verificado con 2 hallazgos (ver INFORME.md)

## Evidencias

Cada `NN-*.json` es la salida cruda de `scripts/NN-*.js`, con un resultado por comprobación.

- `01-trigger.json`: lupa en las 8 páginas raíz y 7 tutoriales a 320/375/768/1024/1280 px, por http
  (rama y main) y a 320 por `file://`.
- `02-open-close.json`: apertura, cierre, foco atrapado y devuelto, y Ctrl+K desde el cajón de filtros.
- `03-search.json`: letra a letra, grupos, filas, «Ver todos», teclado, red lenta y fragmentos.
- `04-failure-links-empty.json`: fallo del índice, Reintentar y plazo, enlaces, paleta vacía y hoja.
- `05-axe.json`, `05b-axe-label-in-name.json`: axe 4.14.1, rama frente a main.
- `06-regression.json`: buscador del inicio, filtro de Artículos, menú hamburguesa y cajón de filtros, main frente a rama.
- `07-battery.json`: batería (42 consultas del repo + 8 propias), paleta (DOM con todo desplegado) frente al motor.
- `08-perf-file.json`: Event Timing y coste del handler por pulsación (CPU x1 y x4), y contenido por `file://`.
- `09-platform.json`: etiqueta del atajo por plataforma.

Capturas inspeccionadas:

- `trigger-index-320.png`: lupa y hamburguesa juntas a 320 px.
- `pildora-1280.png`: píldora «Buscar ⌘K» a 1280 px.
- `pildora-ctrl-k-linux.png`: «Ctrl K» con plataforma Linux.
- `escribir-2-letras.png`: con 2 letras sale la línea «Escribe 3 letras…».
- `escribir-3-letras-cargando.png`: con 3 letras, «Buscando dentro del contenido…» y la primera fila preseleccionada.
- `sin-resultados.png`: «Sin resultados para «zxqwv»».
- `ver-todos-lecciones-desplegado.png`, `ver-todos-cursos-desplegado.png`: «Ver todos» despliega dentro de la paleta.
- `ver-todos-articulos-pagina.png`: `articulos.html?q=datos` con la consulta ya puesta y la lista filtrada.
- `seleccion-antes-del-indice.png`, `seleccion-despues-del-indice.png`: la misma fila sigue seleccionada cuando llega el índice.
- `indice-fallido-reintentar.png`, `indice-reintentado-ok.png`: el índice falla, se pulsa Reintentar y carga.
- `paleta-vacia-seguir-viendo.png`: «Seguir viendo» (3 lecturas) y accesos.
- `hoja-375-scroll.png`, `hoja-320-vacia.png`, `paleta-600.png`: hoja a pantalla completa por debajo de 560 px, panel desde 560.
- `filtros-ctrlk-abierta-375.png`, `filtros-ctrlk-cerrada-375.png`: el foco vuelve a «Cerrar filtros», visible.
- `axe-{light,dark}-consulta-scroll.png`, `axe-{light,dark}-375-desplegado.png`: estados medidos con axe.
- `fragmento-resaltado-x-accel.png`, `fragmento-inicio-main.png`, `fragmento-inicio-branch.png`: el fragmento duplica texto, también en main.
- `enlace-file-desde-tutorial-a-leccion.png`, `file-contenido-hash-equals.png`: navegación y búsqueda en el contenido por `file://`.

## No probado

- `verificar-offline.js` en local: necesita `google-chrome`, que es de CI. Con un shim a Chrome for Testing se quedó colgado.
- Lector de pantalla real: solo se comprobaron los atributos y el texto de la región viva.
- Safari y Firefox.
