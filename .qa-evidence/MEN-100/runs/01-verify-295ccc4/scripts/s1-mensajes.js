"use strict";
const { TARGETS, wait, consoleLog, withBrowser, shot, pageState } = require("./lib");

const out = {};
const log = (key, value) => {
  out[key] = value;
  console.log(key, JSON.stringify(value));
};
const NO_MATCH = "zzqxw";

const paletteState = (page) =>
  page.evaluate(() => {
    const dialog = document.getElementById("search-palette");
    return { open: Boolean(dialog?.open), value: dialog?.querySelector("input")?.value, active: document.activeElement?.id || document.activeElement?.className };
  });

async function step(name, fn) {
  try {
    await fn();
  } catch (error) {
    log(`ERROR ${name}`, String(error.stack).split("\n").slice(0, 3).join(" | "));
  }
}

async function noMatchWithoutFilters(name, base) {
  await withBrowser(async (page) => {
    await page.goto(`${base}articulos.html`);
    await page.waitForSelector("#cards [data-slug]");
    await page.type("#catalog-search", NO_MATCH, { delay: 30 });
    await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});
    await wait(300);
    log(`${name}:no-match-no-filters`, await pageState(page));
    await shot(page, `${name}-01-sin-coincidencias-sin-filtros`);

    if (!(await page.$("#cards-search-everywhere"))) return;

    await page.click("#cards-search-everywhere");
    await wait(300);
    log(`${name}:search-everywhere-click`, await paletteState(page));
    await shot(page, `${name}-02-paleta-con-consulta`);
    await page.keyboard.press("Escape");
    await wait(300);
    log(`${name}:after-escape`, await paletteState(page));
    await page.focus("#cards-search-everywhere");
    await page.keyboard.press("Enter");
    await wait(300);
    log(`${name}:search-everywhere-enter`, await paletteState(page));
    await page.click(".search-palette__close").catch(async () => page.keyboard.press("Escape"));
    await wait(300);
    log(`${name}:after-close-button`, await paletteState(page));
  });
}

async function noMatchWithFilter(name, base) {
  await withBrowser(async (page) => {
    await page.goto(`${base}articulos.html`);
    await page.waitForSelector("#cards [data-slug]");
    await page.click('#filters [data-filter="php"]');
    await page.type("#catalog-search", NO_MATCH, { delay: 30 });
    await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});
    await wait(300);
    log(`${name}:no-match-with-category`, await pageState(page));
    await shot(page, `${name}-03-sin-coincidencias-con-filtro`);
    await page.fill("#catalog-search", "");
    await page.click('#filters [data-filter="saved"]').catch(() => {});
    await wait(200);
    log(`${name}:saved-empty-no-query`, await pageState(page));
    await page.click('#filters [data-filter="all"]').catch(() => {});
    const level = await page.$("#subfilters select");
    if (level) {
      const options = await level.$$eval("option", (opts) => opts.map((option) => option.value));
      await level.selectOption(options[options.length - 1]);
    }
    await page.fill("#catalog-search", "");
    await page.type("#catalog-search", NO_MATCH, { delay: 20 });
    await wait(300);
    log(`${name}:no-match-with-subfilter`, await pageState(page));
  });
}

async function xss(name, base) {
  await withBrowser(async (page) => {
    const payload = `<img src=x onerror="window.__xss=1">`;
    await page.goto(`${base}articulos.html?q=${encodeURIComponent(payload)}`);
    await page.waitForSelector("#cards [data-slug]", { state: "attached" });
    await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});
    await wait(400);
    const viaUrl = await page.evaluate(() => ({ xss: window.__xss ?? null, injected: document.querySelectorAll("#cards-empty img, #cards-status img, main img[src='x']").length }));
    log(`${name}:xss-url`, { ...viaUrl, state: await pageState(page) });
    await shot(page, `${name}-04-xss-url`);
    if (await page.$("#cards-search-everywhere:not([hidden])")) {
      await page.click("#cards-search-everywhere");
      await wait(400);
      log(`${name}:xss-url-palette`, await page.evaluate(() => ({ xss: window.__xss ?? null, injected: document.querySelectorAll("#search-palette img[src='x']").length, value: document.querySelector("#search-palette input").value })));
      await page.keyboard.press("Escape");
    }
    const payload2 = `"><svg onload=window.__xss2=1><b>negrita</b>`;
    await page.fill("#catalog-search", "");
    await page.type("#catalog-search", payload2, { delay: 5 });
    await wait(400);
    log(`${name}:xss-field`, { xss2: await page.evaluate(() => window.__xss2 ?? null), injected: await page.evaluate(() => document.querySelectorAll("main svg[onload], main b").length), state: await pageState(page) });
  });
}

