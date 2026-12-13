"use strict";
const { TARGETS, wait, consoleLog, withBrowser, shot, pageState } = require("./lib");

const out = {};
const log = (key, value) => {
  out[key] = value;
  console.log(key, JSON.stringify(value));
};
const QUERIES = ["api rest", "base de datos", "docker", "php", "redis", "cache php", "nginx"];

const articleGroup = (page) =>
  page.evaluate(() => {
    const groups = [...document.querySelectorAll("#search-palette .search-palette__group")];
    const group = groups.find((candidate) => candidate.querySelector(".search-palette__group-head")?.textContent.trim().startsWith("Artículos"));
    if (!group) return null;
    const options = [...group.querySelectorAll('[role="option"]')].map((option) => ({ text: option.textContent.replace(/\s+/g, " ").trim(), href: option.getAttribute("href") }));
    return { head: group.querySelector(".search-palette__group-head").textContent.replace(/\s+/g, " ").trim(), options };
  });

const slugOf = (href) => (href ?? "").split("/").pop().replace(/\.html.*$/, "");

async function compare(name, target, query) {
  const result = { query };
  await withBrowser(async (page) => {
    await page.goto(`${target.http}articulos.html?q=${encodeURIComponent(query)}`);
    await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 });
    await wait(300);
    const state = await pageState(page);
    result.page = { input: state.query, count: state.visibleCards.length, slugs: state.visibleCards, empty: state.empty };
  });
  await withBrowser(async (page) => {
    await page.goto(`${target.http}index.html`);
    await page.waitForSelector(".search-trigger");
    await page.click(".search-trigger");
    await page.type("#search-palette input", query, { delay: 30 });
    await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 });
    await wait(500);
    const group = await articleGroup(page);
    const seeAll = group?.options.find((option) => option.text.startsWith("Ver todos"));
    const rows = (group?.options ?? []).filter((option) => !option.text.startsWith("Ver todos"));
    result.palette = { head: group?.head ?? null, rows: rows.map((row) => slugOf(row.href)), seeAll: seeAll ?? null };
    if (query === "api rest") await shot(page, `${name}-08-paleta-api-rest`);
    if (seeAll) {
      await page.click(`#search-palette [role="option"][href="${seeAll.href}"]`);
      await page.waitForURL(/articulos\.html/);
      await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 });
      await wait(300);
      const state = await pageState(page);
      result.seeAllLanding = { url: page.url().replace(target.http, ""), input: state.query, count: state.visibleCards.length };
      if (query === "api rest") await shot(page, `${name}-09-ver-todos-api-rest`);
    }
  });
  const pageSet = new Set(result.page.slugs);
  const seeAllCount = result.palette.seeAll ? Number(/\((\d+)\)/.exec(result.palette.seeAll.text)?.[1]) : result.palette.rows.length;
  result.verdict = {
    paletteCount: seeAllCount,
    pageCount: result.page.count,
    isCountEqual: seeAllCount === result.page.count,
    rowsNotOnPage: result.palette.rows.filter((slug) => !pageSet.has(slug)),
  };
  log(`${name}:${query}`, result);
}

async function paletteOnArticlesPage(name, target) {
  await withBrowser(async (page) => {
    await page.goto(`${target.http}articulos.html`);
    await page.waitForSelector("#cards [data-slug]");
    await page.click(".search-trigger");
    await page.type("#search-palette input", "php", { delay: 30 });
    await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 });
    await wait(500);
    const group = await articleGroup(page);
    const seeAll = group?.options.find((option) => option.text.startsWith("Ver todos"));
    log(`${name}:palette-on-articulos`, { group });
    if (!seeAll) return;
    await page.click(`#search-palette [role="option"][href="${seeAll.href}"]`);
    await wait(1500);
    const state = await pageState(page);
    log(`${name}:palette-on-articulos-see-all`, { url: page.url().replace(target.http, ""), input: state.query, count: state.visibleCards.length, paletteOpen: await page.evaluate(() => document.getElementById("search-palette").open) });
  });
}

async function slowBeyondTimeout(name, target) {
  await withBrowser(async (page) => {
    await page.route("**/search-index.js", async (route) => {
      await wait(23000);
      await route.continue();
    });
    await page.goto(`${target.http}articulos.html`);
    await page.waitForSelector("#cards [data-slug]");
    await page.type("#catalog-search", "nginx", { delay: 30 });
    await wait(21000);
    const atTimeout = await pageState(page);
    await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});
    await wait(500);
    log(`${name}:beyond-timeout`, { atTimeout, afterArrival: await pageState(page) });
  });
}

async function main() {
  for (const [name, target] of Object.entries(TARGETS)) {
    for (const query of QUERIES) {
      try {
        await compare(name, target, query);
      } catch (error) {
        log(`ERROR ${name}:${query}`, String(error.stack).split("\n").slice(0, 3).join(" | "));
      }
    }
    await paletteOnArticlesPage(name, target).catch((error) => log(`ERROR ${name}:palette-on-articulos`, String(error)));
  }
  await slowBeyondTimeout("branch", TARGETS.branch).catch((error) => log("ERROR beyond-timeout", String(error)));
  log("console-errors", consoleLog);
  require("fs").writeFileSync(`${__dirname}/s2.json`, JSON.stringify(out, null, 1));
}

main();
