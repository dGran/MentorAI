const fs = require("fs");
const os = require("os");
const path = require("path");
const { chromium } = require("/private/tmp/claude-501/s/486902593559/scratchpad/ux-audit/node_modules/playwright");

const CHROME = "/Users/davidgran/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const TARGETS = {
  main: { http: "http://127.0.0.1:8150", file: "file:///Users/davidgran/projects/mentorai" },
  branch: { http: "http://127.0.0.1:8152", file: "file:///Users/davidgran/projects/mentorai-wt-men97" },
  fix05: { http: "http://127.0.0.1:8152", file: "file:///Users/davidgran/projects/mentorai-wt-men97" },
  fix: { http: "http://127.0.0.1:8152", file: "file:///Users/davidgran/projects/mentorai-wt-men97" },
};
const DOSSIER = "/Users/davidgran/projects/mentorai-wt-men97/.qa-evidence/MEN-97";
const RUNS = { main: "01-reproduce-aafccc6", branch: "02-verify-92dea49", fix: "04-verify-73bc81d", fix05: "05-verify-764bf8b" };

function assetsDir(target, sub = "") {
  const dir = path.join(DOSSIER, "runs", RUNS[target], "assets", sub);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function withBrowser(run) {
  fs.mkdirSync(path.join(os.homedir(), ".cache/mentorai-qa-tmp"), { recursive: true });
  const profile = fs.mkdtempSync(path.join(os.homedir(), ".cache/mentorai-qa-tmp/cdp-"));
  process.env.TMPDIR = profile;
  let browser = null;
  try {
    browser = await chromium.launch({ headless: true, executablePath: CHROME });
    await run(browser);
  } finally {
    if (browser) await browser.close().catch(() => {});
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

async function openPage(browser, { target, mode = "http", url, width, height = 800, theme = "light", seed = {} }) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, serviceWorkers: "block" });
  const page = await context.newPage();
  const originalClose = page.close.bind(page);
  page.close = async () => { await originalClose().catch(() => {}); await context.close().catch(() => {}); };
  await page.addInitScript(
    ({ theme, seed }) => {
      if (sessionStorage.getItem("qa-seeded")) return;
      try {
        localStorage.clear();
        localStorage.setItem("academia-theme", theme);
        for (const [key, value] of Object.entries(seed)) localStorage.setItem(key, value);
        sessionStorage.setItem("qa-seeded", "1");
      } catch {}
    },
    { theme, seed }
  );
  const errors = [];
  page.on("pageerror", (error) => errors.push("pageerror: " + String(error)));
  page.on("console", (message) => { if (message.type() === "error") errors.push("console: " + message.text()); });
  page.on("requestfailed", (request) => errors.push("requestfailed: " + request.url() + " " + (request.failure() || {}).errorText));
  await page.goto(TARGETS[target][mode] + "/" + url, { waitUntil: "load" });
  await page.waitForTimeout(250);
  page.__errors = errors;
  return page;
}

async function pool(items, workers, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: workers }, async () => { while (queue.length) await fn(queue.shift()); }));
}

module.exports = { withBrowser, openPage, pool, assetsDir, TARGETS, DOSSIER, RUNS };