async function slowIndex(name, base, query) {
  await withBrowser(async (page) => {
    await page.route("**/search-index.js", async (route) => {
      await wait(5000);
      await route.continue();
    });
    await page.goto(`${base}articulos.html`);
    await page.waitForSelector("#cards [data-slug]");
    const started = Date.now();
    await page.type("#catalog-search", query, { delay: 30 });
    const samples = [];
    let shotTaken = false;
    while (Date.now() - started < 8000) {
      const state = await pageState(page);
      samples.push({ t: Date.now() - started, status: state.status, empty: state.empty, visible: state.visibleCards.length, loaded: state.isIndexLoaded });
      if (!shotTaken && Date.now() - started > 1500) {
        await shot(page, `${name}-05-indice-lento-${query.replace(/\W+/g, "-")}`);
        shotTaken = true;
      }
      await wait(150);
    }
    const loading = samples.filter((sample) => !sample.loaded);
    log(`${name}:slow-${query}`, {
      loadingSamples: loading.length,
      loadingStatuses: [...new Set(loading.map((sample) => sample.status))],
      emptyWhileLoading: loading.filter((sample) => sample.empty !== null).length,
      emptyTextsWhileLoading: [...new Set(loading.map((sample) => sample.empty))],
      visibleWhileLoading: [...new Set(loading.map((sample) => sample.visible))],
      final: samples[samples.length - 1],
    });
  });
}

async function abortedIndex(name, base, query) {
  await withBrowser(async (page) => {
    let shouldAbort = true;
    let requests = 0;
    await page.route("**/search-index.js", async (route) => {
      requests += 1;
      if (shouldAbort) return route.abort();
      return route.continue();
    });
    await page.goto(`${base}articulos.html`);
    await page.waitForSelector("#cards [data-slug]");
    await page.type("#catalog-search", query, { delay: 30 });
    await wait(1500);
    log(`${name}:aborted-${query}`, { requests, state: await pageState(page) });
    await shot(page, `${name}-06-indice-abortado`);
    await page.type("#catalog-search", " ", { delay: 30 });
    await page.keyboard.press("Backspace");
    await wait(500);
    log(`${name}:aborted-after-typing`, { requests, state: await pageState(page) });
    shouldAbort = false;
    const retry = await page.$("#cards-retry:not([hidden])");
    if (!retry) return;
    await retry.click();
    await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});
    await wait(500);
    log(`${name}:after-retry`, { requests, active: await page.evaluate(() => document.activeElement?.id), state: await pageState(page) });
    await shot(page, `${name}-07-tras-reintentar`);
  });
}

async function main() {
  for (const [name, target] of Object.entries(TARGETS)) {
    await step(`${name}-nomatch`, () => noMatchWithoutFilters(name, target.http));
    await step(`${name}-filter`, () => noMatchWithFilter(name, target.http));
    await step(`${name}-xss`, () => xss(name, target.http));
    await step(`${name}-slow-nomatch`, () => slowIndex(name, target.http, NO_MATCH));
    await step(`${name}-slow-docker`, () => slowIndex(name, target.http, "docker"));
    await step(`${name}-abort`, () => abortedIndex(name, target.http, "nginx"));
  }
  log("console-errors", consoleLog);
  require("fs").writeFileSync(`${__dirname}/s1.json`, JSON.stringify(out, null, 1));
}

main();
