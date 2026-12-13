"use strict";
const fs = require("fs");
const { BRANCH, ASSETS, withBrowser, newPage, shot } = require("./lib");
const { paletteState, openWithClick, typeSlowly, clearAndType, waitIndexSettled } = require("./palette-helpers");

const results = [];
const check = (id, isOk, detail) => {
  results.push({ id, ok: Boolean(isOk), detail });
  console.log(`${isOk ? "OK  " : "FAIL"} ${id} ${detail !== undefined ? JSON.stringify(detail).slice(0, 700) : ""}`);
};
const heads = (s) => s.groups.map((g) => g.head);
const optionCount = (g) => g.rows.filter((r) => !r.isMore).length;
const LESSON_DETAIL = /^.+ · lección \d+ de \d+ · \d+ min$/;
const ARTICLE_DETAIL = /^Artículo · \d+ min( · .+)?$/;
const COURSE_DETAIL = /^Curso · \d+ lecci(ón|ones) · \d+\/\d+ hechas$/;
const PATH_DETAIL = /^Ruta · \d+ pasos?$/;

(async () => {
  await withBrowser(async (context) => {
    {
      const page = await newPage(context, { indexDelayMs: 1500 });
      await page.goto(BRANCH + "index.html");
      await page.waitForTimeout(500);
      check("abrir la página no pide el índice", page.log.indexRequests.length === 0, page.log.indexRequests.length);
      await openWithClick(page);
      check("abrir la paleta no pide el índice", page.log.indexRequests.length === 0, page.log.indexRequests.length);
      await typeSlowly(page, "d", 50);
      let s = await paletteState(page);
      check("1 letra: línea «Escribe 3 letras…» y sin índice", s.statusText === "Escribe 3 letras para buscar también dentro de las lecciones" && page.log.indexRequests.length === 0, { status: s.statusText, heads: heads(s) });
      check("1 letra: solo títulos (sin fragmentos)", s.groups.every((g) => g.rows.every((r) => !r.fragment)) && s.groups.every((g) => optionCount(g) <= 6), s.groups.map((g) => `${g.head}:${optionCount(g)}`));
      const titleOnly = await page.evaluate(() => {
        const found = MentorAI.SearchEngine.search("da", { isLimitedToTitles: true });
        const normalize = MentorAI.normalize;
        return found.results.every((r) => normalize(r.item.title).includes("da") || (r.item.tags || []).length >= 0);
      });
      await typeSlowly(page, "a", 50);
      s = await paletteState(page);
      await shot(page, "escribir-2-letras");
      const titleHits = s.groups.flatMap((g) => g.rows.filter((r) => !r.isMore)).map((r) => r.title);
      const normalized = await page.evaluate((titles) => titles.map((t) => MentorAI.normalize(t)), titleHits);
      check("2 letras: sigue la línea y no pide índice", s.statusText?.startsWith("Escribe 3 letras") && page.log.indexRequests.length === 0, { status: s.statusText, req: page.log.indexRequests.length });
      check("2 letras: las filas casan por título", normalized.every((t) => /(^|[^a-z0-9ñ])da/.test(t) || t.includes("da")), titleHits.filter((t, i) => !normalized[i].includes("da")));
      await typeSlowly(page, "t", 30);
      s = await paletteState(page);
      await shot(page, "escribir-3-letras-cargando");
      check("3 letras: pide el índice y muestra «Buscando dentro del contenido…»", page.log.indexRequests.length === 1 && s.statusText === "Buscando dentro del contenido…", { status: s.statusText, req: page.log.indexRequests.length, heads: heads(s) });
      check("3 letras cargando: primer resultado preseleccionado", s.selected && s.activeDescendant === s.selected.id && s.selected.id === "search-palette-option-0", s.selected);
      await typeSlowly(page, "os", 50);
      await waitIndexSettled(page);
      s = await paletteState(page);
      await shot(page, "escribir-datos-indice-listo");
      check("índice llegado: sin línea de estado", s.statusText === null, { status: s.statusText });
      check("índice pedido una sola vez al seguir tecleando", page.log.indexRequests.length === 1, page.log.indexRequests.length);
      check("grupos en orden Rutas, Cursos, Artículos, Lecciones", JSON.stringify(heads(s).map((h) => h.replace(/\d+$/, ""))) === JSON.stringify(["Rutas", "Cursos", "Artículos", "Lecciones"]), heads(s));
      check("máximo 6 por grupo con «Ver todos (N)»", s.groups.every((g) => optionCount(g) <= 6) && s.groups.filter((g) => optionCount(g) === 6).every((g) => g.rows.at(-1).isMore && /^Ver todos \(\d+\)$/.test(g.rows.at(-1).title)), s.groups.map((g) => `${g.head}:${optionCount(g)}:${g.rows.at(-1).title}`));
      const byHead = Object.fromEntries(s.groups.map((g) => [g.head.replace(/\d+$/, ""), g]));
      const lessonRows = byHead.Lecciones.rows.filter((r) => !r.isMore);
      check("cada lección con curso · posición · minutos", lessonRows.every((r) => LESSON_DETAIL.test(r.detail)), lessonRows.map((r) => r.detail));
      check("artículo dice «Artículo · min»", byHead["Artículos"].rows.filter((r) => !r.isMore).every((r) => ARTICLE_DETAIL.test(r.detail)), byHead["Artículos"].rows.map((r) => r.detail));
      check("curso dice lecciones y progreso", byHead.Cursos.rows.filter((r) => !r.isMore).every((r) => COURSE_DETAIL.test(r.detail)), byHead.Cursos.rows.map((r) => r.detail));
      check("ruta dice pasos", byHead.Rutas.rows.filter((r) => !r.isMore).every((r) => PATH_DETAIL.test(r.detail)), byHead.Rutas.rows.map((r) => r.detail));
      const engineOrder = await page.evaluate(() => {
        const found = MentorAI.SearchEngine.search("datos");
        const g = MentorAI.SearchEngine.groupByKind(found.results);
        return { course: g.course.slice(0, 6).map((r) => r.item.title), path: g.path.slice(0, 6).map((r) => r.item.title) };
      });
      check("orden dentro del grupo = puntuación del motor (Cursos, Rutas)", JSON.stringify(byHead.Cursos.rows.filter((r) => !r.isMore).map((r) => r.title)) === JSON.stringify(engineOrder.course) && JSON.stringify(byHead.Rutas.rows.map((r) => r.title)) === JSON.stringify(engineOrder.path), engineOrder);
      await page.waitForTimeout(700);
      s = await paletteState(page);
      check("región viva anuncia el número de resultados", /^\d+ resultados: /.test(s.live), s.live);
      check("consola sin errores", page.log.errors.length === 0, page.log.errors);

      for (const [label, query] of [["Lecciones", "datos"], ["Cursos", "datos"], ["Rutas", "pro"]]) {
        await clearAndType(page, query);
        await waitIndexSettled(page);
        s = await paletteState(page);
        const group = s.groups.find((g) => g.head.startsWith(label));
        const more = group.rows.at(-1);
        const total = Number(more.title.match(/\d+/)[0]);
        const urlBefore = page.url();
        await page.click(`#${more.id}`);
        await page.waitForTimeout(400);
        s = await paletteState(page);
        const expanded = s.groups.find((g) => g.head.startsWith(label));
        check(`«Ver todos» de ${label} despliega dentro (${total})`, s.isOpen && page.url() === urlBefore && optionCount(expanded) === total && !expanded.rows.some((r) => r.isMore), { shown: optionCount(expanded), total, focusInInput: s.isFocusInInput, selected: s.selected?.title });
        if (label === "Lecciones") await shot(page, "ver-todos-lecciones-desplegado");
        if (label === "Cursos") await shot(page, "ver-todos-cursos-desplegado");
      }

      await clearAndType(page, "datos");
      await waitIndexSettled(page);
      s = await paletteState(page);
      const lessonsGroup = s.groups.find((g) => g.head.startsWith("Lecciones"));
      const moreId = lessonsGroup.rows.at(-1).id;
      const steps = Number(moreId.split("-").pop());
      for (let i = 0; i < steps; i++) await page.keyboard.press("ArrowDown");
      s = await paletteState(page);
      check("teclado llega a «Ver todos» de Lecciones", s.selected?.id === moreId, s.selected);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(400);
      s = await paletteState(page);
      const lessonsExpanded = s.groups.find((g) => g.head.startsWith("Lecciones"));
      check("Enter en «Ver todos» despliega y la selección se queda en la posición", s.isOpen && optionCount(lessonsExpanded) > 6 && s.selected?.id === moreId, { selected: s.selected, count: optionCount(lessonsExpanded) });

      await clearAndType(page, "datos");
      await waitIndexSettled(page);
      s = await paletteState(page);
      const articleMore = s.groups.find((g) => g.head.startsWith("Artículos")).rows.at(-1);
      check("«Ver todos» de Artículos es enlace a articulos.html?q=", articleMore.href === "./articulos.html?q=datos", articleMore);
      await page.click(`#${articleMore.id}`);
      await page.waitForURL(/articulos\.html\?q=datos/);
      await page.waitForTimeout(500);
      const articles = await page.evaluate(() => ({ value: document.getElementById("catalog-search").value, visible: [...document.querySelectorAll("#cards > *")].filter((c) => !c.hidden && c.getClientRects().length).length, all: document.querySelectorAll("#cards > *").length }));
      await shot(page, "ver-todos-articulos-pagina");
      check("articulos.html?q=datos prellena y filtra", articles.value === "datos" && articles.visible > 0 && articles.visible < articles.all, articles);
      check("consola sin errores tras «Ver todos»", page.log.errors.length === 0, page.log.errors);
      await page.close();
    }

    {
      const page = await newPage(context);
      await page.goto(BRANCH + "index.html");
      await openWithClick(page);
      await clearAndType(page, "zxqwv");
      await waitIndexSettled(page);
      await page.waitForTimeout(700);
      const s = await paletteState(page);
      await shot(page, "sin-resultados");
      check("«zx…» da «Sin resultados»", s.emptyText?.startsWith("Sin resultados para «zxqwv»") && s.groups.length === 0 && s.live === "Sin resultados", { empty: s.emptyText, live: s.live });
      await clearAndType(page, "zx");
      const s2 = await paletteState(page);
      check("«zx» (2 letras) sin coincidencias en títulos", s2.emptyText?.startsWith("Sin resultados") && s2.statusText?.startsWith("Escribe 3 letras"), { empty: s2.emptyText, status: s2.statusText });
      const accents = {};
      for (const q of ["AUTENTICACIÓN", "autenticacion", "Autenticación"]) {
        await clearAndType(page, q);
        await waitIndexSettled(page);
        accents[q] = (await paletteState(page)).groups.flatMap((g) => g.rows.map((r) => r.title)).join("|");
      }
      check("sin acentos ni mayúsculas: mismas filas", new Set(Object.values(accents)).size === 1, Object.values(accents)[0].slice(0, 200));
      await page.close();
    }

    {
      const page = await newPage(context, { indexDelayMs: 2500 });
      await page.goto(BRANCH + "index.html");
      await openWithClick(page);
      await clearAndType(page, "kubernetes");
      await page.waitForTimeout(150);
      let s = await paletteState(page);
      const loading = s.statusText;
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      s = await paletteState(page);
      const chosen = s.selected;
      const rowsBefore = s.groups.flatMap((g) => g.rows).length;
      await shot(page, "seleccion-antes-del-indice");
      await waitIndexSettled(page);
      s = await paletteState(page);
      await shot(page, "seleccion-despues-del-indice");
      const rowsAfter = s.groups.flatMap((g) => g.rows).length;
      check("la selección se mantiene cuando llega el índice (red lenta)", loading?.startsWith("Buscando") && chosen && s.selected?.href === chosen.href && s.selected?.title === chosen.title, { loading, chosen, after: s.selected, rowsBefore, rowsAfter });
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("ArrowUp");
      s = await paletteState(page);
      const total = s.groups.flatMap((g) => g.rows).length;
      check("↑ desde el primero salta al último (cíclico)", s.selected?.id === `search-palette-option-${total - 1}`, s.selected);
      await page.keyboard.press("ArrowDown");
      s = await paletteState(page);
      check("↓ desde el último vuelve al primero", s.selected?.id === "search-palette-option-0", s.selected);
      await page.keyboard.press("ArrowDown");
      s = await paletteState(page);
      const target = s.selected.href;
      await Promise.all([page.waitForURL((url) => !url.href.endsWith("index.html"), { timeout: 5000 }).catch(() => null), page.keyboard.press("Enter")]);
      check("Enter abre el seleccionado", page.url() === new URL(target, BRANCH + "index.html").href, { url: page.url(), target });
      await page.close();
    }

    {
      const page = await newPage(context, { viewport: { width: 1280, height: 700 } });
      await page.goto(BRANCH + "index.html");
      await openWithClick(page);
      await clearAndType(page, "datos");
      await waitIndexSettled(page);
      await page.keyboard.press("Tab");
      const region = await page.evaluate(() => ({ cls: document.activeElement.className, scrollable: document.activeElement.scrollHeight > document.activeElement.clientHeight, top: document.activeElement.scrollTop }));
      for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
      await page.keyboard.press("PageDown");
      await page.waitForTimeout(700);
      const after = await page.evaluate(() => document.querySelector(".search-palette__results").scrollTop);
      check("Tab alcanza la región de resultados y hace scroll con teclado", region.cls.includes("search-palette__results") && region.scrollable && after > region.top, { region, after });
      await page.click("#search-palette-input");
      for (let i = 0; i < 14; i++) await page.keyboard.press("ArrowDown");
      const visibleSelected = await page.evaluate(() => {
        const sel = document.querySelector('[aria-selected="true"]').getBoundingClientRect();
        const box = document.querySelector(".search-palette__results").getBoundingClientRect();
        return sel.top >= box.top - 1 && sel.bottom <= box.bottom + 1;
      });
      check("la fila seleccionada con ↓ queda a la vista (scrollIntoView)", visibleSelected);
      await page.close();
    }

    {
      const page = await newPage(context);
      await page.goto(BRANCH + "index.html");
      await openWithClick(page);
      for (const query of ["X-Accel-Buffering", "hash_equals", "docker-compose"]) {
        await clearAndType(page, query);
        await waitIndexSettled(page);
        const s = await paletteState(page);
        const fragments = s.groups.flatMap((g) => g.rows.filter((r) => r.fragment)).map((r) => r.fragment);
        check(`fragmento resaltado con <mark> en coincidencia de contenido («${query}»)`, fragments.length > 0 && fragments.every((f) => f.includes("<mark>")), fragments.slice(0, 2));
        const duplicated = fragments.filter((f) => /<\/mark><mark>/.test(f));
        check(`fragmento sin texto duplicado («${query}»)`, duplicated.length === 0, duplicated.slice(0, 1));
        const faithful = await page.evaluate((rows) => rows.map(({ href, fragment }) => {
          const slug = href.split("/").pop().replace(".html", "");
          const box = document.createElement("div");
          box.innerHTML = fragment;
          const text = box.textContent.replace(/^…|…$/g, "").replace(/\s+/g, " ").trim();
          const body = String(window.MENTORAI_SEARCH?.[slug] ?? "").replace(/\s+/g, " ");
          return { slug, isFaithful: body.includes(text), marks: [...box.querySelectorAll("mark")].map((m) => m.textContent) };
        }), s.groups.flatMap((g) => g.rows.filter((r) => r.fragment)));
        check(`texto del fragmento = texto original de la lección («${query}»)`, faithful.length > 0 && faithful.every((f) => f.isFaithful), faithful.slice(0, 4));
        if (query === "X-Accel-Buffering") await shot(page, "fragmento-resaltado-x-accel");
      }
      await page.keyboard.press("Escape");
      await page.evaluate(() => document.activeElement.blur());
      await page.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "/", code: "Digit7", shiftKey: true, bubbles: true, cancelable: true })));
      const s = await paletteState(page);
      check("Shift+7 (teclado español, key «/») abre", s.isOpen);
      await page.close();
    }
  });
  fs.writeFileSync(`${ASSETS}/03-search.json`, JSON.stringify(results, null, 1));
})();
