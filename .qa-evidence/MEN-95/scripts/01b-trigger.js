"use strict";
const fs = require("fs");
const { BRANCH, MAIN, FILE, BRANCH_ROOT, ASSETS, withBrowser, newPage, shot, loadGlobals } = require("./lib");

const ROOT_PAGES = ["index.html", "rutas.html", "cursos.html", "articulos.html", "curso.html?slug=ci-cd", "perfil.html", "repaso.html", "offline.html"];
const WIDTHS = [320, 375, 768, 1023, 1024, 1280];

function sampleTutorials() {
  const data = loadGlobals(BRANCH_ROOT, ["tutorials/manifest.js", "tutorials/courses.js"]);
  const lessonsOf = (course) => (course.modules ? course.modules.flatMap((m) => m.lessons) : course.lessons);
  const courses = data.MENTORAI_COURSES;
  const picks = [0, 3, 7, 12, 18, 25].map((i) => courses[i % courses.length]).map((c) => ({ course: c.slug, slug: lessonsOf(c)[lessonsOf(c).length - 1] }));
  const inCourse = new Set(courses.flatMap(lessonsOf));
  const article = data.ACADEMIA_TUTORIALS.find((t) => !inCourse.has(t.slug) && t.status !== "soon");
  picks.push({ course: "(artículo)", slug: article.slug });
  return picks;
}

async function measure(page) {
  return page.evaluate(() => {
    const trigger = document.querySelector(".search-trigger");
    const burger = document.querySelector(".nav__burger");
    const visible = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden" && el.getBoundingClientRect().width > 1 && getComputedStyle(el).clipPath === "none";
    const rect = (el) => (el ? el.getBoundingClientRect().toJSON() : null);
    const header = document.querySelector("header.nav");
    const navItems = [...document.querySelectorAll(".nav__inner > *, .nav__actions > *")].filter(visible);
    const overflowingItems = navItems.filter((el) => el.getBoundingClientRect().right > innerWidth + 0.5 || el.getBoundingClientRect().left < -0.5).map((el) => el.className);
    const label = trigger?.querySelector(".search-trigger__label");
    const kbd = trigger?.querySelector(".search-trigger__shortcut");
    return {
      count: document.querySelectorAll(".search-trigger").length,
      ariaLabelAttr: trigger?.getAttribute("aria-label"), labelText: trigger?.querySelector(".search-trigger__label")?.textContent, labelAriaHidden: trigger?.querySelector(".search-trigger__label")?.getAttribute("aria-hidden"), kbdAriaHidden: trigger?.querySelector("kbd")?.getAttribute("aria-hidden"),
      keyshortcuts: trigger?.getAttribute("aria-keyshortcuts"),
      isTriggerVisible: Boolean(trigger) && visible(trigger) && rect(trigger).width > 0 && rect(trigger).right <= innerWidth,
      trigger: rect(trigger),
      burger: visible(burger) ? rect(burger) : null,
      isNextToBurger: visible(burger) && trigger ? trigger.nextElementSibling === burger || trigger.nextElementSibling?.nextElementSibling === burger : null,
      isLabelVisible: visible(label),
      isKbdVisible: visible(kbd),
      kbdText: kbd?.textContent,
      docOverflow: document.documentElement.scrollWidth - innerWidth,
      headerOverflow: header ? header.scrollWidth - header.clientWidth : null,
      headerHeight: header ? header.getBoundingClientRect().height : null,
      overflowingItems,
    };
  });
}

