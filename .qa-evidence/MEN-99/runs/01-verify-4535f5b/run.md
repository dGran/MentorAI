# Run 01 — verify

- Fecha: 2026-12-13
- Commit: 4535f5b · al cerrar: 4535f5b (rama `inicio-con-paleta`, worktree mentorai-wt-men99)
- Rama/base: inicio-con-paleta → main (3d1dd00, servido en solo lectura desde /Users/davidgran/projects/mentorai)
- Entorno: http://localhost:8155 (rama) y :8150 (main) con review209/server.py; file:// con y sin red; Chrome headless (Playwright 1.66, channel chrome), SW bloqueados, perfil en ~/.cache/mentorai-qa-tmp borrado en finally; axe 4.14.1
- Datos de partida: localStorage sembrado por escenario (`STATES`/`RAW` en ../../qa215.js); se limpia en cada carga. Sin residuos fuera del perfil temporal.
- Vehículo: ui
- Resultado: verificado

## Esperado
Criterios de MEN-99 y casos obligatorios de la tanda (ver INFORME.md).

## Observado
Ver tabla de INFORME.md; datos crudos en assets/resultados.json y assets/salida-cruda.txt.

## Comando
`../../command.sh`

## Evidencias
- assets/A-boton-{320,375,768,1280}.png — botón con el texto completo y los atajos dentro, en las cuatro anchuras.
- assets/A-main-buscador-375.png / DE-none-320-main.png — antes: el placeholder de main se cortaba a 320 («Busca un tema: índ»).
- assets/B-paleta-abierta-enter.png — paleta abierta tras Tab hasta el botón + Enter, con el foco en su input.
- assets/C-paleta-docker.png — se escribe en la paleta, no en el inicio; Enter navega al resultado seleccionado, no recarga index.
- assets/DE-{none,activity}-{1280,320}-{main,rama}.png — hero igual sin actividad; compacto y «Seguir viendo» visible con actividad.
- assets/G-examenes-*.png — 4 filas como máximo, suspendido primero, «Ver todos».
- assets/J-file-offline-*.png — file:// sin red en claro y oscuro, con y sin actividad; la paleta busca dentro del contenido.
- assets/L-requestfailed-y-docker-main.txt — el único ERR_FAILED es manifest.webmanifest; orden de la paleta de main para «docker».
- assets/gates-*.txt — validar «Sin errores.»; node --test 384 pass, 0 fail, 2 todo.

## No probado
- Lector de pantalla real (solo nombre accesible y axe).
- Sincronización real con GitHub: se simuló interceptando api.github.com y llamando a `MentorAI.Sync.sincronizar({ forzar: true })`.
- Offline por http con service worker (bloqueado por diseño del QA); lo cubre `verificar-offline.js`, verde en CI para 4535f5b.
