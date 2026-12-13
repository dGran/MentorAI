"use strict";
const fs = require("fs");
const { BRANCH, MAIN, MAIN_ROOT, BRANCH_ROOT, ASSETS, withBrowser, newPage, shot } = require("./lib");
const AXE = fs.readFileSync("/private/tmp/claude-501/s/486902593559/scratchpad/men95/axe.min.js", "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
(async () => {
  const runs = [];
  await withBrowser(async (context) => {
    for (const theme of ["light", "dark"]) for (const width of [1024, 1280]) for (const pageName of ["index.html", "articulos.html", "tutorials/contenedor-di.html", "tutorials/config-y-entornos.html"]) {
      for (const [origin, base, root] of [["main", MAIN, MAIN_ROOT], ["branch", BRANCH, BRANCH_ROOT]]) {
        const page = await newPage(context, { root, viewport: { width, height: 800 } });
        await page.addInitScript((t) => localStorage.setItem("academia-theme", t), theme);
        await page.goto(base + pageName);
        await page.waitForTimeout(400);
        await page.addScriptTag({ content: AXE });
        const violations = await page.evaluate(async (tags) => (await axe.run({ include: [["body"]] }, { runOnly: { type: "tag", values: tags } })).violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(" ")) })), TAGS);
        const trigger = origin === "branch" ? await page.evaluate(() => { const t = document.querySelector(".search-trigger"); return { ariaLabel: t.getAttribute("aria-label"), text: t.textContent.trim(), paletteOpen: document.getElementById("search-palette").open }; }) : null;
        if (origin === "branch" && theme === "dark" && width === 1024 && pageName === "index.html") await shot(page, "h1-pildora-1024-dark", { clip: { x: 500, y: 0, width: 524, height: 70 } });
        if (origin === "branch" && theme === "light" && width === 1280 && pageName.startsWith("tutorials/contenedor")) await shot(page, "h1-pildora-1280-tutorial", { clip: { x: 700, y: 0, width: 580, height: 70 } });
        runs.push({ origin, theme, width, pageName, violations, trigger, errors: page.log.errors });
        await page.close();
      }
    }
  });
  const key = (r, id, n) => `${r.theme}|${r.width}|${r.pageName}|${id}|${n}`;
  const mainKeys = new Set(runs.filter((r) => r.origin === "main").flatMap((r) => r.violations.flatMap((v) => v.nodes.map((n) => key(r, v.id, n)))));
  const branchKeys = new Set(runs.filter((r) => r.origin === "branch").flatMap((r) => r.violations.flatMap((v) => v.nodes.map((n) => key(r, v.id, n)))));
  const fresh = runs.filter((r) => r.origin === "branch").flatMap((r) => r.violations.flatMap((v) => v.nodes.filter((n) => !mainKeys.has(key(r, v.id, n))).map((n) => ({ ...r, violations: undefined, id: v.id, impact: v.impact, node: n }))));
  const gone = runs.filter((r) => r.origin === "main").flatMap((r) => r.violations.flatMap((v) => v.nodes.filter((n) => !branchKeys.has(key(r, v.id, n))).map((n) => `${r.theme} ${r.width} ${r.pageName} ${v.id} ${n}`)));
  const triggerHits = runs.filter((r) => r.origin === "branch").flatMap((r) => r.violations.filter((v) => v.nodes.some((n) => n.includes("search-trigger"))).map((v) => `${r.theme} ${r.width} ${r.pageName} ${v.id}`));
  fs.writeFileSync(`${ASSETS}/10-axe-closed.json`, JSON.stringify({ runs, fresh, gone, triggerHits }, null, 1));
  console.log("runs", runs.length, "| nodos nuevos en rama:", JSON.stringify(fresh.map((f) => `${f.theme} ${f.width} ${f.pageName} ${f.id}(${f.impact}) ${f.node}`)));
  console.log("violaciones en .search-trigger:", JSON.stringify(triggerHits));
  console.log("nodos de main que ya no salen:", JSON.stringify(gone));
  console.log("trigger:", JSON.stringify(runs.find((r) => r.trigger).trigger), "errores:", runs.flatMap((r) => r.errors).length);
  runs.filter((r) => r.width === 1280 && r.theme === "light").forEach((r) => console.log(r.origin, r.pageName, r.violations.map((v) => `${v.id}(${v.impact},${v.nodes.length})`).join(" ") || "0"));
})();
