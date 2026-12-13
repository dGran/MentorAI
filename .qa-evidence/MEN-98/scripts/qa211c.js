"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("playwright");

const SERVER = "/private/tmp/claude-501/s/486902593559/scratchpad/review209/server.py";
const TARGETS = { rama: ["/Users/davidgran/projects/mentorai-wt-men98", 8153], main: ["/Users/davidgran/projects/mentorai", 8150] };
const ASSETS = path.join(process.env.RUN_DIR, "assets");
const VALUES = ["c", "d", "e", "s", "a", "CI/C", "CI/CD", "compose d", "docker c", "api rest c", "c d", "c d e", "a b c d e", "e s t a", "php d", "go a", "ia c", "x y", "1 2 3", "de c", "C# c", "s e r v", "kubernetes c", "php c", "test c", "sql c", "redis c", "docker e", "docker p", "contenedor c", "base de datos c", "errores en produccion c", "CI/CD c", "CI/C/D", "a/b/c/d", "X-Acce", "x", "c", "s"];
const out = {};

async function startServer([root, port]) {
  const proc = spawn("python3", [SERVER, root, String(port)], { stdio: "ignore" });
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`http://localhost:${port}/index.html`)).ok) return proc; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("no server");
}

const dispatch = (page, selector, value) => page.evaluate(({ selector, value }) => {
  const input = document.querySelector(selector);
  input.value = value;
  const t = performance.now();
  input.dispatchEvent(new Event("input", { bubbles: true }));
  return Math.round((performance.now() - t) * 10) / 10;
}, { selector, value });

(async () => {
  const servers = [await startServer(TARGETS.rama), await startServer(TARGETS.main)];
  const base = path.join(os.homedir(), ".cache/mentorai-qa-tmp");
  fs.mkdirSync(base, { recursive: true });
  const profile = fs.mkdtempSync(path.join(base, "cdp-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, { headless: true, channel: "chrome", serviceWorkers: "block" });
    for (const t of ["rama", "main", "rama-file"]) {
      for (const [file, selector] of [["index.html", "#home-search"], ["articulos.html", "#catalog-search"]]) {
        const page = await context.newPage();
        await page.goto(t === "rama-file" ? `file://${TARGETS.rama[0]}/${file}` : `http://localhost:${TARGETS[t][1]}/${file}`, { waitUntil: "load" });
        await page.evaluate(() => { window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ type: "longtask" }); });
        const first = await dispatch(page, selector, "zqx");
        await page.waitForFunction(() => Boolean(window.MENTORAI_SEARCH), null, { timeout: 20000 });
        await page.waitForTimeout(400);
        const arrival = await page.evaluate(() => window.__long.slice());
        const firstAfterIndex = await dispatch(page, selector, "kafka");
        const timings = {};
        for (const v of VALUES) {
          const runs = [];
          for (let i = 0; i < 5; i++) { await dispatch(page, selector, ""); runs.push(await dispatch(page, selector, v)); }
          runs.sort((a, b) => a - b);
          timings[v] = { median: runs[2], max: runs[4] };
        }
        out[`${t} ${file}`] = { firstKeystroke: first, longTasksWhenIndexArrives: arrival, firstQueryAfterIndex: firstAfterIndex, timings };
        await page.close();
      }
    }
  } finally {
    if (context) await context.close().catch(() => {});
    fs.rmSync(profile, { recursive: true, force: true });
    for (const s of servers) s.kill();
    fs.writeFileSync(path.join(ASSETS, "tiempos-peor-caso.json"), JSON.stringify(out, null, 1));
    console.log(JSON.stringify(out));
  }
})();
