"use strict";
const fs = require("fs");
const { BRANCH, MAIN, MAIN_ROOT, BRANCH_ROOT, ASSETS, withBrowser, newPage, shot } = require("./lib");
const { openWithClick, clearAndType, waitIndexSettled } = require("./palette-helpers");

const AXE = fs.readFileSync("/private/tmp/claude-501/s/486902593559/scratchpad/men95/axe.min.js", "utf8");
const SERIOUS = new Set(["critical", "serious"]);

async function runAxe(page, include) {
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async (scope) => {
    const result = await window.axe.run(scope ? { include: [scope] } : document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
    return result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(" ")).slice(0, 8), count: v.nodes.length }));
  }, include);
}

(async () => {
  const report = { version: AXE.match(/axe v([\d.]+)/)[1], runs: [] };
  await withBrowser(async (context) => {
    for (const theme of ["light", "dark"]) {
      for (const width of [1280, 375]) {
        for (const pageName of ["index.html", "tutorials/contenedor-di.html"]) {
          const mainPage = await newPage(context, { root: MAIN_ROOT, viewport: { width, height: 800 } });
          await mainPage.addInitScript((t) => localStorage.setItem("academia-theme", t), theme);
          await mainPage.goto(MAIN + pageName);
          await mainPage.waitForTimeout(400);
          const mainViolations = await runAxe(mainPage);
          report.runs.push({ origin: "main", theme, width, pageName, scenario: "página", violations: mainViolations });
          await mainPage.close();

          const scenarios = [
            { name: "página", act: async () => {} },
            { name: "paleta vacía", act: async (p) => openWithClick(p) },
            { name: "consulta con scroll «datos»", act: async (p) => { await openWithClick(p); await clearAndType(p, "datos"); await waitIndexSettled(p); await p.waitForTimeout(700); } },
            { name: "grupo Lecciones desplegado", act: async (p) => { await openWithClick(p); await clearAndType(p, "datos"); await waitIndexSettled(p); await p.click(".search-palette__option--more >> nth=-1"); await p.waitForTimeout(700); } },
            { name: "índice fallido", indexMode: "abort", act: async (p) => { await openWithClick(p); await clearAndType(p, "kubernetes"); await p.waitForSelector(".search-palette__retry"); } },
            { name: "sin resultados", act: async (p) => { await openWithClick(p); await clearAndType(p, "zxqwv"); await waitIndexSettled(p); await p.waitForTimeout(700); } },
          ];
          for (const scenario of scenarios) {
            const page = await newPage(context, { root: BRANCH_ROOT, viewport: { width, height: 800 }, indexMode: scenario.indexMode ?? "ok" });
            await page.addInitScript((t) => localStorage.setItem("academia-theme", t), theme);
            await page.goto(BRANCH + pageName);
            await page.waitForTimeout(400);
            await scenario.act(page);
            const violations = await runAxe(page);
            const theme_ = await page.evaluate(() => document.documentElement.dataset.theme);
            report.runs.push({ origin: "branch", theme: theme_, width, pageName, scenario: scenario.name, violations, errors: page.log.errors.filter((e) => !/ERR_FAILED|Failed to load/.test(e)) });
            if (pageName === "index.html" && width === 1280 && scenario.name.startsWith("consulta")) await shot(page, `axe-${theme}-consulta-scroll`);
            if (pageName === "index.html" && width === 375 && scenario.name.startsWith("grupo")) await shot(page, `axe-${theme}-375-desplegado`);
            await page.close();
          }
        }
      }
    }
  });
  const key = (r, v, node) => `${r.theme}|${r.width}|${r.pageName}|${v.id}|${node}`;
  const mainKeys = new Set(report.runs.filter((r) => r.origin === "main").flatMap((r) => r.violations.flatMap((v) => v.nodes.map((n) => key(r, v, n)))));
  const mainRules = new Set(report.runs.filter((r) => r.origin === "main").flatMap((r) => r.violations.map((v) => `${r.theme}|${r.width}|${r.pageName}|${v.id}`)));
  const newSerious = [];
  for (const run of report.runs.filter((r) => r.origin === "branch")) {
    for (const v of run.violations.filter((x) => SERIOUS.has(x.impact))) {
      const fresh = v.nodes.filter((n) => !mainKeys.has(key(run, v, n)));
      if (fresh.length) newSerious.push({ theme: run.theme, width: run.width, page: run.pageName, scenario: run.scenario, id: v.id, impact: v.impact, nodes: fresh, ruleOnMain: mainRules.has(`${run.theme}|${run.width}|${run.pageName}|${v.id}`) });
    }
  }
  report.newSerious = newSerious;
  fs.writeFileSync(`${ASSETS}/05-axe.json`, JSON.stringify(report, null, 1));
  console.log("axe", report.version, "runs", report.runs.length);
  const summarize = (r) => `${r.origin} ${r.theme} ${r.width} ${r.pageName} [${r.scenario}]: ${r.violations.map((v) => `${v.id}(${v.impact},${v.count})`).join(" ") || "0"}`;
  report.runs.forEach((r) => console.log(summarize(r)));
  console.log("NUEVOS críticos/serios:", JSON.stringify(newSerious, null, 1));
})();
