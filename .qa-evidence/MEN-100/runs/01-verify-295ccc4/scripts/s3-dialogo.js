"use strict";
const { TARGETS, wait, consoleLog, withBrowser, shot } = require("./lib");

const out = {};
const log = (key, value) => {
  out[key] = value;
  console.log(key, JSON.stringify(value));
};

const focusInfo = (page, panelSelector) =>
  page.evaluate((selector) => {
    const panel = document.querySelector(selector);
    const active = document.activeElement;
    return {
      active: active?.id || active?.className || active?.tagName,
      activeText: active?.textContent?.replace(/\s+/g, " ").trim().slice(0, 30),
      isInside: Boolean(panel && panel.contains(active)),
      isOpen: panel?.classList.contains("is-open"),
      overflow: document.body.style.overflow,
    };
  }, panelSelector);

async function exerciseDrawer(page, { opener, panel, closer, backdrop }) {
  const result = {};
  result.attrs = await page.evaluate(
    ({ panel: panelSelector, opener: openerSelector }) => {
      const element = document.querySelector(panelSelector);
      const button = document.querySelector(openerSelector);
      return {
        role: element?.getAttribute("role"),
        modal: element?.getAttribute("aria-modal"),
        labelledby: element?.getAttribute("aria-labelledby"),
        label: element?.getAttribute("aria-label"),
        inertClosed: element?.inert,
        openerExpanded: button?.getAttribute("aria-expanded"),
        openerName: button?.getAttribute("aria-label") ?? button?.textContent.replace(/\s+/g, " ").trim(),
      };
    },
    { panel, opener }
  );
  await page.click(opener);
  await wait(400);
  result.afterOpen = await focusInfo(page, panel);
  result.openerExpandedOpen = await page.getAttribute(opener, "aria-expanded");
  const forward = [];
  for (let index = 0; index < 25; index += 1) {
    await page.keyboard.press("Tab");
    forward.push((await focusInfo(page, panel)).isInside);
  }
  const backward = [];
  for (let index = 0; index < 25; index += 1) {
    await page.keyboard.press("Shift+Tab");
    backward.push((await focusInfo(page, panel)).isInside);
  }
  result.trapForward = forward.every(Boolean);
  result.trapBackward = backward.every(Boolean);
  await page.keyboard.press("Escape");
  await wait(400);
  result.afterEscape = await focusInfo(page, panel);
  if (result.afterEscape.isOpen) await page.click(closer);
  await wait(300);
  await page.click(opener);
  await wait(400);
  await page.click(closer);
  await wait(400);
  result.afterCloser = await focusInfo(page, panel);
  if (result.afterCloser.isOpen) await page.click(closer, { force: true });
  await page.click(opener);
  await wait(400);
  const point = await page.evaluate((selector) => {
    const target = document.querySelector(selector);
    for (let y = 0; y < window.innerHeight; y += 10) if (document.elementFromPoint(10, y) === target) return { x: 10, y };
    return null;
  }, backdrop);
  result.backdropPoint = point;
  if (point) await page.mouse.click(point.x, point.y);
  await wait(400);
  result.afterBackdrop = await focusInfo(page, panel);
  result.backdropSelector = backdrop;
  return result;
}

async function filterDrawer(name, target, width) {
  await withBrowser(
    async (page) => {
      await page.goto(`${target.http}articulos.html`);
      await page.waitForSelector("#cards [data-slug]");
      const result = await exerciseDrawer(page, { opener: "#open-filters", panel: "#filter-drawer", closer: "#close-filters", backdrop: "#filter-drawer-backdrop" });
      await page.click("#open-filters");
      await wait(400);
      await shot(page, `${name}-10-panel-filtros-${width}`);
      await page.keyboard.press("Control+k");
      await wait(300);
      result.ctrlKWhileOpen = await page.evaluate(() => ({ palette: document.getElementById("search-palette")?.open ?? null, drawerOpen: document.getElementById("filter-drawer").classList.contains("is-open") }));
      await page.keyboard.press("Meta+k");
      await wait(300);
      result.metaKWhileOpen = await page.evaluate(() => document.getElementById("search-palette")?.open ?? null);
      if (result.ctrlKWhileOpen.palette || result.metaKWhileOpen) await page.keyboard.press("Escape");
      await page.click('#drawer-filters [data-filter="php"]');
      await wait(200);
      const select = await page.$("#drawer-subfilters select");
      if (select) {
        const options = await select.$$eval("option", (opts) => opts.map((option) => option.value));
        await select.selectOption(options[1]);
      }
      await wait(200);
      result.countWithTwoFilters = await page.evaluate(() => {
        const count = document.getElementById("open-filters-count");
        const button = document.getElementById("open-filters");
        return { badge: count && !count.hidden ? count.textContent : null, buttonText: button.textContent.replace(/\s+/g, " ").trim(), cards: [...document.querySelectorAll("#cards [data-slug]")].filter((card) => !card.hidden).length };
      });
      await page.keyboard.press("Escape");
      await wait(300);
      await shot(page, `${name}-11-filtrar-con-contador-${width}`);
      result.focusAfterFilters = await focusInfo(page, "#filter-drawer");
      await page.keyboard.press("Control+k");
      await wait(300);
      result.ctrlKAfterClose = await page.evaluate(() => document.getElementById("search-palette")?.open ?? null);
      log(`${name}:filter-drawer-${width}`, result);
    },
    { viewport: { width, height: 740 } }
  );
}

