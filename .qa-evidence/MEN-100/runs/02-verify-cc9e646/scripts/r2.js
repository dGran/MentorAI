"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { chromium } = require("/private/tmp/claude-501/s/486902593559/scratchpad/qa-buscador/node_modules/playwright");

const AXE = "/private/tmp/claude-501/s/486902593559/scratchpad/men95/axe.min.js";
const ASSETS = "/Users/davidgran/projects/mentorai-wt-men100/.qa-evidence/MEN-100/runs/02-verify-cc9e646/assets";
const TARGETS = { antes: "http://localhost:8158/", despues: "http://localhost:8156/" };
const URL_QUERY = "https://dgran.github.io/MentorAI/articulos.html";
const LENGTHS = [33, 34, 43, 56];
const VIEWPORTS = [{ width: 320, height: 640 }, { width: 375, height: 740 }];
const THEMES = ["light", "dark"];
const SPANISH_NO_MATCH = "jardinería ornamental mediterránea";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const out = {};
const errors = [];
const log = (key, value) => {
  out[key] = value;
  console.log(key, JSON.stringify(value));
};

async function withPage(fn, { viewport, theme }) {
  const root = path.join(os.homedir(), ".cache/mentorai-qa-tmp");
  fs.mkdirSync(root, { recursive: true });
  const profile = fs.mkdtempSync(path.join(root, "cdp-"));
  let context = null;
  try {
    context = await chromium.launchPersistentContext(profile, { headless: true, channel: "chrome", serviceWorkers: "block", viewport, colorScheme: theme });
    const page = context.pages()[0] ?? (await context.newPage());
    await page.addInitScript((value) => localStorage.setItem("academia-theme", value), theme);
    page.on("console", (message) => message.type() === "error" && errors.push({ url: page.url(), text: message.text() }));
    page.on("pageerror", (error) => errors.push({ url: page.url(), text: String(error) }));
    return await fn(page);
  } finally {
    if (context) await context.close().catch(() => {});
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

const measure = (page) =>
  page.evaluate(() => {
    const brokenWords = (element) => {
      if (!element || element.hidden || !element.getClientRects().length) return null;
      const broken = [];
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const regex = /\S+/g;
        let match;
        while ((match = regex.exec(node.data))) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const tops = new Set([...range.getClientRects()].filter((rect) => rect.width > 0).map((rect) => Math.round(rect.top)));
          if (tops.size > 1) broken.push(match[0]);
        }
      }
      return broken;
    };
    const box = (id) => {
      const element = document.getElementById(id);
      if (!element || element.hidden || !element.getClientRects().length) return null;
      const rect = element.getBoundingClientRect();
      return [rect.left, rect.right].map(Math.round);
    };
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      emptyText: document.getElementById("cards-empty-text")?.textContent,
      emptyBox: box("cards-empty-text"),
      buttonBox: box("cards-search-everywhere"),
      statusBox: box("cards-status"),
      brokenEmpty: brokenWords(document.getElementById("cards-empty-text")),
      brokenButton: brokenWords(document.getElementById("cards-search-everywhere")),
      brokenStatus: brokenWords(document.getElementById("cards-status")),
    };
  });

const ready = (page) => page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});

async function longQueries(name, base, viewport, theme) {
  const tag = `${viewport.width}-${theme}`;
  await withPage(async (page) => {
    await page.goto(`${base}articulos.html?q=${encodeURIComponent(URL_QUERY)}`);
    await ready(page);
    await page.waitForTimeout(300);
    log(`${name}:${tag}:url-por-q`, await measure(page));
    await page.screenshot({ path: `${ASSETS}/${name}-url-larga-${tag}.png` });
    await page.fill("#catalog-search", "");
    await page.focus("#catalog-search");
    await page.keyboard.insertText(URL_QUERY);
    await wait(300);
    log(`${name}:${tag}:url-pegada`, await measure(page));
    for (const length of LENGTHS) {
      await page.fill("#catalog-search", "x".repeat(length));
      await wait(250);
      log(`${name}:${tag}:x${length}`, await measure(page));
      if (length === 56 && viewport.width === 320) await page.screenshot({ path: `${ASSETS}/${name}-56-caracteres-${tag}.png` });
    }
  }, { viewport, theme });
}

async function regressions(name, base, viewport, theme) {
  const tag = `${viewport.width}-${theme}`;
  await withPage(async (page) => {
    await page.goto(`${base}articulos.html`);
    await page.waitForSelector("#cards [data-slug]");
    await page.type("#catalog-search", SPANISH_NO_MATCH, { delay: 10 });
    await ready(page);
    await wait(300);
    log(`${name}:${tag}:vacio-normal`, await measure(page));
    await page.screenshot({ path: `${ASSETS}/${name}-vacio-normal-${tag}.png` });
    await page.fill("#catalog-search", "");
    await page.click("#open-filters");
    await wait(400);
    await page.click('#drawer-filters [data-filter="php"]');
    await page.keyboard.press("Escape");
    await wait(300);
    await page.type("#catalog-search", "zzqxw", { delay: 10 });
    await wait(300);
    log(`${name}:${tag}:vacio-con-filtro`, await measure(page));
    await page.screenshot({ path: `${ASSETS}/${name}-vacio-con-filtro-${tag}.png` });
  }, { viewport, theme });
  await withPage(async (page) => {
    await page.route("**/search-index.js", (route) => route.abort());
    await page.goto(`${base}articulos.html`);
    await page.waitForSelector("#cards [data-slug]");
    await page.type("#catalog-search", "nginx", { delay: 10 });
    await wait(1200);
    log(`${name}:${tag}:abortado`, await measure(page));
    await page.screenshot({ path: `${ASSETS}/${name}-abortado-${tag}.png` });
  }, { viewport, theme });
}

async function axeEmpty(name, base, theme, query) {
  await withPage(async (page) => {
    await page.goto(`${base}articulos.html?q=${encodeURIComponent(query)}`);
    await ready(page);
    await wait(300);
    await page.addScriptTag({ path: AXE });
    const violations = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.length })));
    log(`${name}:axe-320-${theme}:${query.slice(0, 20)}`, violations);
  }, { viewport: { width: 320, height: 640 }, theme });
}

async function main() {
  const run = (label, fn) => fn().catch((error) => log(`ERROR ${label}`, String(error.stack).split("\n").slice(0, 3).join(" | ")));
  for (const [name, base] of Object.entries(TARGETS)) {
    for (const viewport of VIEWPORTS) {
      for (const theme of THEMES) {
        await run(`${name}-long`, () => longQueries(name, base, viewport, theme));
        await run(`${name}-reg`, () => regressions(name, base, viewport, theme));
      }
    }
    for (const theme of THEMES) for (const query of ["zzqxw", URL_QUERY]) await run(`${name}-axe`, () => axeEmpty(name, base, theme, query));
  }
  log("console-errors", errors);
  fs.writeFileSync(`${ASSETS}/r2.json`, JSON.stringify(out, null, 1));
}

main();