(async () => {
  const report = { pages: [], tutorials: sampleTutorials(), problems: [] };
  await withBrowser(async (context) => {
    const targets = [
      ...ROOT_PAGES.map((p) => ({ name: p, url: p })),
      ...report.tutorials.map((t) => ({ name: `tutorials/${t.slug}.html`, url: `tutorials/${t.slug}.html` })),
    ];
    for (const [base, origin] of [[BRANCH, "branch"], [MAIN, "main"]]) {
      for (const target of targets) {
        for (const width of WIDTHS) {
          const page = await newPage(context, { viewport: { width, height: 760 } });
          await page.goto(base + target.url, { waitUntil: "load" });
          await page.waitForTimeout(400);
          const m = await measure(page);
          m.accessibleNameMatches = await page.getByRole("button", { name: "Buscar", exact: true }).count();
          const row = { origin, page: target.name, width, ...m, indexRequests: page.log.indexRequests.length, errors: page.log.errors };
          report.pages.push(row);
          if (origin === "branch") {
            const issues = [];
            if (m.count !== 1) issues.push(`count=${m.count}`);
            if (m.accessibleNameMatches !== 1) issues.push(`nombre accesible «Buscar» x${m.accessibleNameMatches}`);
            if (m.ariaLabelAttr !== null) issues.push("aún con aria-label");
            if (m.kbdAriaHidden !== "true") issues.push("kbd sin aria-hidden");
            if (!m.keyshortcuts) issues.push("sin aria-keyshortcuts");
            if (!m.isTriggerVisible) issues.push("lupa no visible");
            if (m.docOverflow > 0) issues.push(`desborde doc ${m.docOverflow}px`);
            if (m.headerOverflow > 0) issues.push(`desborde header ${m.headerOverflow}px`);
            if (m.overflowingItems.length) issues.push(`fuera: ${m.overflowingItems.join("|")}`);
            if (m.burger && !m.isNextToBurger) issues.push("no junto a hamburguesa");
            if (m.burger && Math.abs((m.burger.top + m.burger.height / 2) - (m.trigger.top + m.trigger.height / 2)) > 3) issues.push("no alineada con hamburguesa");
            if (width >= 1024 && !(m.isLabelVisible && m.isKbdVisible)) issues.push("sin píldora ≥1024");
            if (width < 1024 && (m.isLabelVisible || m.isKbdVisible)) issues.push("píldora <1024");
            if (row.indexRequests) issues.push("índice pedido al abrir");
            if (row.errors.length) issues.push(`consola: ${row.errors.join(" / ")}`);
            if (issues.length) report.problems.push({ page: target.name, width, issues });
            if ((width === 320 || width === 1280) && ["index.html", "articulos.html"].includes(target.name)) await shot(page, `trigger-${target.name.replace(".html", "")}-${width}`, { clip: { x: 0, y: 0, width, height: 90 } });
            if (width === 320 && target.name.startsWith("tutorials/") && target === targets[ROOT_PAGES.length]) await shot(page, `trigger-tutorial-${width}`, { clip: { x: 0, y: 0, width, height: 90 } });
          }
          await page.close();
        }
      }
    }
    for (const target of targets.filter((t) => !t.url.includes("?"))) {
      const page = await newPage(context, { viewport: { width: 320, height: 760 } });
      await page.goto(FILE + target.url, { waitUntil: "load" });
      await page.waitForTimeout(300);
      const m = await measure(page);
      report.pages.push({ origin: "file", page: target.name, width: 320, ...m, errors: page.log.errors });
      if (m.count !== 1 || !m.isTriggerVisible || m.docOverflow > 0 || page.log.errors.length) report.problems.push({ origin: "file", page: target.name, m, errors: page.log.errors });
      await page.close();
    }
  });
  const mainOverflow = report.pages.filter((r) => r.origin === "main" && (r.docOverflow > 0 || r.headerOverflow > 0)).map((r) => `${r.page}@${r.width}`);
  report.mainOverflow = mainOverflow;
  fs.writeFileSync(`${ASSETS}/01-trigger.json`, JSON.stringify(report, null, 1));
  const branchRows = report.pages.filter((r) => r.origin === "branch");
  console.log("tutoriales:", report.tutorials.map((t) => `${t.slug}(${t.course})`).join(", "));
  console.log("branch rows:", branchRows.length, "file rows:", report.pages.filter((r) => r.origin === "file").length);
  console.log("problemas:", JSON.stringify(report.problems, null, 1));
  console.log("desborde en main:", mainOverflow.join(", ") || "ninguno");
  const at320 = branchRows.filter((r) => r.width === 320).map((r) => `${r.page}: trig ${Math.round(r.trigger.left)}-${Math.round(r.trigger.right)} burger ${r.burger ? Math.round(r.burger.left) : "-"} h${r.headerHeight}`);
  console.log(at320.join("\n"));
})();
