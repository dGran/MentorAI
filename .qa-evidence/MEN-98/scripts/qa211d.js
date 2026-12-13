"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("playwright");
const SERVER = "/private/tmp/claude-501/s/486902593559/scratchpad/review209/server.py";
const ASSETS = path.join(process.env.RUN_DIR, "assets");
const lum = (s) => { const [r, g, b] = s.match(/[\d.]+/g).slice(0, 3).map(Number).map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
(async () => {
  const server = spawn("python3", [SERVER, "/Users/davidgran/projects/mentorai-wt-men98", "8153"], { stdio: "ignore" });
  for (let i = 0; i < 80; i++) { try { if ((await fetch("http://localhost:8153/index.html")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  const base = path.join(os.homedir(), ".cache/mentorai-qa-tmp"); fs.mkdirSync(base, { recursive: true });
  const profile = fs.mkdtempSync(path.join(base, "cdp-"));
  let context; const out = {};
  try {
    context = await chromium.launchPersistentContext(profile, { headless: true, channel: "chrome", serviceWorkers: "block" });
    for (const theme of ["light", "dark"]) for (const width of [1280, 375]) {
      const page = await context.newPage();
      const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
      await page.setViewportSize({ width, height: width === 375 ? 812 : 800 });
      await page.addInitScript((t) => localStorage.setItem("academia-theme", t), theme);
      await page.goto("http://localhost:8153/index.html", { waitUntil: "load" });
      await page.click("#home-search"); await page.keyboard.type("docker kubernetes", { delay: 30 });
      await page.waitForFunction(() => Boolean(window.MENTORAI_SEARCH)); await page.waitForTimeout(400);
      await page.locator("#home-results .mini-card__desc--match").first().scrollIntoViewIfNeeded();
      const info = await page.evaluate(() => { const m = document.querySelector("#home-results mark"); const s = getComputedStyle(m); const card = getComputedStyle(m.closest(".mini-card")); return { theme: document.documentElement.dataset.theme, mark: [s.color, s.backgroundColor], cardBg: card.backgroundColor, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
      const bg = info.mark[1].includes("0)") || info.mark[1] === "rgba(0, 0, 0, 0)" ? info.cardBg : info.mark[1];
      info.markContrast = ratio(info.mark[0], bg); info.errors = errs;
      await page.screenshot({ path: path.join(ASSETS, `rama-fragmento-${theme}-${width}.png`) });
      await page.goto("http://localhost:8153/articulos.html", { waitUntil: "load" });
      await page.click("#catalog-search"); await page.keyboard.type("php docker", { delay: 30 }); await page.waitForTimeout(800);
      info.articulosOverflowX = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await page.screenshot({ path: path.join(ASSETS, `rama-articulos-${theme}-${width}.png`) });
      out[`${theme}-${width}`] = info; await page.close();
    }
  } finally { if (context) await context.close().catch(() => {}); fs.rmSync(profile, { recursive: true, force: true }); server.kill(); fs.writeFileSync(path.join(ASSETS, "visual.json"), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out)); }
})();
