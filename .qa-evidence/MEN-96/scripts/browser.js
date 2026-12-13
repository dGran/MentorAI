"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("/private/tmp/claude-501/s/486902593559/scratchpad/qa-buscador/node_modules/playwright");

const [, , ROOT, PORT_TEXT, OUT, LABEL] = process.argv;
const PORT = Number(PORT_TEXT);
const HTTP = `http://localhost:${PORT}/`;
const FILE = `file://${ROOT}/`;
const SERVER = "/private/tmp/claude-501/s/486902593559/scratchpad/qa-buscador/server.py";
const CHROME = path.join(os.homedir(), "Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell");
const QUERIES = process.env.QUERIES ? JSON.parse(process.env.QUERIES) : ["copiar", "resumen", "8592", "año", "AÑO", "pequeño", "pequeno", "diseño", "diseno", "autenticación", "AUTENTICACION", "autenticacion", "AuTeNtIcAcIóN", "producción"];
const SHOTS = process.argv.includes("--shots");

fs.mkdirSync(OUT, { recursive: true });
const results = [];
const consoleErrors = [];

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt++) {
    try { if ((await fetch(HTTP)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("server did not start");
}

function watch(page, where) {
  page.on("pageerror", (e) => consoleErrors.push({ where, type: "pageerror", text: e.message }));
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push({ where, type: "console", text: m.text() }); });
}

async function homeQuery(page, query) {
  await page.fill("#home-search", query);
  await page.waitForFunction(() => Boolean(window.MENTORAI_SEARCH), null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(250);
  return page.evaluate((q) => {
    const host = document.getElementById("home-results");
    const terms = window.MentorAI.searchTerms(q);
    const found = window.MentorAI.SearchEngine.find(terms);
    const frags = [...host.querySelectorAll(".mini-card__desc--match")];
    const marks = frags.map((f) => f.querySelector("mark")?.textContent ?? "");
    const qn = terms[0] ?? "";
    return {
      sub: host.querySelector(".shelf__sub")?.textContent.trim() ?? "",
      status: document.getElementById("home-search-status")?.textContent ?? "",
      tutorials: found.inMetadata.length + found.inContent.length,
      inContent: found.inContent.length,
      cards: host.querySelectorAll("a.mini-card").length,
      hasAnomalias: [...host.querySelectorAll("a.mini-card")].some((a) => a.getAttribute("href").includes("bd-anomalias-en-dos-terminales")),
      slugs: [...found.inMetadata, ...found.inContent].map((t) => t.slug),
      fragments: frags.length,
      marksSample: marks.slice(0, 6),
      badMarks: marks.filter((m) => window.MentorAI.normalize(m) !== qn).slice(0, 5),
      fragsWithAccents: frags.filter((f) => /[áéíóúñÁÉÍÓÚÑ]/.test(f.textContent)).length,
      firstFragment: frags[0]?.textContent.trim().slice(0, 220) ?? null,
    };
  }, query);
}

async function articlesQuery(page, query) {
  await page.fill("#catalog-search", query);
  await page.waitForFunction(() => Boolean(window.MENTORAI_SEARCH), null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(250);
  return page.evaluate(() => {
    const cards = [...document.querySelectorAll("#cards [data-slug]")];
    const visible = cards.filter((c) => !c.classList.contains("is-hidden"));
    return { total: cards.length, visible: visible.length, hasAnomalias: visible.some((c) => c.dataset.slug === "bd-anomalias-en-dos-terminales"), emptyShown: !document.getElementById("cards-empty").hidden };
  });
}

async function run(context, base, vehicle) {
  const page = await context.newPage();
  watch(page, `${vehicle}:index`);
  await page.goto(`${base}index.html`);
  await page.waitForLoadState("load");
  for (const q of QUERIES) results.push({ vehicle, view: "home", query: q, ...(await homeQuery(page, q)) });
  if (SHOTS) {
    for (const [q, name] of [["autenticación", "autenticacion"], ["año", "anio"], ["diseño", "disenio"], ["copiar", "copiar"]]) {
      await homeQuery(page, q);
      await page.locator("#home-results").scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(OUT, `${LABEL}-${vehicle}-${context._tag}-home-${name}.png`) });
    }
  }
  await page.close();

  const art = await context.newPage();
  watch(art, `${vehicle}:articulos`);
  await art.goto(`${base}articulos.html`);
  await art.waitForLoadState("load");
  for (const q of QUERIES) results.push({ vehicle, view: "articulos", query: q, ...(await articlesQuery(art, q)) });
  if (SHOTS) {
    await articlesQuery(art, "año");
    await art.screenshot({ path: path.join(OUT, `${LABEL}-${vehicle}-${context._tag}-articulos-anio.png`) });
  }
  await art.close();
}

async function main() {
  const server = spawn("python3", ["-I", SERVER, String(PORT), ROOT], { stdio: "ignore" });
  const configs = [
    { tag: "desktop-light", viewport: { width: 1280, height: 900 }, scheme: "light" },
    { tag: "m375-dark", viewport: { width: 375, height: 812 }, scheme: "dark" },
  ];
  if (process.argv.includes("--all-themes")) configs.push(
    { tag: "desktop-dark", viewport: { width: 1280, height: 900 }, scheme: "dark" },
    { tag: "m375-light", viewport: { width: 375, height: 812 }, scheme: "light" });
  try {
    await waitForServer();
    for (const cfg of configs) {
      for (const [base, vehicle] of [[HTTP, "http"], [FILE, "file"]]) {
        const profile = fs.mkdtempSync(path.join(os.homedir(), ".cache/mentorai-qa-tmp/cdp-"));
        let context;
        try {
          context = await chromium.launchPersistentContext(profile, { headless: true, executablePath: CHROME, viewport: cfg.viewport, colorScheme: cfg.scheme, serviceWorkers: "block", deviceScaleFactor: 1 });
          context._tag = cfg.tag;
          await context.addInitScript((s) => { try { localStorage.setItem("academia-theme", s); } catch {} }, cfg.scheme);
          const before = results.length;
          await run(context, base, `${vehicle}`);
          for (const r of results.slice(before)) r.config = cfg.tag;
        } finally {
          await context?.close();
          fs.rmSync(profile, { recursive: true, force: true });
        }
        if (!SHOTS && cfg !== configs[0]) break;
      }
      if (!SHOTS) break;
    }
  } finally {
    server.kill();
  }
  fs.writeFileSync(path.join(OUT, `${LABEL}-resultados.json`), JSON.stringify({ results, consoleErrors }, null, 1));
  const rows = results.filter((r) => r.config === "desktop-light");
  for (const r of rows) console.log(LABEL, r.vehicle, r.view.padEnd(9), r.query.padEnd(14), r.view === "home" ? `tut=${r.tutorials} cards=${r.cards} anomalias=${r.hasAnomalias} frags=${r.fragments} acentos=${r.fragsWithAccents} badMarks=${JSON.stringify(r.badMarks)} marks=${JSON.stringify(r.marksSample.slice(0,3))}` : `visible=${r.visible}/${r.total} anomalias=${r.hasAnomalias}`);
  console.log(LABEL, "consoleErrors", JSON.stringify(consoleErrors));
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
