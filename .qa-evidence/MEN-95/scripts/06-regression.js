"use strict";
const fs = require("fs");
const { BRANCH, MAIN, MAIN_ROOT, BRANCH_ROOT, ASSETS, withBrowser, newPage, shot } = require("./lib");

const focusName = () => {
  const el = document.activeElement;
  return `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${String(el.className).split(" ")[0]}:${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 20)}`;
};

async function homeSearch(page) {
  const out = {};
  for (const query of ["docker", "test", "N+1", "ia", "zxqwv", "autenticación"]) {
    await page.fill("#home-search", query);
    await page.waitForTimeout(1800);
    out[query] = await page.evaluate(() => ({
      results: document.getElementById("home-results")?.innerText.replace(/\s+/g, " ").trim(),
      status: document.getElementById("home-search-status")?.textContent.trim(),
    }));
  }
  await page.fill("#home-search", "");
  await page.waitForTimeout(500);
  out.empty = await page.evaluate(() => document.getElementById("home-results")?.innerText.replace(/\s+/g, " ").trim());
  return out;
}

async function articlesFilter(page) {
  const visible = () => page.evaluate(() => ({
    cards: [...document.querySelectorAll("#cards > *")].filter((c) => !c.hidden && c.getClientRects().length).map((c) => c.querySelector("h3, h2, .card__title")?.textContent.trim()),
    empty: document.getElementById("cards-empty").hidden ? null : document.getElementById("cards-empty").innerText.trim(),
    url: location.search,
  }));
  const out = { initial: await visible() };
  for (const query of ["docker", "api rest", "datos", "zz"]) {
    await page.fill("#catalog-search", query);
    await page.waitForTimeout(500);
    out[query] = await visible();
  }
  await page.fill("#catalog-search", "");
  await page.waitForTimeout(400);
  out.cleared = await visible();
  return out;
}

async function burger(page) {
  const out = [];
  await page.click(".nav__burger");
  await page.waitForTimeout(400);
  out.push(["abierto", await page.evaluate(() => document.querySelector(".nav-drawer").classList.contains("is-open")), await page.evaluate(focusName)]);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    out.push(["tab", await page.evaluate(focusName)]);
  }
  await page.keyboard.press("Shift+Tab");
  out.push(["shift-tab", await page.evaluate(focusName)]);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  out.push(["esc", await page.evaluate(() => document.querySelector(".nav-drawer").classList.contains("is-open")), await page.evaluate(focusName), await page.evaluate(() => document.body.style.overflow)]);
  await page.click(".nav__burger");
  await page.waitForTimeout(300);
  await page.click(".nav-drawer__close");
  await page.waitForTimeout(300);
  out.push(["cerrar", await page.evaluate(() => document.querySelector(".nav-drawer").classList.contains("is-open")), await page.evaluate(focusName), await page.evaluate(() => document.body.style.overflow)]);
  return out;
}

async function filterDrawer(page) {
  const out = [];
  await page.click("#open-filters");
  await page.waitForTimeout(400);
  out.push(["abierto", await page.evaluate(() => document.getElementById("filter-drawer").classList.contains("is-open")), await page.evaluate(focusName), await page.evaluate(() => document.body.style.overflow)]);
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    out.push(["tab", await page.evaluate(focusName)]);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  out.push(["esc", await page.evaluate(() => document.getElementById("filter-drawer").classList.contains("is-open")), await page.evaluate(focusName)]);
  await page.click("#close-filters").catch(() => null);
  await page.waitForTimeout(300);
  out.push(["cerrar", await page.evaluate(() => document.getElementById("filter-drawer").classList.contains("is-open")), await page.evaluate(() => document.body.style.overflow)]);
  await page.click("#open-filters");
  await page.waitForTimeout(300);
  await page.mouse.click(5, 300);
  await page.waitForTimeout(300);
  out.push(["fondo", await page.evaluate(() => document.getElementById("filter-drawer").classList.contains("is-open")), await page.evaluate(() => document.body.style.overflow)]);
  return out;
}

const stripTrigger = (steps) => steps.map((s) => JSON.stringify(s));

(async () => {
  const report = {};
  await withBrowser(async (context) => {
    for (const [name, base, root] of [["main", MAIN, MAIN_ROOT], ["branch", BRANCH, BRANCH_ROOT]]) {
      const r = (report[name] = { errors: [] });
      let page = await newPage(context, { root });
      await page.goto(base + "index.html");
      r.home = await homeSearch(page);
      r.homeIndexRequests = page.log.indexRequests.length;
      r.errors.push(...page.log.errors);
      await page.close();

      page = await newPage(context, { root });
      await page.goto(base + "articulos.html");
      await page.waitForTimeout(300);
      r.articles = await articlesFilter(page);
      r.errors.push(...page.log.errors);
      await page.close();

      page = await newPage(context, { root });
      await page.goto(base + "articulos.html?q=docker");
      await page.waitForTimeout(500);
      r.articlesQ = await page.evaluate(() => ({ value: document.getElementById("catalog-search").value, cards: [...document.querySelectorAll("#cards > *")].filter((c) => !c.hidden && c.getClientRects().length).length }));
      await page.close();

      for (const pageName of ["index.html", "tutorials/contenedor-di.html"]) {
        page = await newPage(context, { root, viewport: { width: 375, height: 740 } });
        await page.goto(base + pageName);
        await page.waitForTimeout(300);
        r[`burger ${pageName}`] = await burger(page);
        r.errors.push(...page.log.errors);
        await page.close();
      }

      page = await newPage(context, { root, viewport: { width: 375, height: 740 } });
      await page.goto(base + "articulos.html");
      await page.waitForTimeout(300);
      r.filterDrawer = await filterDrawer(page);
      if (name === "branch") await shot(page, "regresion-articulos-375");
      r.errors.push(...page.log.errors);
      await page.close();
    }
  });
  const compare = (label, a, b) => {
    const isSame = JSON.stringify(a) === JSON.stringify(b);
    console.log(`${isSame ? "IGUAL " : "DISTINTO"} ${label}`);
    if (!isSame) console.log("   main:  ", JSON.stringify(a).slice(0, 1500), "\n   branch:", JSON.stringify(b).slice(0, 1500));
    return isSame;
  };
  report.verdict = {
    home: compare("buscador del inicio", report.main.home, report.branch.home),
    articles: compare("filtro de Artículos (tecleando)", report.main.articles, report.branch.articles),
    burgerIndex: compare("hamburguesa index", report.main["burger index.html"], report.branch["burger index.html"]),
    burgerTutorial: compare("hamburguesa tutorial", report.main["burger tutorials/contenedor-di.html"], report.branch["burger tutorials/contenedor-di.html"]),
    filterDrawer: compare("cajón de filtros", report.main.filterDrawer, report.branch.filterDrawer),
  };
  console.log("?q=docker main:", JSON.stringify(report.main.articlesQ), "branch:", JSON.stringify(report.branch.articlesQ));
  console.log("errores consola main:", report.main.errors, "branch:", report.branch.errors);
  console.log("burger branch:", JSON.stringify(report.branch["burger index.html"]));
  console.log("filter branch:", JSON.stringify(report.branch.filterDrawer));
  fs.writeFileSync(`${ASSETS}/06-regression.json`, JSON.stringify(report, null, 1));
})();
