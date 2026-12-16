# QA de MEN-104 · vídeo piloto de gk-behat-primeros-pasos

PR #229 · rama `MEN-104-video-piloto` · SHA 80eb270 · Chrome (Playwright, canal `chrome`) contra `python3 -m http.server 8007` y `file://`. El vídeo se carga de la Release real `video-gherkin-bdd`, sin simularla; solo el caso «fichero falla» intercepta la URL con un 404.

Datos: sin escritura. El caso sin red guarda la lección en la caché del service worker con el propio mensaje `SAVE_COURSE` de la app, en un perfil temporal de Playwright que se borra al cerrar.

Repetir: `.qa-evidence/issue-MEN-104/command.sh`.

| Id | Criterio | Resultado | Evidencia |
|---|---|---|---|
| C5/C6-light | Vídeo de la Release encima del texto, con nombre accesible y controles; subtítulos con Enter y Espacio; rótulo visible en el segundo 12 | pasa | runs/01-verify-80eb270/assets/c6-video-arriba-light.png |
| C5/C6-dark | Lo mismo con el tema oscuro | pasa | runs/01-verify-80eb270/assets/c6-video-arriba-dark.png |
| C6-file | Subtítulos por `file://` | pasa | runs/01-verify-80eb270/assets/c6-subtitulos-file.png |
| C6-sin-red | Lección guardada y sin red: sin vídeo, empieza por su párrafo, sin errores | pasa | runs/01-verify-80eb270/assets/c6-sin-red.png |
| C6-falla | MP4 con 404: el bloque se retira, sin errores | pasa | runs/01-verify-80eb270/assets/c6-fichero-falla.png |
| C6-sin-entrada | Una lección sin entrada en `videos.js` no cambia | pasa | runs/01-verify-80eb270/assets/salida.txt |

Salida completa: runs/01-verify-80eb270/assets/salida.txt y resultados.json.

## Medidas contra la Release (2026-12-16)

- `curl -sIL`: 302 → 200, `accept-ranges: bytes`, 65 642 691 bytes.
- Rango a mitad de fichero: 206 en 0,60 s. Primer MB en 0,65 s.
- En Chrome: salto al segundo 600 en 0,42–0,87 s; avanza 2,2 s en 2 s.

## No verificado

- Safari en iOS: no hay WebKit en esta máquina. Lo comprueba el usuario en su iPhone.
