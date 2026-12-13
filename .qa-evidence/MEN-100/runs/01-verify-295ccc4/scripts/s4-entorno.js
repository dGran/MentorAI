"use strict";
const { TARGETS, wait, consoleLog, withBrowser, shot, pageState, axe } = require("./lib");

const out = {};
const log = (key, value) => {
  out[key] = value;
  console.log(key, JSON.stringify(value));
};

const luminance = ([r, g, b]) => {
  const channel = (value) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
};

async function contrast(name, target, theme) {
  await withBrowser(
    async (page) => {
      await page.addInitScript((value) => localStorage.setItem("academia-theme", value), theme);
      await page.goto(`${target.http}articulos.html`);
      await page.waitForSelector("#catalog-search");
      const colors = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        const rgb = (color) => {
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = "#000";
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
        };
        const input = document.getElementById("catalog-search");
        const style = getComputedStyle(input);
        const placeholder = getComputedStyle(input, "::placeholder");
        const bodyBg = getComputedStyle(document.body).backgroundColor;
        const rootBg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
        return {
          theme: document.documentElement.dataset.theme,
          border: rgb(style.borderTopColor),
          borderRaw: style.borderTopColor,
          inputBg: rgb(style.backgroundColor),
          placeholder: rgb(placeholder.color),
          placeholderRaw: placeholder.color,
          placeholderOpacity: placeholder.opacity,
          pageBg: rgb(rootBg || bodyBg),
          pageBgRaw: rootBg || bodyBg,
        };
      });
      log(`${name}:contrast:${theme}`, {
        ...colors,
        borderVsInputBg: ratio(colors.border, colors.inputBg),
        borderVsPageBg: ratio(colors.border, colors.pageBg),
        placeholderVsInputBg: ratio(colors.placeholder, colors.inputBg),
      });
    },
    { colorScheme: theme }
  );
}

const severe = (violations) => violations.filter((violation) => ["critical", "serious"].includes(violation.impact));

async function axeRun(name, target, { width, theme, state }) {
  await withBrowser(
    async (page) => {
      await page.addInitScript((value) => localStorage.setItem("academia-theme", value), theme);
      await page.goto(`${target.http}articulos.html${state === "empty" ? "?q=zzqxw" : ""}`);
      await page.waitForSelector("#cards [data-slug]", { state: "attached" });
      if (state === "empty") await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});
      if (state === "drawer") {
        await page.click("#open-filters");
        await wait(500);
      }
      await wait(300);
      const violations = await axe(page);
      log(`${name}:axe:${width}:${theme}:${state}`, { severe: severe(violations), others: violations.filter((violation) => !severe([violation]).length).map((violation) => `${violation.impact}:${violation.id}`) });
    },
    { viewport: { width, height: 800 }, colorScheme: theme }
  );
}

async function fileProtocol(target) {
  await withBrowser(
    async (page) => {
      await page.goto(`${target.file}articulos.html?q=docker`);
      await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});
      await wait(400);
      const withQuery = await pageState(page);
      await page.fill("#catalog-search", "");
      await page.type("#catalog-search", "zzqxw", { delay: 20 });
      await wait(300);
      const empty = await pageState(page);
      await page.click("#cards-search-everywhere");
      await wait(400);
      const palette = await page.evaluate(() => ({ open: document.getElementById("search-palette").open, value: document.querySelector("#search-palette input").value }));
      await page.keyboard.press("Escape");
      await wait(300);
      const focus = await page.evaluate(() => document.activeElement?.id);
      await page.setViewportSize({ width: 375, height: 740 });
      await wait(300);
      await page.click("#open-filters");
      await wait(400);
      const drawer = await page.evaluate(() => ({ isOpen: document.getElementById("filter-drawer").classList.contains("is-open"), isInside: document.getElementById("filter-drawer").contains(document.activeElement) }));
      await page.keyboard.press("Escape");
      await wait(300);
      await shot(page, "branch-13-file-protocol-375");
      log("branch:file", { withQuery: { count: withQuery.visibleCards.length, input: withQuery.query, loaded: withQuery.isIndexLoaded }, empty, palette, focusAfterPalette: focus, drawer, focusAfterDrawer: await page.evaluate(() => document.activeElement?.id) });
    },
    { offline: true }
  );
}

