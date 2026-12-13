"use strict";
const fs = require("fs");
const { BRANCH, BRANCH_ROOT, ASSETS, withBrowser, newPage } = require("./lib");
const { openWithClick, clearAndType, waitIndexSettled } = require("./palette-helpers");
const { casesFor } = require(`${BRANCH_ROOT}/scripts/tests/buscador-consultas.js`);

const EXTRA = ["docker compose", "datos", "pro", "kubernetes para desarrolladores", "postgr", "índices", "colas", "eventos rendimiento", "a b c", "ñ", "php", "sql injection"];

(async () => {
  const queries = [...new Set([...casesFor(() => true).map((c) => c.query), ...EXTRA])];
  const rows = [];
  await withBrowser(async (context) => {
    const page = await newPage(context);
    await page.goto(BRANCH + "index.html");
    await page.evaluate(() => MentorAI.Search.cargar());
    await openWithClick(page);
    for (const query of queries) {
      await clearAndType(page, query);
      await waitIndexSettled(page);
      for (let guard = 0; guard < 6; guard++) {
        const expander = await page.$(".search-palette__option--more:not([href])");
        if (!expander) break;
        await expander.click();
        await page.waitForTimeout(50);
      }
      const result = await page.evaluate((q) => {
        const slugOf = (href) => {
          const url = new URL(href, location.href);
          return url.searchParams.get("slug") ?? (url.hash ? url.hash.replace("#ruta-", "") : url.pathname.split("/").pop().replace(".html", ""));
        };
        const palette = {};
        let articlesLink = null;
        for (const group of document.querySelectorAll(".search-palette__group")) {
          const head = group.querySelector(".search-palette__group-head").firstChild.textContent.trim();
          const options = [...group.querySelectorAll('[role="option"]')];
          const more = options.find((o) => o.classList.contains("search-palette__option--more"));
          if (more) articlesLink = { head, href: more.getAttribute("href"), label: more.textContent.trim() };
          palette[head] = { shown: options.filter((o) => !o.classList.contains("search-palette__option--more")).map((o) => slugOf(o.getAttribute("href"))), total: Number(group.querySelector(".search-palette__count")?.textContent ?? 0) };
        }
        const found = MentorAI.SearchEngine.search(q);
        const byKind = MentorAI.SearchEngine.groupByKind(found.results);
        const places = MentorAI.PaletteRows.catalog().places;
        const engine = {
          Rutas: byKind.path.map((r) => r.item.slug),
          Cursos: byKind.course.map((r) => r.item.slug),
          "Artículos": byKind.tutorial.filter((r) => !places.has(r.item.slug)).map((r) => r.item.slug),
          Lecciones: byKind.tutorial.filter((r) => places.has(r.item.slug)).map((r) => r.item.slug),
        };
        return { palette, engine, articlesLink };
      }, query);
      const isLong = query.trim().length >= 3;
      const diffs = [];
      for (const head of ["Rutas", "Cursos", "Artículos", "Lecciones"]) {
        const engine = result.engine[head];
        const palette = result.palette[head];
        const total = palette?.total ?? 0;
        if (total !== engine.length) diffs.push(`${head}: total paleta ${total} vs motor ${engine.length}`);
        const shown = palette?.shown ?? [];
        const expectedShown = head === "Artículos" && engine.length > 6 ? engine.slice(0, 6) : engine;
        if (JSON.stringify(shown) !== JSON.stringify(expectedShown)) diffs.push(`${head}: orden/contenido distinto`);
      }
      rows.push({ query, isLong, isSame: diffs.length === 0, diffs, engineCounts: Object.fromEntries(Object.entries(result.engine).map(([k, v]) => [k, v.length])) });
    }
    rows.errors = page.log.errors;
    await page.close();
  });
  const longMismatches = rows.filter((r) => r.isLong && !r.isSame);
  const shortRows = rows.filter((r) => !r.isLong);
  fs.writeFileSync(`${ASSETS}/07-battery.json`, JSON.stringify({ rows, longMismatches }, null, 1));
  console.log(`consultas: ${rows.length}; ≥3 caracteres: ${rows.filter((r) => r.isLong).length}, iguales: ${rows.filter((r) => r.isLong && r.isSame).length}`);
  console.log("desajustes ≥3:", JSON.stringify(longMismatches, null, 1));
  console.log("cortas:", shortRows.map((r) => `${r.query}: ${r.isSame ? "igual" : r.diffs.join("; ")}`).join("\n"));
  console.log("errores:", rows.errors);
})();
