"use strict";
const fs = require("fs");
const { BRANCH, FILE, BRANCH_ROOT, ASSETS, withBrowser, newPage, shot, loadGlobals } = require("./lib");
const { paletteState, openWithClick, clearAndType, waitIndexSettled } = require("./palette-helpers");

const results = [];
const check = (id, isOk, detail) => {
  results.push({ id, ok: Boolean(isOk), detail });
  console.log(`${isOk ? "OK  " : "FAIL"} ${id} ${detail !== undefined ? JSON.stringify(detail).slice(0, 600) : ""}`);
};
const titlesOf = (s) => s.groups.flatMap((g) => g.rows).map((r) => r.title);

(async () => {
  const data = loadGlobals(BRANCH_ROOT, ["tutorials/manifest.js", "tutorials/courses.js", "tutorials/paths.js"]);
  const lessonsOf = (c) => (c.modules ? c.modules.flatMap((m) => m.lessons) : c.lessons);
  const inCourse = new Set(data.MENTORAI_COURSES.flatMap(lessonsOf));
  const path = data.MENTORAI_PATHS[2];
  const course = data.MENTORAI_COURSES.find((c) => c.slug === "k8s-para-devs");
  const article = data.ACADEMIA_TUTORIALS.find((t) => t.slug === "config-y-entornos");
  const lessonSlug = "postgres-jsonb";
  const lesson = data.ACADEMIA_TUTORIALS.find((t) => t.slug === lessonSlug);
  check("datos de prueba: config-y-entornos es artículo y postgres-jsonb es lección", !inCourse.has(article.slug) && inCourse.has(lessonSlug));

  await withBrowser(async (context) => {
    {
      const page = await newPage(context, { indexMode: "abort" });
      await page.goto(BRANCH + "rutas.html");
      await openWithClick(page);
      await clearAndType(page, "kubernetes");
      await page.waitForFunction(() => document.querySelector(".search-palette__status").textContent.includes("No se pudo"), null, { timeout: 25000 });
      let s = await paletteState(page);
      const titlesFailed = titlesOf(s);
      await shot(page, "indice-fallido-reintentar");
      check("índice abortado: «No se pudo buscar…» + Reintentar y títulos conservados", s.statusText.startsWith("No se pudo buscar dentro de las lecciones") && (await page.isVisible(".search-palette__retry")) && titlesFailed.length > 0, { status: s.statusText, titles: titlesFailed.length });
      await page.waitForTimeout(700);
      s = await paletteState(page);
      check("región viva incluye el fallo", s.live.includes("No se pudo buscar"), s.live);
      const requestsAfterFail = page.log.indexRequests.length;
      await page.type("#search-palette-input", " docker");
      await page.waitForTimeout(400);
      await page.fill("#search-palette-input", "kubernetes");
      await page.waitForTimeout(400);
      check("teclear tras el fallo no vuelve a pedir el índice", page.log.indexRequests.length === requestsAfterFail, { before: requestsAfterFail, after: page.log.indexRequests.length });
      page.indexState.mode = "ok";
      await page.click(".search-palette__retry");
      await waitIndexSettled(page);
      s = await paletteState(page);
      await shot(page, "indice-reintentado-ok");
      const titlesAfter = titlesOf(s);
      check("Reintentar pide de nuevo, carga y conserva títulos", page.log.indexRequests.length === requestsAfterFail + 1 && s.statusText === null && titlesFailed.every((t) => titlesAfter.includes(t)) && s.isFocusInInput, { requests: page.log.indexRequests.length, after: titlesAfter.length, before: titlesFailed.length, focusInInput: s.isFocusInInput });
      const errors = page.log.errors.filter((e) => !/search-index|ERR_FAILED|Failed to load resource/.test(e));
      check("consola: solo el error de red provocado", errors.length === 0, page.log.errors);
      await page.close();
    }

    {
      const page = await newPage(context, { indexDelayMs: 60000 });
      await page.goto(BRANCH + "index.html");
      await openWithClick(page);
      await clearAndType(page, "kubernetes");
      const started = Date.now();
      await page.waitForFunction(() => document.querySelector(".search-palette__status").textContent.includes("No se pudo"), null, { timeout: 30000 }).catch(() => null);
      const s = await paletteState(page);
      check("índice que no responde: no se queda en «Buscando…» (plazo)", s.statusText?.startsWith("No se pudo"), { seconds: Math.round((Date.now() - started) / 1000), status: s.statusText });
      await page.close();
    }

    const linkCases = [
      { kind: "ruta", query: path.title, href: `rutas.html#ruta-${path.slug}`, verify: (slug) => `#ruta-${slug}`, slug: path.slug, group: "Rutas" },
      { kind: "curso", query: course.title, href: `curso.html?slug=${course.slug}`, group: "Cursos", landing: course.title },
      { kind: "artículo", query: article.title, href: `tutorials/${article.slug}.html`, group: "Artículos", landing: article.title },
      { kind: "lección", query: lesson.title, href: `tutorials/${lesson.slug}.html`, group: "Lecciones", landing: lesson.title },
    ];
    for (const [originName, base] of [["http", BRANCH], ["file", FILE]]) {
      for (const from of ["index.html", "tutorials/contenedor-di.html"]) {
        for (const item of linkCases) {
          const page = await newPage(context);
          await page.goto(base + from);
          await openWithClick(page);
          await clearAndType(page, item.query);
          await waitIndexSettled(page);
          const s = await paletteState(page);
          const group = s.groups.find((g) => g.head.startsWith(item.group));
          const row = group?.rows.find((r) => r.title === item.query);
          if (!row) {
            check(`${originName} desde ${from}: ${item.kind} aparece`, false, { groups: s.groups.map((g) => g.head) });
            await page.close();
            continue;
          }
          await Promise.all([page.waitForURL((url) => !url.href.endsWith(from), { timeout: 8000 }).catch(() => null), page.click(`#${row.id}`)]);
          await page.waitForLoadState("load");
          await page.waitForTimeout(300);
          const expected = new URL(item.href, base).href;
          const landed = await page.evaluate(({ slug, kind }) => {
            if (kind === "ruta") return Boolean(document.getElementById(`ruta-${slug}`));
            return document.querySelector("h1")?.textContent.trim();
          }, { slug: item.slug, kind: item.kind });
          const isOk = page.url() === expected && (item.kind === "ruta" ? landed === true : landed?.includes(item.landing));
          check(`${originName} desde ${from}: ${item.kind} → ${item.href}`, isOk, { url: page.url(), expected, landed, errors: page.log.errors });
          if (originName === "file" && from.startsWith("tutorials") && item.kind === "lección") await shot(page, "enlace-file-desde-tutorial-a-leccion");
          await page.close();
        }
      }
    }

    {
      const page = await newPage(context);
      await page.goto(BRANCH + "index.html");
      const reading = ["contenedor-di", "postgres-jsonb", "config-y-entornos", "k8s-objetos", "rabbitmq"];
      await page.evaluate((slugs) => {
        const now = Date.now();
        const map = {};
        slugs.forEach((slug, i) => (map[slug] = { percent: 40 + i, updatedAt: now - i * 1000 }));
        map["tests-que-no-estorban"] = { percent: 95, updatedAt: now + 5000 };
        localStorage.setItem("academia-reading", JSON.stringify(map));
        localStorage.setItem("academia-progress", JSON.stringify(["postgres-jsonb"]));
      }, reading);
      await page.reload();
      await page.waitForTimeout(300);
      await openWithClick(page);
      const s = await paletteState(page);
      await shot(page, "paleta-vacia-seguir-viendo");
      const recent = s.groups.find((g) => g.head === "Seguir viendo");
      const pages = s.groups.find((g) => g.head === "Ir a");
      const expectedRecent = ["contenedor-di", "config-y-entornos", "k8s-objetos"].map((slug) => data.ACADEMIA_TUTORIALS.find((t) => t.slug === slug).title);
      check("paleta vacía: «Seguir viendo» = 3 últimas en curso (sin acabadas ni hechas)", recent && JSON.stringify(recent.rows.map((r) => r.title)) === JSON.stringify(expectedRecent), { got: recent?.rows.map((r) => r.title), expectedRecent });
      check("paleta vacía: accesos a Rutas, Cursos y Artículos", pages && JSON.stringify(pages.rows.map((r) => r.title)) === '["Rutas","Cursos","Artículos"]' && pages.rows.every((r) => /\.\/(rutas|cursos|articulos)\.html$/.test(r.href)), pages?.rows);
      check("paleta vacía: sin índice y sin preselección", page.log.indexRequests.length === 0 && s.selected === null, { req: page.log.indexRequests.length, selected: s.selected });
      await page.keyboard.press("ArrowDown");
      const s2 = await paletteState(page);
      await Promise.all([page.waitForURL(/tutorials\//, { timeout: 5000 }).catch(() => null), page.keyboard.press("Enter")]);
      check("paleta vacía: ↓ + Enter abre «Seguir viendo»", page.url().endsWith("tutorials/contenedor-di.html"), { selected: s2.selected, url: page.url() });
      await page.close();
    }

    {
      const page = await newPage(context, { viewport: { width: 375, height: 700 } });
      await page.goto(BRANCH + "tutorials/contenedor-di.html");
      await openWithClick(page);
      await clearAndType(page, "datos");
      await waitIndexSettled(page);
      await page.click(".search-palette__option--more >> nth=-1");
      await page.waitForTimeout(300);
      const geometry = await page.evaluate(() => {
        const dialog = document.getElementById("search-palette").getBoundingClientRect();
        const close = document.querySelector(".search-palette__close");
        const closeRect = close.getBoundingClientRect();
        const region = document.querySelector(".search-palette__results");
        return { dialog: dialog.toJSON(), vw: innerWidth, vh: innerHeight, closeVisible: closeRect.width > 0 && closeRect.top >= 0 && closeRect.right <= innerWidth, regionScrollable: region.scrollHeight > region.clientHeight, bodyOverflow: document.body.style.overflow };
      });
      await page.evaluate(() => (document.querySelector(".search-palette__results").scrollTop = 2000));
      const scrolled = await page.evaluate(() => [document.querySelector(".search-palette__results").scrollTop, window.scrollY]);
      await shot(page, "hoja-375-scroll");
      check("<560 px: hoja a pantalla completa con «Cerrar» visible y scroll interno", Math.abs(geometry.dialog.width - geometry.vw) < 1 && Math.abs(geometry.dialog.height - geometry.vh) < 1 && geometry.dialog.top === 0 && geometry.closeVisible && geometry.regionScrollable && scrolled[0] > 0 && geometry.bodyOverflow === "hidden", { geometry, scrolled });
      await page.click(".search-palette__close");
      const afterClose = await page.evaluate(() => [document.getElementById("search-palette").open, document.body.style.overflow]);
      check("<560 px: «Cerrar» cierra y libera el scroll", afterClose[0] === false && afterClose[1] === "", afterClose);
      await page.setViewportSize({ width: 320, height: 640 });
      await openWithClick(page);
      await shot(page, "hoja-320-vacia");
      const g320 = await page.evaluate(() => [document.getElementById("search-palette").getBoundingClientRect().width, innerWidth, document.documentElement.scrollWidth]);
      check("320 px: hoja ocupa el ancho sin desborde", g320[0] === g320[1] && g320[2] <= g320[1], g320);
      await page.setViewportSize({ width: 600, height: 800 });
      await page.waitForTimeout(200);
      const g600 = await page.evaluate(() => document.getElementById("search-palette").getBoundingClientRect().toJSON());
      await shot(page, "paleta-600");
      check("≥560 px: panel centrado, no pantalla completa", g600.width < 600 && g600.top > 0, g600);
      check("consola sin errores (hoja)", page.log.errors.length === 0, page.log.errors);
      await page.close();
    }
  });
  fs.writeFileSync(`${ASSETS}/04-failure-links-empty.json`, JSON.stringify(results, null, 1));
})();
