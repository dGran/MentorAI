# QA funcional — MEN-99 (PR #215)

**Veredicto: APROBADO** (4535f5b). 6/6 criterios del issue y los casos obligatorios de la tanda, contra main 3d1dd00.

Objetivo: el inicio deja el motor propio y abre la paleta; el hero se compacta con actividad; Exámenes, Rutas sin repetir.
Alcance: index.html por http y por file://, con y sin red, 320–1280 px, los dos temas.

| Run | Fase | SHA | Vehículo | Resultado | Evidencia |
|---|---|---|---|---|---|
| 01 | verify | 4535f5b | ui | verificado | runs/01-verify-4535f5b/ |

## Criterio → resultado

| Criterio / caso | Resultado | Evidencia (assets/, claves de resultados.json) |
|---|---|---|
| C1 Sin `#home-results` ni `applySearch`/`initSearch` | OK: `homeResults:false`; grep sin coincidencias en js/html/css | DE.*.rama |
| C2 Texto entero a 320/375/768/1280 | OK: `clipped:false`, texto y atajos dentro del botón, sin scroll horizontal (Mac y Win). A 320 pasa a 2 líneas, sin cortar. En main se cortaba | A.boton.*, A-boton-*.png, DE-none-320-main.png |
| C2 Atajo visible | OK: `/` + `⌘K` (Mac) o `Ctrl K` (Win), `aria-keyshortcuts` correcto | A.boton.* |
| C2 Clic/Enter/Espacio/`/`/Ctrl K → paleta con foco en input; Esc → botón | OK en los 5 (Enter y Espacio llegando por Tab) | B.abrir.*, B-paleta-abierta-enter.png |
| C2 Escribir + Enter no recarga | OK: main recarga (`index.html?`, valor borrado); rama mantiene el marcador, la paleta tiene 17 opciones y Enter navega al resultado seleccionado | C.main/C.rama, C-paleta-docker.png |
| C3 Hero sin actividad igual que main | OK a 1280 (676 px los dos). A 320: +39 px por la fila de atajos (decisión del PR) | DE.*.none.*, DE-none-*.png |
| C3 Con actividad: compacto, «Seguir viendo» en el primer pantallazo | OK: 1280×800 título en y=488 (main 847); 320×640 en y=546 (main 993) | DE.*.activity.*, DE-activity-*-rama.png |
| C3 Sin destello (CPU ×4, 5 cargas) | OK: 0 frames con el hero entero, http y file://. El atributo ya está cuando entra `.hero__lead`. Control: rama sin actividad y main con actividad, todos los frames con hero entero | F.* |
| C4 Exámenes | OK: 1 curso → 1 fila (main 38); 4 → 4 sin «Ver todos»; 8 → 4 con «Ver todos» → cursos.html, suspendido primero; solo suspendido → 1 | G.*, G-examenes-*.png |
| C4 localStorage corrupto | OK: 0 errores. JSON roto, tipos erróneos, array, entrada null: el inicio pinta y la paleta abre. El script en línea y el módulo coinciden | H.* |
| C5 Empieza aquí vs Rutas | OK: rama 2 + 5 sin repetir ni faltar (main repite 2); con actividad, 7 rutas | I.none/activity |
| C5 Tras repintar por sync (api.github.com interceptado) | OK: marcadores remotos → repinta y sigue sin repetir (main repite); progreso remoto → se oculta «Empieza aquí», 7 rutas y el hero se compacta | I.sync.* |
| C6 file:// sin red, claro y oscuro | OK: hero, Exámenes, rutas, la paleta busca «opcache» dentro del contenido y el foco vuelve | J.*, J-file-offline-*.png |
| C6 axe página entera | OK: 0 críticos y 0 serios en rama y main (8 combinaciones + paleta abierta) | K.* |
| Consola | OK: solo el CORS de manifest.webmanifest por file:// (30) y su `ERR_FAILED` emparejado (30, el mismo request), igual en main | L.*, L-requestfailed-y-docker-main.txt |
| Regresión: paleta del header | Igual que main: clic, Ctrl K, 17 opciones para «docker», Esc → trigger | M.header.* |
| Regresión: estanterías | innerHTML idéntico a main en Seguir viendo, Novedades, Destacados, Ruta en marcha y Repaso (3 estados) | M.estanterias.* |
| Gates | validar «Sin errores.»; node --test 384/0/2 todo; CI tests, validar y offline en verde | gates-*.txt |

## Observaciones (no bloquean el criterio; el principal decide)
1. `sw.js` sigue en `VERSION = "v111"`, igual que main, aunque las notas del issue piden subirla. El PR toca módulos, CSS e index.html del shell.
2. Una clave `academia-quiz-<curso>` corrupta (p. ej. `5`) hace que el curso salga en Exámenes como suspendido: «Go desde cero · Examen: undefined/26». La etiqueta `undefined` ya viene de `statusOf`. Lo nuevo es que el filtro saca la estantería solo con eso (H.wrongTypes).
3. `academia-reading = [1,2]` cuenta como actividad: el hero se compacta sin «Seguir viendo». El script en línea y el módulo coinciden.

## No cubierto
Lector de pantalla real; sync contra GitHub real (se simuló); offline por http con SW (lo cubre verificar-offline en CI).

Residuos: ninguno fuera de `.qa-evidence/` (ignorada). Perfil de Chrome borrado y servidores parados.
Repetir: `./command.sh`.
