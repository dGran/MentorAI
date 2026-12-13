# Tanda 2026-12-13 — buscador global (MEN-96 → MEN-100)

> **Veredicto (2026-12-13): cerrada, 6/6 desplegados** (Pages v107 → v115, con v109, v113 y v114 de los cursos
> en paralelo). Sin paradas por criterio. QA rechazó a la primera 3 de 6 (MEN-98 rendimiento, MEN-95 axe y
> fragmento duplicado, MEN-100 desborde a 320 px): en los tres el arreglo fue acotado y el run 02 aprobó con el
> mismo escenario. Decisiones del usuario durante la tanda: «Ver todos» de Cursos/Rutas despliega en la paleta
> (MEN-95) y recuento estricto en Artículos (MEN-100). Seguimiento: MEN-101 (partir `catalog-filters.js`) y
> MEN-102 (datos raros de `localStorage` en el inicio). Lección: un módulo compartido nuevo deja sin cargar
> las lecciones escritas en paralelo; `validar.js` lo caza al cruzar la rama con `main`.

## 1. Estado de partida, medido hoy

- `main` en `2fa4a49` (= `origin/main`), árbol limpio. Producción en `v106`.
- `node scripts/validar.js`: «Sin errores.» `node --test 'scripts/tests/**/*.test.js'`: 148/148 (Node 26.13.1).
- `verificar-offline.js` no se mide en local: esta máquina (macOS) no tiene `google-chrome` en el PATH. Lo cubre
  CI en cada PR; el QA de cada issue usa Playwright con el Chromium de `~/Library/Caches/ms-playwright`.
- `board.sh check`: sin incidencias. PRs abiertos: 0.
- Issues (todos `open`, `Backlog`, sin rama ni PR, autor el usuario): MEN-96 y MEN-97 sin bloqueantes; MEN-98 ←
  MEN-96; MEN-95 ← MEN-98, MEN-97; MEN-99 ← MEN-95; MEN-100 ← MEN-95 (grafo leído de vuelta con `blockers`).
- Reproducción: los defectos salen del QA y la auditoría del 2026-12-12 contra `2fa4a49`, el mismo `main` de hoy
  (`scratchpad/qa-buscador/informe.md`, batería de 42 consultas: 23 pasan; `scratchpad/ux-audit/informe.md`).

**Sobre las dependencias:** el bloque está encadenado; solo MEN-96 y MEN-97 están libres. Se acepta igualmente
porque el usuario lo pidió así y está presente: cada issue entra cuando sus bloqueantes están desplegados, y se
vuelve a comprobar con `blockers` antes de tomarlo.

## 2. Línea de no colisión

Track vivo en paralelo: cuatro cursos nuevos (ramas `feat/curso-*`), que tocan `tutorials/*.html` nuevos,
`manifest.js`, `courses.js`, `paths.js`, `quizzes.js`, `checks.js`, `practica.js`, `quiz-summary.js`,
`search-index.js` y `sw.js` (VERSION). Solape con la tanda: `search-index.js` (MEN-96 cambia su formato) y
`VERSION`. Regla: el índice se **regenera** al rebasar sobre `main` justo antes de cada merge, nunca se resuelve
a mano, y `VERSION` se fija en ese mismo momento (la de `main` + 1).
Puertos: QA de la tanda 8150-8159 (un puerto por issue: MEN-96 8151, MEN-97 8152, MEN-98 8153, MEN-95 8154,
MEN-99 8155, MEN-100 8156); revisores, sin servidor. Servir con un `ThreadingHTTPServer` (el `http.server` de
Python 3.9 corta ráfagas de ~30 scripts).

## 3. Orden

MEN-96 (índice) y MEN-97 (header) en paralelo → MEN-98 (motor; la batería de 42 consultas entra como test y es la
red del resto) → MEN-95 (paleta) → MEN-99 (inicio) y MEN-100 (Artículos) en paralelo.

## 4. Límites declarados

Entra todo lo que piden los criterios de los seis issues. Fuera: orden del listado de Cursos (UI-07), búsqueda
por frase y corrección de erratas (H17), y lectores de pantalla reales (no hay en esta máquina).

## 5. Criterio de parada

Primer rojo sin arreglo evidente; un criterio inviable o falso (se comenta en el issue y se para); cualquier
decisión de producto o diseño no cubierta por los criterios (se anota y se sigue con lo independiente); borrar
algo no acordado; dos intentos seguidos con el mismo fallo sin evidencia nueva. Límite: 5 intentos por nodo,
20 ciclos, sin límite de tiempo.

## 6. Decidido por el usuario al lanzar (2026-12-13)

- Crear los 6 issues «tal cual», con prioridades y dependencias propuestas.
- Automerge: «Automerge (Recomendado)» — si pasan gates, review fresco y QA con evidencias, squash + verificación
  de Pages sin esperar; las evidencias quedan enlazadas en el PR.
- Límite: «Sin límite». Freno de uso: ninguno.
- El inicio: «Botón que abre la paleta» y hero compacto con actividad.
- Implementadores en subagente, cada uno en su worktree: commitean en local (sin push); el orquestador empuja, abre PR y mergea; los revisores solo leen.

## Registro

| Issue | PR | Merge | Carril | Claridad | Vueltas de review | Bloqueantes | QA | Correcciones del usuario |
|---|---|---|---|---|---|---|---|---|
| MEN-96 | #208 | aafccc6 (squash), Pages v107 verificada | completo (subagente) | alta | 1 (0 bloqueantes) | — | APROBADO, 7/7 contra main | — |
| MEN-97 | #209 | 666379f (squash), Pages v108 verificada | completo (subagente) | alta | 3 (0 bloqueantes; 1 regresión de `code` en línea corregida tras review, 2 rechazos de QA en títulos de `.compare`) | — | APROBADO en run 05 | — |
| MEN-98 | #211 | 2aa5a0c (squash), Pages v110 verificada | completo (subagente) | alta | 4 vueltas (2 bloqueantes de diseño B1/B2 en la 1.ª; recomendaciones de API en la 3.ª) | — | RECHAZADO run 01 (F1 rendimiento) → APROBADO run 02 | — |
| MEN-95 | #214 | 3d1dd00 (squash), Pages v111 verificada | completo (subagente) | alta | 3 (1 bloqueante axe en la 1.ª + rediseño parcial: modal.js compartido; 1 «a confirmar» decidido por el usuario: «Ver todos» de Cursos/Rutas despliega en la paleta) | scrollable-region-focusable | RECHAZADO run 01 (H1 axe en la píldora, H2 fragmento duplicado de MEN-98) → APROBADO run 02 | 1 (Ver todos) |
| MEN-99 | #215 | 4564af0 (squash), Pages v112 verificada | completo (subagente) | alta | 1 (0 bloqueantes; 2 recomendaciones aplicadas: destello del hero y rutas aisladas; risk-hunter destapó regresión tras sync, corregida) | — | APROBADO run 01 | — |
| MEN-100 | #216 | 93766c2 (squash), Pages v115 verificada | completo (subagente) | alta | 2 (rediseño del panel con `Drawer.create` verificado por revisor fresco del delta) | — | RECHAZADO run 01 (desborde a 320 px con consulta larga sin espacios) → APROBADO run 02 | 1 (recuento estricto) |
