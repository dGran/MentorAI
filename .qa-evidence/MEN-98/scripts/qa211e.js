"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("playwright");
const SERVER = "/private/tmp/claude-501/s/486902593559/scratchpad/review209/server.py";
const WT = "/Users/davidgran/projects/mentorai-wt-men98";
const TARGETS = { rama: [WT, 8153], main: ["/Users/davidgran/projects/mentorai", 8150] };
const ASSETS = path.join(process.env.RUN_DIR, "assets");
const BATTERY = ["test", "contenedores", "patrones", "índices", "colas", "cola", "kube", "postgr", "CI/CD", "C#", ".env", "PHP 8.4", "N+1", "pgvector", "Ctrl+K", "ÍNDICE", "autenticación", "docker kubernetes", "compose docker", "  docker   compose  ", "hash_equals", "X-Accel-Buffering", "kubernetes para desarrolladores", "k8s", "sobrevivir al fallo", "grado que no hiciste", "más allá de PHP", "channels", "sb-rls", "go", "btree", "sql", "cómo funciona un índice", "copiar", "resumen", "año", "node.js", "8592", "dokcer", '"base de datos"', "vector", "de la", "sql cache", "contenedor complejo", "CI/C/D"];
const SINGLE = [..."abcdefghijklmnopqrstuvwxyz0123456789", ".", "php", "ro", "eu", "año", "qué es docker", "docker kubernetes", "sql c", "CI/C"];
const out = {};
async function startServer([root, port]) {
  const proc = spawn("python3", [SERVER, root, String(port)], { stdio: "ignore" });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://localhost:${port}/index.html`)).ok) return proc; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  throw new Error("no server");
}
const INSTRUMENT = () => {
  window.__keys = []; let start = 0;
  window.addEventListener("input", () => { start = performance.now(); }, true);
  window.addEventListener("input", (e) => { window.__keys.push({ value: e.target.value, handler: performance.now() - start }); }, false);
};
function watch(page, label, errors) {
  page.on("pageerror", (e) => errors.push(`${label} pageerror ${e}`));
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("manifest") && !m.text().includes("Failed to load resource")) errors.push(`${label} console ${m.text()}`); });
}
async function typing(context, base, file, selector, label, errors) {
  const page = await context.newPage(); watch(page, label, errors);
  await page.addInitScript(INSTRUMENT);
  await page.goto(`${base}${file}`, { waitUntil: "load" });
  for (const q of BATTERY) {
    await page.click(selector); await page.keyboard.press("ControlOrMeta+A"); await page.keyboard.press("Backspace");
    await page.keyboard.type(q, { delay: 60 });
    await page.waitForTimeout(150);
  }
  const keys = await page.evaluate(() => window.__keys); await page.close();
  const h = keys.map((k) => k.handler).sort((a, b) => a - b);
  const r1 = (x) => Math.round(x * 10) / 10;
  return { keystrokes: keys.length, p50: r1(h[Math.floor(h.length / 2)]), p95: r1(h[Math.floor(h.length * 0.95)]), max: r1(h.at(-1)),
    over20: keys.filter((k) => k.handler > 20).map((k) => `${k.value}:${Math.round(k.handler)}`), over50: keys.filter((k) => k.handler > 50).map((k) => `${k.value}:${Math.round(k.handler)}`) };
}
async function marks(context, base, label, errors) {
  const page = await context.newPage(); watch(page, label, errors);
  await page.goto(`${base}index.html`, { waitUntil: "load" });
  await page.click("#home-search"); await page.keyboard.type("zqx"); await page.waitForFunction(() => Boolean(window.MENTORAI_SEARCH), null, { timeout: 30000 });
  const res = { queries: 0, fragments: 0, withoutMark: [], recorte: {} };
  for (const q of SINGLE) {
    await page.click("#home-search"); await page.keyboard.press("ControlOrMeta+A"); await page.keyboard.press("Backspace");
    await page.keyboard.type(q, { delay: 15 });
    await page.waitForTimeout(250);
    const cards = await page.evaluate(() => [...document.querySelectorAll("#home-results a.mini-card")].map((a) => {
      const p = a.querySelector(".mini-card__desc--match");
      return { slug: a.getAttribute("href").replace(/^tutorials\//, "").replace(/\.html$/, ""), frag: p ? p.textContent : null, marks: p ? [...p.querySelectorAll("mark")].map((m) => m.textContent) : [] };
    }));
    res.queries++;
    for (const c of cards) if (c.frag !== null) { res.fragments++; if (c.marks.length === 0) res.withoutMark.push(`${q} ${c.slug}`); }
    for (const slug of ["phpunit-integracion-bbdd", "sb-primer-proyecto", "ag-hooks-que-inyectan"]) {
      const c = cards.find((x) => x.slug === slug);
      if (c && ["ro", ".", "eu", "0", "php"].includes(q)) res.recorte[`${q} ${slug}`] = { fragment: c.frag ? c.frag.slice(0, 90) : "(sin fragmento: coincidencia en metadatos)", marks: c.marks.slice(0, 4) };
    }
    if (q === "año") res.añoMarks = [...new Set(cards.flatMap((c) => c.marks.map((m) => m.toLowerCase())))];
    if (q === "ro") await page.screenshot({ path: path.join(ASSETS, `${label}-recorte-ro.png`) });
  }
  await page.click("#home-search"); await page.keyboard.press("ControlOrMeta+A"); await page.keyboard.press("Backspace");
  await page.keyboard.type("X-Accel-Buffer", { delay: 15 }); await page.waitForTimeout(300);
  res.xaccelBuffer = await page.evaluate(() => ({ total: document.querySelectorAll("#home-results a.mini-card").length, marks: [...document.querySelectorAll("#home-results mark")].map((m) => m.textContent).slice(0, 6) }));
  await page.close(); return res;
}
(async () => {
  const servers = [await startServer(TARGETS.rama), await startServer(TARGETS.main)];
  const base = path.join(os.homedir(), ".cache/mentorai-qa-tmp"); fs.mkdirSync(base, { recursive: true });
  const profile = fs.mkdtempSync(path.join(base, "cdp-")); let context; const errors = [];
  try {
    context = await chromium.launchPersistentContext(profile, { headless: true, channel: "chrome", serviceWorkers: "block" });
    out["marcas-rama-http"] = await marks(context, "http://localhost:8153/", "rama", errors);
    out["marcas-rama-file"] = await marks(context, `file://${WT}/`, "rama-file", errors);
  } finally {
    if (context) await context.close().catch(() => {}); fs.rmSync(profile, { recursive: true, force: true }); for (const s of servers) s.kill();
    out.errors = errors; fs.writeFileSync(path.join(ASSETS, "marcas.json"), JSON.stringify(out, null, 1)); console.log("done");
  }
})();