async function perf(name, target, cpuThrottle) {
  await withBrowser(async (page, context) => {
    await page.goto(`${target.http}articulos.html`);
    await page.waitForSelector("#cards [data-slug]");
    await page.evaluate(() => window.MentorAI.Search.cargar && window.MentorAI.Search.cargar());
    await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 });
    if (cpuThrottle > 1) {
      const session = await context.newCDPSession(page);
      await session.send("Emulation.setCPUThrottlingRate", { rate: cpuThrottle });
    }
    const timings = await page.evaluate(() => {
      const input = document.getElementById("catalog-search");
      const results = [];
      for (const text of ["contenedores docker compose", "base de datos relacional", "php memoria opcache"]) {
        input.value = "";
        input.dispatchEvent(new Event("input"));
        for (let index = 1; index <= text.length; index += 1) {
          input.value = text.slice(0, index);
          const started = performance.now();
          input.dispatchEvent(new Event("input"));
          document.body.offsetHeight;
          results.push(performance.now() - started);
        }
      }
      results.sort((a, b) => a - b);
      const pick = (q) => Math.round(results[Math.min(results.length - 1, Math.floor(results.length * q))] * 10) / 10;
      return { n: results.length, p50: pick(0.5), p95: pick(0.95), max: Math.round(results[results.length - 1] * 10) / 10 };
    });
    log(`${name}:perf:cpu${cpuThrottle}x`, timings);
  });
}

async function mobileFilteringApplies(target) {
  await withBrowser(
    async (page) => {
      await page.goto(`${target.http}articulos.html`);
      await page.waitForSelector("#cards [data-slug]");
      const before = (await pageState(page)).visibleCards.length;
      await page.click("#open-filters");
      await wait(300);
      await page.click('#drawer-filters [data-filter="php"]');
      await wait(200);
      const afterChip = (await pageState(page)).visibleCards.length;
      const accessibleName = await page.evaluate(() => {
        const count = document.getElementById("open-filters-count");
        return { countVisible: !count.hidden, inlineChipActive: document.querySelector("#filters .chip.is-active")?.dataset.filter };
      });
      await page.keyboard.press("Escape");
      await wait(300);
      const snapshot = await page.locator("#open-filters").ariaSnapshot();
      await page.setViewportSize({ width: 1280, height: 800 });
      await wait(300);
      const desktop = await page.evaluate(() => ({ activeInline: document.querySelector("#filters .chip.is-active")?.dataset.filter, countVisible: getComputedStyle(document.getElementById("open-filters-count")).display }));
      await page.setViewportSize({ width: 375, height: 740 });
      await page.click("#open-filters");
      await wait(300);
      await page.setViewportSize({ width: 1280, height: 800 });
      await wait(400);
      const resizedOpen = await page.evaluate(() => ({ isOpen: document.getElementById("filter-drawer").classList.contains("is-open"), overflow: document.body.style.overflow, backdrop: getComputedStyle(document.getElementById("filter-drawer-backdrop")).display }));
      await shot(page, "branch-14-panel-abierto-redimensionado-1280");
      await page.keyboard.press("Escape");
      await wait(300);
      log("branch:mobile-filtering", { before, afterChip, accessibleName, snapshot, desktop, resizedOpen, afterEscOverflow: await page.evaluate(() => document.body.style.overflow) });
    },
    { viewport: { width: 375, height: 740 } }
  );
}

async function main() {
  const run = async (label, fn) => fn().catch((error) => log(`ERROR ${label}`, String(error.stack).split("\n").slice(0, 3).join(" | ")));
  for (const [name, target] of Object.entries(TARGETS)) {
    for (const theme of ["light", "dark"]) await run(`${name}-contrast-${theme}`, () => contrast(name, target, theme));
    for (const width of [1280, 375]) {
      for (const theme of ["light", "dark"]) {
        for (const state of ["base", "empty", ...(width === 375 ? ["drawer"] : [])]) await run(`${name}-axe`, () => axeRun(name, target, { width, theme, state }));
      }
    }
    for (const throttle of [1, 4]) await run(`${name}-perf`, () => perf(name, target, throttle));
  }
  await run("file", () => fileProtocol(TARGETS.branch));
  await run("mobile-filtering", () => mobileFilteringApplies(TARGETS.branch));
  log("console-errors", consoleLog);
  require("fs").writeFileSync(`${__dirname}/s4.json`, JSON.stringify(out, null, 1));
}

main();
