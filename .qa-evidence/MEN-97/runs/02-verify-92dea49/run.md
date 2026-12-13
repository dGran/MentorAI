# Run 02 — verify (rama header-sin-desbordes)
- Fecha: 2026-12-13T08:22:04Z
- Commit: 92dea49 · al cerrar: 92dea49
- Rama/base: header-sin-desbordes → main
- Entorno: http://127.0.0.1:8152 y file:///Users/davidgran/projects/mentorai-wt-men97; mismo navegador y aislamiento que el run 01
- Vehículo: ui
- Resultado: regresión (criterios del issue en verde; defecto nuevo en el código en línea de los títulos `.compare__col h4`)
- Exit/status: 330 vistas por modo, 0 desbordes, 0 errores de consola

## Observado
- 9 páginas × 11 anchos × 2 temas, más «Repaso (120)» y «Repaso (999)»: sin scroll horizontal, sin hijos del header fuera ni enlaces partidos, por http y por file://. Hueco para la lupa ≥ 66 px (peor caso: Repaso (999) a 640, oscuro).
- 561-1023: Inicio, Rutas, Cursos, Artículos, Repaso, tema y Menú; Perfil y Sin conexión, en el drawer. Desde 1024, 7 enlaces y sin hamburguesa.
- Activo: curso.html y tdd-ciclo → «Cursos»; composer → «Artículos»; con is-active y sin aria-current, también en el drawer.
- Breadcrumb a 320/375: «Inicio > TDD y fundamentos de testing», sin desborde; a 561+, completo.
- Teclado (375-1023, http y file): Tab recorre el header sin foco fuera de pantalla; Enter abre el drawer con el foco en «Inicio»; Tab queda atrapado; Esc y «Cerrar» lo cierran con el foco de vuelta en Menú; Enter sobre «Perfil» navega.
- axe: 0 hallazgos críticos o serios nuevos en estado cerrado (63 = 63); los del drawer a 600+ son los mismos de la página. Contraste del nav y del drawer entre 6,51 y 10,13.
- Código en línea (369 lecciones a 320/600/768/1024/1280): 0 lecciones con desborde, 0 code saliéndose, 0 code de tabla partidos (1427). Code corto partido: 572 → 6 a 320, 19 → 1 a 600, 9 → 0 a 768.
- **Defecto:** los code dentro de `.compare__col h4` (flex) se parten aunque caben: `match` → «matc|h» a 1024 (rust-pattern-matching); `?cursor=eyJpZCI6MTI4fQ` y `?pagina=2&por_pagina=20` en 2-3 líneas de 1024 a 1920 (rest-diseno-de-urls). En main salen en una línea.

## Evidencias
- `assets/comparativa-index-light.png`: header de inicio antes y después de 561 a 1024 px, en claro.
- `assets/comparativa-repaso999-dark.png`: «Repaso (999)» en curso y lección, en oscuro.
- `assets/comparativa-leccion-articulo-dark.png`: sección activa y breadcrumb a 320.
- `assets/teclado/drawer-*.png`: el drawer abierto con teclado, con el foco en «Inicio» y la sección activa.
- `assets/codigo-en-linea/largo-*`, `corto-*` y `tabla-*`: code largo partido dentro del párrafo, code corto entero y code de tabla sin partir (las del run 01 son el antes). A 320, las capturas de tabla dejan ver el drawer fuera de pantalla porque la tabla, que tiene scroll propio, es más ancha que el viewport; pasa igual en main.
- `assets/codigo-en-linea/caso-rest-diseno-de-urls-{1024,1280}.png`, `caso-rust-pattern-matching-1024.png` y `compare-h4-rango.txt`: el defecto (el antes, en el run 01).
- `assets/resumen-barrido.txt`, `assets/sweep-*.json`, `assets/teclado.json`, `assets/axe.json` y `assets/codigo-en-linea/inline-*.json`.

## No probado
- Lector de pantalla real. Teclado con el drawer abierto mientras cambia el ancho.
