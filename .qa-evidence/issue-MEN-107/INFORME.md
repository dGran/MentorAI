# QA funcional · MEN-107 · PR #225 · 885dedb

Datos: ninguno; la lección es estática y el narrador solo guarda estado en memoria.
Entorno: Chrome 158 para macOS, voz Mónica, `http://127.0.0.1:8002` (un puerto sin uso previo: en 8000 el service worker servía el módulo viejo). Se comprobó que la página ejecuta el código de la rama (`cancelEngine` y `READ_AS_WRITTEN` presentes).

| Caso | Resultado | Evidencia |
|---|---|---|
| Reproducción del issue (v119: 3 de 6 saltos atascados) | ✅ ya no falla | 6 de 6 saltos que cortan una frase sonando empiezan su frase de destino a los 152-158 ms, sin errores (`runs/01-verify-885dedb/assets/reproduccion-y-criterio-01-saltos.json`) |
| 1. Tras saltar con la barra, la lectura sigue desde la frase de destino | ✅ | Mismo fichero: el porcentaje coincide con el salto y la frase de destino suena |
| 2. Cerrar y volver a pulsar «Escuchar» enseguida | ✅ | Cerrado mientras sonaba; el título empieza 154 ms después de pedirlo (`criterio-02-cerrar-y-escuchar.json`) |
| 3. No regresión: pausar, reanudar, cerrar y el final | ✅ | `criterio-03-y-review-pausa.json` y `criterio-03-final.json`: en pausa no se pide ninguna frase; reanudar sigue; al 99,9 % se lee la última frase y la barra se va a los 5,9 s |
| Review, a confirmar: saltar con el narrador en pausa | ✅ cerrado | En pausa Chrome da `speaking: true`, así que la espera se aplica; la frase de destino empieza a los 153 ms (`criterio-03-y-review-pausa.json`) |
| Review, bloqueante arreglado: lección guardada antes de v120 | ✅ | Sin `MentorAI.Pronunciation`, «Escuchar» lee el texto tal cual, sin errores (`review-leccion-guardada-sin-modulo.json`) |
| Gates | ✅ | `gates.txt` |

No medido aquí: el segundo plano justo después de un salto. El arnés no puede ocultar la pestaña; lo cubre `narrador-reproduccion.test.js` con un `document.hidden` falso.
