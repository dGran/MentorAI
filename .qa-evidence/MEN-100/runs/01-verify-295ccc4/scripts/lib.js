"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("/private/tmp/claude-501/s/486902593559/scratchpad/qa-buscador/node_modules/playwright");

const SERVER = "/private/tmp/claude-501/s/486902593559/scratchpad/review209/server.py";
const AXE = "/private/tmp/claude-501/s/486902593559/scratchpad/men95/axe.min.js";
const BRANCH_ROOT = "/Users/davidgran/projects/mentorai-wt-men100";
const MAIN_ROOT = "/Users/davidgran/projects/mentorai";
const TARGETS = {
  branch: { root: BRANCH_ROOT, http: "http://localhost:8156/", file: `file://${BRANCH_ROOT}/`, port: 8156 },
  main: { root: MAIN_ROOT, http: "http://localhost:8150/", file: `file://${MAIN_ROOT}/`, port: 8150 },
};
const ASSETS = `${BRANCH_ROOT}/.qa-evidence/MEN-100/runs/01-verify-295ccc4/assets`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const consoleLog = [];

function startServers() {
  return Object.values(TARGETS).map((target) => spawn("python3", [SERVER, target.root, String(target.port)], { stdio: "ignore" }));
}

async function withBrowser(fn, { viewport = { width: 1280, height: 800 }, colorScheme = "light", offline = false } = {}) {
  const cacheRoot = path.join(os.homedir(), ".cache/mentorai-qa-tmp");
  fs.mkdirSync(cacheRoot, { recursive: true });
  const profile = fs.mkdtempSync(path.join(cacheRoot, "cdp-"));
  let context = null;

  try {
    context = await chromium.launchPersistentContext(profile, {
      headless: true,
      channel: "chrome",
      serviceWorkers: "block",
      viewport,
      colorScheme,
      args: ["--allow-file-access-from-files"],
    });
    if (offline) await context.setOffline(true);
    const page = context.pages()[0] ?? (await context.newPage());
    page.on("console", (message) => {
      if (message.type() === "error") consoleLog.push({ url: page.url(), text: message.text() });
    });
    page.on("pageerror", (error) => consoleLog.push({ url: page.url(), text: `pageerror: ${error}` }));
    return await fn(page, context);
  } finally {
    if (context) await context.close().catch(() => {});
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(ASSETS, `${name}.png`), fullPage: false });
}

const pageState = (page) =>
  page.evaluate(() => {
    const visible = (element) => Boolean(element) && !element.hidden && element.getClientRects().length > 0;
    const byId = (id) => document.getElementById(id);
    const empty = byId("cards-empty");
    const status = byId("cards-status");
    const searchEverywhere = byId("cards-search-everywhere");
    const retry = byId("cards-retry");
    return {
      query: byId("catalog-search")?.value,
      visibleCards: [...document.querySelectorAll("#cards [data-slug]")].filter((card) => !card.hidden && card.getClientRects().length > 0).map((card) => card.dataset.slug),
      status: visible(status) ? status.textContent.replace(/\s+/g, " ").trim() : null,
      retry: visible(retry) ? retry.textContent.trim() : null,
      empty: visible(empty) ? (byId("cards-empty-text") ?? empty).textContent.replace(/\s+/g, " ").trim() : null,
      searchEverywhere: visible(searchEverywhere) ? searchEverywhere.textContent.trim() : null,
      isIndexLoaded: Boolean(window.MENTORAI_SEARCH),
    };
  });

async function axe(page) {
  await page.addScriptTag({ path: AXE });
  return page.evaluate(async () => {
    const result = await window.axe.run(document, { resultTypes: ["violations"] });
    return result.violations.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.map((node) => node.target.join(" ")) }));
  });
}

module.exports = { TARGETS, ASSETS, wait, consoleLog, startServers, withBrowser, shot, pageState, axe };
