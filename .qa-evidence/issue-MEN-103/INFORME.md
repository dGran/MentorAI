# QA funcional · MEN-103 · PR #223 · ac63e08

Datos: ninguno; la lección es estática y el narrador no escribe nada salvo el estado en memoria.

| Criterio | Resultado | Evidencia |
|---|---|---|
| 1. Diccionario `.js` global sin `fetch`, sustitución de palabra completa | ✅ | Chrome carga 251 entradas por `loadData`; «Behat» → «bijat», «.feature» → «punto fícher» (`runs/01-verify-ac63e08/assets/criterio-01-02-03-chrome-lectura.json`); escucha del usuario: «suena bien» |
| 2. Pausas tras títulos y entre bloques | ✅ | 706 ms tras h1/h2, 354-356 ms entre párrafos y tras el aviso de código (mismo fichero); el h3 lo fija `narrador-texto.test.js` |
| 3. Bloque de código anunciado, no leído | ✅ | «Bloque de código.» en la secuencia (mismo fichero) |
| 4. No regresión: pausa, reanudar, barra, porcentaje, cerrar | ✅ | `criterio-04-controles.json`; voz por defecto sin español: `narrador-reproduccion.test.js` |
| Escucha en la app | ✅ | El usuario escuchó la lección en Chrome por `file://` y pidió ajustar Behat, composer y feature (b307c6f, ac63e08); tras el ajuste: «suena bien» |
| Gates | ✅ | `gates.txt` |

No medido aquí: lectura en segundo plano con la pestaña oculta y con el móvil bloqueado (el arnés no puede ocultar la pestaña). Lo cubren `narrador-reproduccion.test.js` con un `document.hidden` falso; en dispositivo real queda sin comprobar.
