"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("playwright");

const SERVER = "/private/tmp/claude-501/s/486902593559/scratchpad/review209/server.py";
const TARGETS = { rama: ["/Users/davidgran/projects/mentorai-wt-men98", 8153], main: ["/Users/davidgran/projects/mentorai", 8150] };
const ASSETS = path.join(process.env.RUN_DIR, "assets");
const QUERIES = ["test", "contenedores", "patrones", "índices", "colas", "cola", "kube", "postgr", "CI/CD", "C#", ".env", "PHP 8.4", "N+1", "pgvector", "Ctrl+K", "ÍNDICE", "autenticación", "docker kubernetes", "compose docker", "hash_equals", "X-Accel-Buffering", "kubernetes para desarrolladores", "k8s", "sobrevivir al fallo", "grado que no hiciste", "más allá de PHP", "channels", "sb-rls", "go", "btree", "sql", "cómo funciona un índice", "copiar", "resumen", "año", "node.js", "8592", "dokcer", "base de datos", "vector", "de la", "errores en produccion", "api rest"];
const out = {};

async function startServer([root, port]) {
  const proc = spawn("python3", [SERVER, root, String(port)], { stdio: "ignore" });
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`http://localhost:${port}/index.html`)).ok) return proc; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("no server");
}

const INSTRUMENT = () => {
  window.__keys = [];
  let start = 0;
  window.addEventListener("input", () => { start = performance.now(); }, true);
  window.addEventListener("input", (event) => {
    const handler = performance.now() - start;
    const value = event.target.value;
    const t0 = start;
    requestAnimationFrame(() => setTimeout(() => window.__keys.push({ value, handler, toPaint: performance.now() - t0 })));
  }, false);
  window.__long = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push({ at: Math.round(e.startTime), ms: Math.round(e.duration) }); }).observe({ type: "longtask", buffered: true });
};

async function typing(context, target, selector, page_, { slow = false } = {}) {
  const page = await context.newPage();
  await page.addInitScript(INSTRUMENT);
  if (slow) await page.route("**/search-index.js", async (route) => { await new Promise((r) => setTimeout(r, 2500)); await route.continue(); });
  await page.goto(`http://localhost:${TARGETS[target][1]}/${page_}`, { waitUntil: "load" });
  const marks = [];
  for (const q of QUERIES) {
    await page.click(selector);
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.press("Backspace");
    await page.keyboard.type(q, { delay: 60 });
    await page.waitForTimeout(120);
    if (q === "test") await page.evaluate(() => window.__keys.push({ value: "<<index-loaded:" + Boolean(window.MENTORAI_SEARCH) + ">>", handler: 0, toPaint: 0 }));
  }
  await page.waitForTimeout(500);
  const data = await page.evaluate(() => ({ keys: window.__keys, long: window.__long, indexAt: performance.getEntriesByType("resource").filter((r) => r.name.includes("search-index")).map((r) => Math.round(r.responseEnd)) }));
  await page.close();
  const sorted = [...data.keys].sort((a, b) => b.handler - a.handler);
  const p = (arr, f) => Math.round(arr[Math.floor(arr.length * f)] * 10) / 10;
  const handlers = data.keys.map((k) => k.handler).sort((a, b) => a - b);
  const paints = data.keys.map((k) => k.toPaint).sort((a, b) => a - b);
  return {
    keystrokes: data.keys.length,
    handler: { p50: p(handlers, 0.5), p95: p(handlers, 0.95), max: Math.round(handlers.at(-1) * 10) / 10, over50: data.keys.filter((k) => k.handler > 50).map((k) => `${k.value}:${Math.round(k.handler)}`) },
    toPaint: { p50: p(paints, 0.5), p95: p(paints, 0.95), max: Math.round(paints.at(-1)), over50: data.keys.filter((k) => k.toPaint > 50).map((k) => `${k.value}:${Math.round(k.toPaint)}`) },
    top5: sorted.slice(0, 5).map((k) => `${k.value}:${Math.round(k.handler * 10) / 10}`),
    longTasks: data.long,
    indexResponseEnd: data.indexAt,
  };
}

async function fragments(context) {
  const page = await context.newPage();
  await page.goto(`http://localhost:${TARGETS.rama[1]}/index.html`, { waitUntil: "load" });
  const res = {};
  for (const q of ["errores en produccion", "api rest", "docker kubernetes", "qué es docker", "año"]) {
    await page.fill("#home-search", "");
    await page.click("#home-search");
    await page.keyboard.type(q, { delay: 20 });
    await page.waitForFunction(() => Boolean(window.MENTORAI_SEARCH));
    await page.waitForTimeout(300);
    res[q] = await page.evaluate(() => [...document.querySelectorAll("#home-results .mini-card__desc--match")].slice(0, 40).map((p) => ({
      slug: p.closest("a").getAttribute("href"),
      text: p.textContent,
      marks: [...p.querySelectorAll("mark")].map((m) => m.textContent),
    })));
  }
  await page.close();
  return res;
}

(async () => {
  const servers = [await startServer(TARGETS.rama), await startServer(TARGETS.main)];
  const base = path.join(os.homedir(), ".cache/mentorai-qa-tmp");
  fs.mkdirSync(base, { recursive: true });
  const profile = fs.mkdtempSync(path.join(base, "cdp-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, { headless: true, channel: "chrome", serviceWorkers: "block" });
    for (const t of ["rama", "main"]) {
      out[`inicio-${t}`] = await typing(context, t, "#home-search", "index.html");
      out[`inicio-${t}-red-lenta`] = await typing(context, t, "#home-search", "index.html", { slow: true });
      out[`articulos-${t}`] = await typing(context, t, "#catalog-search", "articulos.html");
    }
    const f = await fragments(context);
    fs.writeFileSync(path.join(ASSETS, "fragmentos-rama.json"), JSON.stringify(f, null, 1));
  } finally {
    if (context) await context.close().catch(() => {});
    fs.rmSync(profile, { recursive: true, force: true });
    for (const s of servers) s.kill();
    fs.writeFileSync(path.join(ASSETS, "tiempos-pulsacion.json"), JSON.stringify(out, null, 1));
    console.log(JSON.stringify(out));
  }
})();
