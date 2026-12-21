# QA de MEN-108: presentación piloto de gk-behat-primeros-pasos

Rama `MEN-108-presentacion-piloto` en `efe372d`, servida en local con un servidor estático en Node (`servidor.js`, puerto 8011), y por `file://`.
Chrome sin interfaz, con un perfil temporal fuera de `/tmp` que se borra al terminar.
Sin datos reales: cada ejecución usa un perfil limpio. El curso se guarda y se consulta sin red dentro de ese perfil.

| Criterio | Resultado | Evidencia |
|---|---|---|
| 1. Recorre la lección y se niega ante lo que no sabe convertir | ✅ | `runs/01-verify-efe372d/assets/criterio-01-04-generador.txt`: `--comprobar` da «cuadra, 57»; `--indice` de `gk-que-es-bdd` marca 2 diagramas |
| 1. El usuario aprueba antes de publicar | ✅ | aprobado en el chat el 2026-12-21, antes de crear la Release |
| 2. «Ver presentación»: teclado, botones, «N de 57», nombre accesible, anuncio | ✅ | `salida.txt` (C2-visor-light/dark): flechas, Inicio/Fin, foco en «anterior» al final, Escape cierra y devuelve el foco |
| 2. Los dos temas con contraste AA | ✅ | `salida.txt` (C2-contraste-*): 79 textos medidos por tema en 7 diapositivas, mínimo 6,23 (claro) y 7,56 (oscuro), ninguno por debajo; capturas `light-*.png` y `dark-*.png` |
| 2. Funciona por `file://` | ✅ | C2-file, `file-02.png` |
| 2. Sin red, en un curso guardado | ✅ | C2-C3-sin-red: guardado desde `cursos.html`; los datos de la presentación están en caché y el visor llega a «2 de 57» sin red |
| 2. Lección sin presentación igual que hoy | ✅ | C2-sin-presentacion, `sin-presentacion.png`: solo Escuchar, Completado, Reiniciar y Proponer mejora |
| 3. «Descargar .pptx» baja el mismo contenido de la Release | ✅ | `criterio-03-descarga-release.txt`: 302 → 200, `attachment`, 192 459 bytes, mismo sha256 que el generado |
| 3. Validación de esquema y python-pptx | ✅ | review del PR: `validate.py` PASSED, python-pptx 57 diapositivas |
| 3. Se abre en PowerPoint y Keynote sin avisos | ⏳ usuario | en esta máquina no hay ninguno de los dos |
| 3. Sin red, la descarga se indica como no disponible | ✅ | C2-C3-sin-red: «Descargar .pptx · sin conexión», sin `href`, `aria-disabled=true`; `sin-red-acciones.png` |
| 4. Huella y `--desfasados` | ✅ | `criterio-01-04-generador.txt`: al día con exit 0; con la huella alterada lista la lección y sale con 1 |
| Sin errores de página | ✅ | `sin-errores`: ninguno en http, `file://` ni sin red |

Repetir: `.qa-evidence/issue-MEN-108/command.sh`.
