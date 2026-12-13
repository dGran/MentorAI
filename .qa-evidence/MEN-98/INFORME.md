# MEN-98 — QA funcional del PR #211 (rama motor-de-busqueda)

**Veredicto actual (run 02, bc25169): APROBADO.** F1 está corregido: el peor caso por pulsación baja a 12 ms y ninguna pulsación pasa de 50 ms. No hay regresiones.

Veredicto anterior (run 01, c775151): RECHAZADO por F1.

Runs:
- `runs/01-verify-c775151/`: tabla completa en `run.md`.
- `runs/02-verify-bc25169/`: verificación del arreglo de F1 y regresión completa. Reproducción con `command.sh`; los scripts están en `scripts/`.

## Fallo F1: una pulsación en el inicio tarda más de 50 ms cuando la consulta lleva un término de una letra

Tiempo del handler `input` en Chrome, mediana de 5 repeticiones con el índice ya cargado:

| Consulta | Rama | Main |
|---|---|---|
| CI/C | 53 ms | 9 ms |
| contenedor c | 56 ms | 5 ms |
| sql c | 70 ms | 4 ms |
| CI/C/D | 89 ms | 9 ms |

En Node, con fragmentos y la mejor de 3 ejecuciones: «sql c» tarda 94 ms y «CI/C/D», 123 ms, frente al tope de 50 ms del criterio. La causa es `Search.fragmento` con un término de una letra: entre 54 y 117 ms, frente a 5-9 ms del motor. Ocurre de camino al escribir «CI/CD» (Q09) o «sql con...». En Artículos no pasa (9 ms o menos), porque allí no se generan fragmentos.

**Pasos:** abre http://localhost:8153/index.html y espera a que cargue el índice (escribe cualquier cosa). Escribe `sql c` y mide el evento `input` (`scripts/qa211c.js`).

## Observaciones (no son fallos de este PR)

- **Enter en el buscador del inicio recarga la página** (index.html?) y vacía la consulta. Pasa igual en main: el form role=search no tiene manejador de submit.
- **Tarea larga al llegar el índice:** 144-207 ms, mientras se prepara el índice de palabras. En main son unos 160 ms solo en red lenta.
- **Prefijos:** «año» resalta «tamaño» (final de compuesto). «rest» completa a restricciones, restaurado o Restart, porque sus coincidencias por prefijo superan a las de palabra entera. Con «api rest», Artículos muestra 5 artículos que no hablan de REST; main muestra los mismos 5.
- **Ruido del entorno:** por file://, Chrome bloquea manifest.webmanifest (CORS). Es preexistente y ajeno a la búsqueda.