async function hamburger(name, target, pagePath, width) {
  await withBrowser(
    async (page) => {
      await page.goto(`${target.http}${pagePath}`);
      await page.waitForSelector(".nav__burger");
      const result = await exerciseDrawer(page, { opener: ".nav__burger", panel: "#nav-drawer", closer: ".nav-drawer__close", backdrop: ".nav-drawer-backdrop" });
      await page.click(".nav__burger");
      await wait(300);
      await page.keyboard.press("Control+k");
      await wait(300);
      result.ctrlKWhileOpen = await page.evaluate(() => document.getElementById("search-palette")?.open ?? null);
      log(`${name}:burger:${pagePath}:${width}`, result);
    },
    { viewport: { width, height: 740 } }
  );
}

async function layout(name, target, width, { withQuery = false, openDrawer = false } = {}) {
  await withBrowser(
    async (page) => {
      await page.goto(`${target.http}articulos.html${withQuery ? "?q=" + encodeURIComponent("unaconsultamuylargasinespaciosqueno coincide con nada de nada") : ""}`);
      await page.waitForSelector("#cards [data-slug]", { state: "attached" });
      if (withQuery) await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});
      if (openDrawer) {
        await page.click("#open-filters");
        await wait(400);
      }
      await wait(300);
      const metrics = await page.evaluate(() => {
        const display = (selector) => {
          const element = document.querySelector(selector);
          return element ? { display: getComputedStyle(element).display, hidden: element.hidden, rects: element.getClientRects().length } : null;
        };
        const chipHeights = (selector) => [...document.querySelectorAll(`${selector} .chip`)].filter((chip) => chip.getClientRects().length).map((chip) => Math.round(chip.getBoundingClientRect().height));
        const overflowing = [...document.querySelectorAll("body *")]
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && (rect.right > document.documentElement.clientWidth + 1 || rect.left < -1) && getComputedStyle(element).position !== "fixed";
          })
          .slice(0, 8)
          .map((element) => `${element.tagName.toLowerCase()}#${element.id}.${String(element.className).split(" ")[0]}`);
        const trigger = document.getElementById("open-filters");
        return {
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          filters: display("#filters"),
          subfilters: display("#subfilters"),
          drawer: display("#filter-drawer"),
          trigger: trigger ? { display: getComputedStyle(trigger).display } : null,
          chipsInline: chipHeights("#filters"),
          chipsDrawer: chipHeights("#drawer-filters"),
          inlineChipRects: [...document.querySelectorAll("#filters .chip")].slice(0, 4).map((chip) => {
            const rect = chip.getBoundingClientRect();
            return [rect.x, rect.y, rect.width, rect.height].map(Math.round);
          }),
          searchRect: (() => {
            const rect = document.getElementById("catalog-search").getBoundingClientRect();
            return [rect.x, rect.y, rect.width, rect.height].map(Math.round);
          })(),
          searchEverywhereRect: (() => {
            const button = document.getElementById("cards-search-everywhere");
            if (!button || button.hidden) return null;
            const rect = button.getBoundingClientRect();
            return [rect.x, rect.y, rect.width, rect.height].map(Math.round);
          })(),
          overflowing,
        };
      });
      const tag = `${width}${withQuery ? "-vacio" : ""}${openDrawer ? "-panel" : ""}`;
      await shot(page, `${name}-12-layout-${tag}`);
      log(`${name}:layout:${tag}`, metrics);
    },
    { viewport: { width, height: 740 } }
  );
}

async function main() {
  const tutorials = ["tutorials/composer.html", "tutorials/ag-como-lee-el-agente.html", "tutorials/redis-a-fondo.html"];
  for (const [name, target] of Object.entries(TARGETS)) {
    for (const width of [375, 320]) await filterDrawer(name, target, width).catch((error) => log(`ERROR ${name}:drawer-${width}`, String(error.stack).split("\n").slice(0, 3).join(" | ")));
    if (process.env.ONLY === "drawer") continue;
    for (const pagePath of ["index.html", "rutas.html", "cursos.html", "articulos.html", ...tutorials]) {
      await hamburger(name, target, pagePath, 375).catch((error) => log(`ERROR ${name}:burger:${pagePath}`, String(error.stack).split("\n").slice(0, 3).join(" | ")));
    }
    for (const width of [320, 375, 560, 561, 800, 1280]) await layout(name, target, width).catch((error) => log(`ERROR ${name}:layout-${width}`, String(error)));
    await layout(name, target, 320, { withQuery: true }).catch((error) => log(`ERROR ${name}:layout-320q`, String(error)));
    await layout(name, target, 320, { openDrawer: true }).catch((error) => log(`ERROR ${name}:layout-320d`, String(error)));
  }
  log("console-errors", consoleLog);
  require("fs").writeFileSync(`${__dirname}/s3${process.env.ONLY ? "-" + process.env.ONLY : ""}.json`, JSON.stringify(out, null, 1));
}

main();
