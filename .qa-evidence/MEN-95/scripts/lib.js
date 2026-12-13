"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { chromium } = require("/private/tmp/claude-501/s/486902593559/scratchpad/qa-buscador/node_modules/playwright");

const BRANCH_ROOT = "/Users/davidgran/projects/mentorai-wt-men95";
const MAIN_ROOT = "/Users/davidgran/projects/mentorai";
const BRANCH = "http://127.0.0.1:8154/";
const MAIN = "http://127.0.0.1:8150/";
const FILE = `file://${BRANCH_ROOT}/`;
const ASSETS = process.env.QA_ASSETS || `${BRANCH_ROOT}/.qa-evidence/MEN-95/runs/01-verify-b58cf24/assets`;
const EXECUTABLE = `${os.homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const INDEX_PATTERN = /\/tutorials\/search-index\.js(\?.*)?$/;

const indexBodies = {};
function indexBody(root) {
  if (!indexBodies[root]) indexBodies[root] = require(`${root}/scripts/generar-indice.js`).construir();
  return indexBodies[root];
}

function loadGlobals(root, files) {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  for (const file of files) vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox);
  return sandbox.window;
}

async function withBrowser(run, options = {}) {
  const base = path.join(os.homedir(), ".cache/mentorai-qa-tmp");
  fs.mkdirSync(base, { recursive: true });
  const profile = fs.mkdtempSync(path.join(base, "cdp-"));
  let context = null;
  try {
    context = await chromium.launchPersistentContext(profile, {
      headless: true,
      executablePath: EXECUTABLE,
      serviceWorkers: "block",
      viewport: options.viewport ?? { width: 1280, height: 800 },
      args: ["--allow-file-access-from-files"],
    });
    return await run(context);
  } finally {
    if (context) await context.close().catch(() => {});
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

async function newPage(context, { root = BRANCH_ROOT, indexMode = "ok", indexDelayMs = 0, viewport } = {}) {
  const page = await context.newPage();
  if (viewport) await page.setViewportSize(viewport);
  const log = { errors: [], indexRequests: [] };
  page.on("console", (message) => {
    if (message.type() === "error") log.errors.push(message.text());
  });
  page.on("pageerror", (error) => log.errors.push(`pageerror: ${error.message}`));
  const state = { mode: indexMode };
  await page.route(INDEX_PATTERN, async (route) => {
    log.indexRequests.push({ url: route.request().url(), at: Date.now(), mode: state.mode });
    if (state.mode === "abort") return route.abort("failed");
    if (indexDelayMs) await new Promise((resolve) => setTimeout(resolve, indexDelayMs));
    return route.fulfill({ status: 200, contentType: "application/javascript", body: indexBody(root) });
  });
  page.log = log;
  page.indexState = state;
  return page;
}

const shot = (page, name, options = {}) => page.screenshot({ path: `${ASSETS}/${name}.png`, ...options });

module.exports = { BRANCH, MAIN, FILE, BRANCH_ROOT, MAIN_ROOT, ASSETS, withBrowser, newPage, shot, indexBody, loadGlobals, INDEX_PATTERN };
