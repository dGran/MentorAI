"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { spawn } = require("child_process");
const { chromium } = require("playwright");

const WT = "/Users/davidgran/projects/mentorai-wt-men98";
const MAIN_ROOT = "/Users/davidgran/projects/mentorai";
const SERVER = "/private/tmp/claude-501/s/486902593559/scratchpad/review209/server.py";
const RUN = process.env.RUN_DIR;
const ASSETS = path.join(RUN, "assets");
fs.mkdirSync(ASSETS, { recursive: true });

const TARGETS = {
  rama: { root: WT, port: 8153 },
  main: { root: MAIN_ROOT, port: 8150 },
};
const httpBase = (t) => `http://localhost:${TARGETS[t].port}/`;
const fileBase = (t) => `file://${TARGETS[t].root}/`;

const out = {};
const errors = [];
const save = (name, data) => fs.writeFileSync(path.join(ASSETS, name), JSON.stringify(data, null, 1));

const { loadRealSite, searchIn } = require(`${WT}/scripts/tests/buscador-sitio.js`);
const site = loadRealSite();
const { construir } = require(`${WT}/scripts/generar-indice.js`);
const indexSandbox = {};
indexSandbox.window = indexSandbox;
vm.createContext(indexSandbox);
vm.runInContext(construir(), indexSandbox);
const BODY = indexSandbox.MENTORAI_SEARCH;
const manifestSandbox = {};
manifestSandbox.window = manifestSandbox;
vm.createContext(manifestSandbox);
vm.runInContext(fs.readFileSync(`${WT}/tutorials/manifest.js`, "utf8"), manifestSandbox);
const MANIFEST = new Map(manifestSandbox.ACADEMIA_TUTORIALS.map((t) => [t.slug, t]));

const includes = (list, ...slugs) => slugs.every((s) => list.includes(s));
const CASES = [
  ["Q01", "test", (r) => includes(r.tutorials, "tests-que-no-estorban", "tipos-de-test")],
  ["Q02", "contenedores", (r) => includes(r.tutorials, "contenedor-di")],
  ["Q03", "patrones", (r) => includes(r.tutorials, "sd-outbox")],
  ["Q04", "índices", (r) => includes(r.tutorials, "cr-consultas-lentas")],
  ["Q05", "colas", (r) => includes(r.tutorials, "sd-colas-y-topicos", "rabbitmq")],
  ["Q06", "cola", (r) => !r.tutorials.includes("sd-falacias")],
  ["Q07", "kube", (r) => includes(r.courses, "k8s-para-devs") && includes(r.tutorials, "k8s-objetos")],
  ["Q08", "postgr", (r) => includes(r.tutorials, "postgres-jsonb") && includes(r.courses, "supabase")],
  ["Q09", "CI/CD", (r) => includes(r.courses, "ci-cd") && includes(r.tutorials, "ci-cd-que-es")],
  ["Q10", "C#", (r) => includes(r.tutorials, "go-que-es", "sb-que-es-supabase")],
  ["Q11", ".env", (r) => includes(r.tutorials, "config-y-entornos", "inf-configuracion-y-secretos")],
  ["Q12", "PHP 8.4", (r) => includes(r.tutorials, "patrones-en-el-framework", "interfaces")],
  ["Q13", "N+1", (r) => r.tutorials[0] === "problema-n-mas-1"],
  ["Q14", "pgvector", (r) => includes(r.tutorials, "sb-vectores-e-ia", "ia-embeddings-y-rag")],
  ["Q15", "Ctrl+K", (r) => r.tutorials.length === 0],
  ["Q16", "ÍNDICE", (r, same) => same("ÍNDICE", "indice")],
  ["Q17", "autenticación", (r, same) => same("autenticación", "autenticacion") && r.tutorials[0] === "autenticacion"],
  ["Q18", "docker kubernetes", (r) => includes(r.tutorials, "k8s-desplegar-tu-app")],
  ["Q19", "compose docker", (r, same) => same("compose docker", "docker compose")],
  ["Q20", "  docker   compose  ", (r, same) => same("  docker   compose  ", "docker compose")],
  ["Q21", "hash_equals", (r) => includes(r.tutorials, "pr-firmas-y-replay", "sec-csrf-moderno")],
  ["Q22", "X-Accel-Buffering", (r) => includes(r.tutorials, "pr-sse")],
  ["Q23", "kubernetes para desarrolladores", (r) => includes(r.courses, "k8s-para-devs")],
  ["Q24", "k8s", (r) => includes(r.courses, "k8s-para-devs")],
  ["Q25", "sobrevivir al fallo", (r) => includes(r.courses, "sistemas-distribuidos")],
  ["Q26", "grado que no hiciste", (r) => includes(r.paths, "el-grado-que-no-hiciste")],
  ["Q27", "más allá de PHP", (r) => includes(r.paths, "mas-alla-de-php")],
  ["Q28", "channels", (r) => r.tutorials[0] === "go-channels" && includes(r.courses, "go")],
  ["Q29", "sb-rls", (r) => includes(r.tutorials, "sb-rls")],
  ["Q30", "go", (r) => includes(r.courses, "go") && includes(r.tutorials, "go-channels")],
  ["Q31", "btree", (r) => includes(r.tutorials, "indices-btree")],
  ["Q32", "sql", (r) => includes(r.tutorials, "sd-replicacion")],
  ["Q33", "cómo funciona un índice", (r) => r.tutorials.slice(0, 5).includes("indices-btree")],
  ["Q34", "copiar", (r) => r.tutorials.length < 50],
  ["Q35", "resumen", (r) => r.tutorials.length < 100],
  ["Q36", "año", (r) => !r.tutorials.includes("bd-anomalias-en-dos-terminales")],
  ["Q37", "node.js", (r) => includes(r.tutorials, "rust-async-tokio")],
  ["Q38", "8592", (r) => r.tutorials.length === 0],
  ["Q39", "dokcer", (r) => r.tutorials.length > 0, "todo"],
  ["Q40", '"base de datos"', (r) => r.tutorials.length < 150, "todo"],
  ["Q41", "vector", (r) => includes(r.tutorials, "busqueda-full-text")],
  ["Q42", "de la", (r) => r.hidden && r.total === 0],
];

async function startServer(target) {
  const { root, port } = TARGETS[target];
  const proc = spawn("python3", [SERVER, root, String(port)], { stdio: "ignore" });
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(`http://localhost:${port}/index.html`)).ok) return proc;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`server ${target} did not start`);
}

const INSTRUMENT = () => {
  window.__inputMs = [];
  window.__events = [];
  window.__long = [];
  let start = 0;
  window.addEventListener("input", () => { start = performance.now(); }, true);
  window.addEventListener("input", () => { window.__inputMs.push(performance.now() - start); }, false);
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (["keydown", "keyup", "keypress", "input", "beforeinput"].includes(e.name)) {
          window.__events.push({ name: e.name, duration: e.duration, processing: e.processingEnd - e.processingStart });
        }
      }
    }).observe({ type: "event", durationThreshold: 16, buffered: true });
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ type: "longtask", buffered: true });
  } catch {}
};

function watch(page, label) {
  page.on("pageerror", (e) => errors.push({ label, url: page.url(), type: "pageerror", text: String(e) }));
  page.on("console", (m) => { if (m.type() === "error") errors.push({ label, url: page.url(), type: "console", text: m.text() }); });
  page.on("requestfailed", (r) => { if (!r.url().includes("favicon")) errors.push({ label, url: r.url(), type: "requestfailed", text: r.failure()?.errorText }); });
}

async function newPage(context, url, label, { slowIndexMs = 0 } = {}) {
  const page = await context.newPage();
  watch(page, label);
  await page.addInitScript(INSTRUMENT);
  if (slowIndexMs) {
    await page.route("**/search-index.js", async (route) => {
      await new Promise((r) => setTimeout(r, slowIndexMs));
      await route.continue();
    });
  }
  await page.goto(url, { waitUntil: "load" });
  return page;
}

const readHome = (page) => page.evaluate(() => {
  const host = document.getElementById("home-results");
  const hrefs = [...host.querySelectorAll("a.mini-card")].map((a) => a.getAttribute("href"));
  const r = { paths: [], courses: [], tutorials: [] };
  for (const h of hrefs) {
    if (h.startsWith("rutas.html#ruta-")) r.paths.push(decodeURIComponent(h.slice(16)));
    else if (h.startsWith("curso.html?slug=")) r.courses.push(decodeURIComponent(h.slice(16)));
    else r.tutorials.push(h.replace(/^tutorials\//, "").replace(/\.html$/, ""));
  }
  return {
    ...r,
    hidden: host.hidden,
    total: hrefs.length,
    title: host.querySelector(".shelf__title")?.textContent.trim() ?? "",
    sub: host.querySelector(".shelf__sub")?.textContent.trim() ?? "",
    status: document.getElementById("home-search-status")?.textContent ?? "",
    marksByCard: [...host.querySelectorAll("a.mini-card")].map((a) => [...a.querySelectorAll("mark")].map((m) => m.textContent)),
    newShelfHidden: document.getElementById("home-new")?.hidden,
    indexLoaded: Boolean(window.MENTORAI_SEARCH),
  };
});

async function settle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(250);
}

async function typeInto(page, selector, query, { delay = 20 } = {}) {
  await page.click(selector);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await page.keyboard.type(query, { delay });
  await settle(page);
}

async function homeBattery(context, base, label) {
  const page = await newPage(context, `${base}index.html`, label);
  const cache = {};
  const query = async (q) => {
    if (!(q in cache)) {
      await typeInto(page, "#home-search", q);
      cache[q] = await readHome(page);
    }
    return cache[q];
  };
  const strip = ({ paths, courses, tutorials }) => JSON.stringify({ paths, courses, tutorials });
  const rows = [];
  for (const [id, q, check, todo] of CASES) {
    const r = await query(q);
    const sames = [];
    const same = (a, b) => { sames.push([a, b]); return true; };
    check(r, same);
    let ok = true;
    for (const [a, b] of sames) ok = ok && strip(await query(a)) === strip(await query(b));
    ok = ok && Boolean(check(r, () => true));
    rows.push({ id, q, todo: Boolean(todo), pass: ok, paths: r.paths.length, courses: r.courses.length, tutorials: r.tutorials.length, top3: r.tutorials.slice(0, 3), title: r.title });
  }
  const timing = await page.evaluate(() => ({ inputMs: window.__inputMs, events: window.__events, long: window.__long }));
  await page.close();
  return { rows, cache, timing };
}

function compareWithNode(cache) {
  const mismatches = [];
  for (const [q, ui] of Object.entries(cache)) {
    const node = searchIn(site, q.trim());
    const a = JSON.stringify([ui.paths, ui.courses, ui.tutorials]);
    const b = JSON.stringify([node.paths, node.courses, node.tutorials]);
    if (a !== b) mismatches.push({ q, ui: [ui.paths.length, ui.courses.length, ui.tutorials.length], node: [node.paths.length, node.courses.length, node.tutorials.length] });
  }
  return mismatches;
}

async function letterByLetter(context, base, label, words, { warm = true } = {}) {
  const page = await newPage(context, `${base}index.html`, label);
  if (warm) {
    await typeInto(page, "#home-search", "zz");
    await page.waitForFunction(() => Boolean(window.MENTORAI_SEARCH), null, { timeout: 15000 }).catch(() => {});
  }
  const result = {};
  for (const word of words) {
    await page.click("#home-search");
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.press("Backspace");
    const steps = [];
    for (const ch of word) {
      await page.keyboard.type(ch);
      await settle(page);
      const r = await readHome(page);
      steps.push({ prefix: await page.inputValue("#home-search"), total: r.total, tutorials: r.tutorials.length, title: r.title });
    }
    result[word] = steps;
  }
  await page.close();
  return result;
}

async function slowIndex(context, base, label) {
  const page = await newPage(context, `${base}index.html`, label, { slowIndexMs: 4000 });
  const snapshots = {};
  for (const q of ["docker", "k8s", "kubernetes"]) {
    await page.click("#home-search");
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.press("Backspace");
    await page.keyboard.type(q, { delay: 40 });
    await page.waitForTimeout(150);
    const before = await readHome(page);
    if (q === "docker") await page.screenshot({ path: path.join(ASSETS, `${label}-red-lenta-antes-del-indice.png`) });
    await page.waitForFunction(() => Boolean(window.MENTORAI_SEARCH), null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(400);
    const after = await readHome(page);
    const all = (r) => [...r.paths.map((s) => `ruta:${s}`), ...r.courses.map((s) => `curso:${s}`), ...r.tutorials];
    const lost = all(before).filter((x) => !all(after).includes(x));
    snapshots[q] = { indexLoadedBefore: before.indexLoaded, before: before.total, beforeTitle: before.title, after: after.total, lost };
    if (q === "docker") await page.screenshot({ path: path.join(ASSETS, `${label}-red-lenta-despues-del-indice.png`) });
  }
  await page.close();
  return snapshots;
}

const normalize = (s) => String(s ?? "").toLowerCase().replace(/ñ/g, "\u0001").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\u0001/g, "ñ");
const textOf = (slug) => {
  const t = MANIFEST.get(slug) ?? {};
  return normalize([t.title, t.description, t.slug, t.topic, ...(t.categories ?? []), ...(t.tags ?? []), BODY[slug] ?? ""].join(" "));
};
const stemOf = (w) => normalize(w).replace(/(es|s)$/, "");

async function articulos(context, base, label, queries) {
  const page = await newPage(context, `${base}articulos.html`, label);
  const result = {};
  for (const q of queries) {
    await typeInto(page, "#catalog-search", q);
    await page.waitForFunction(() => Boolean(window.MENTORAI_SEARCH), null, { timeout: 15000 }).catch(() => {});
    await settle(page);
    const visible = await page.evaluate(() => [...document.querySelectorAll("[data-slug][data-search]:not(.is-hidden)")].map((c) => c.dataset.slug));
    const words = q.split(/\s+/).filter((w) => w.length > 2 || /^(go|ia|c#)$/i.test(w)).filter((w) => !["como", "cómo", "una", "los", "las", "del", "para", "que", "qué"].includes(w));
    const missing = visible.filter((slug) => {
      const text = textOf(slug).replace(/-/g, " ");
      return !words.every((w) => text.includes(stemOf(w)) || text.replace(/ñ/g, "n").includes(stemOf(w)));
    });
    result[q] = { visible: visible.length, cardsWithoutSomeTerm: missing, sample: visible.slice(0, 5) };
  }
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  result.__enter = { url: page.url(), value: await page.inputValue("#catalog-search") };
  const timing = await page.evaluate(() => ({ inputMs: window.__inputMs, events: window.__events, long: window.__long }));
  await page.close();
  return { result, timing };
}

async function homeFeatures(context, base, label) {
  const page = await newPage(context, `${base}index.html`, label);
  const r = {};
  const q = async (text) => { await typeInto(page, "#home-search", text); return readHome(page); };

  for (const text of ["año", "diseño", "diseno", "español", "espanol"]) r[text] = await q(text);
  r.n_checks = {
    anoSinAnomalias: !r["año"].tutorials.includes("bd-anomalias-en-dos-terminales"),
    disenoContieneDiseño: r["diseño"].tutorials.every((s) => r["diseno"].tutorials.includes(s)) && r["diseño"].tutorials.length > 0,
    espanolContieneEspañol: r["español"].tutorials.every((s) => r["espanol"].tutorials.includes(s)) && r["español"].tutorials.length > 0,
    marksAño: [...new Set(r["año"].marksByCard.flat().map((m) => m.toLowerCase()))].slice(0, 10),
  };
  await q("diseno");
  await page.screenshot({ path: path.join(ASSETS, `${label}-diseno.png`) });

  for (const text of ["C#", "go", "ia"]) {
    const res = await q(text);
    r[text] = { total: res.total, courses: res.courses, top5: res.tutorials.slice(0, 5), markTexts: [...new Set(res.marksByCard.flat().map((m) => m.toLowerCase()))] };
  }
  r["C#"].ok = (await q("C#")).tutorials.some((s) => s === "go-que-es") && (await q("C#")).tutorials.includes("sb-que-es-supabase");
  await page.screenshot({ path: path.join(ASSETS, `${label}-csharp.png`) });

  for (const text of ["errores en produccion", "api rest", "docker kubernetes"]) {
    const res = await q(text);
    const node = site.MentorAI.SearchEngine.search(text);
    const tut = node.results.filter((x) => x.kind === "tutorial");
    const firstWithout = tut.findIndex((x) => !x.hasEveryTerm);
    const lastWith = tut.map((x) => x.hasEveryTerm).lastIndexOf(true);
    r[text] = {
      total: res.total, tutorials: res.tutorials.length, top5: res.tutorials.slice(0, 5),
      withEveryTerm: tut.filter((x) => x.hasEveryTerm).length,
      everyTermFirst: firstWithout === -1 || lastWith < firstWithout,
      cardsWithMarksForAllTerms: res.marksByCard.filter((m) => {
        const set = new Set(m.map((x) => normalize(x)));
        return node.terms.every((t) => [...set].some((x) => x.startsWith(stemOf(t)) || x.includes(stemOf(t))));
      }).length,
    };
  }
  await q("errores en produccion");
  await page.screenshot({ path: path.join(ASSETS, `${label}-errores-en-produccion.png`) });

  for (const text of ["k8s", "sobrevivir al fallo", "composer", "outbox"]) {
    const res = await q(text);
    r[text] = { paths: res.paths, courses: res.courses, top3: res.tutorials.slice(0, 3) };
  }
  await q("sobrevivir al fallo");
  await page.screenshot({ path: path.join(ASSETS, `${label}-sobrevivir-al-fallo.png`) });

  const docker = await q("qué es docker");
  r["qué es docker"] = { total: docker.total, marked: docker.marksByCard.filter((m) => m.length).length, markTexts: [...new Set(docker.marksByCard.flat().map((m) => m.toLowerCase()))] };
  await page.screenshot({ path: path.join(ASSETS, `${label}-que-es-docker.png`) });

  const zx = await q("zx");
  r.zx = { title: zx.title, sub: zx.sub, status: zx.status, total: zx.total };
  await page.screenshot({ path: path.join(ASSETS, `${label}-zx.png`) });

  await page.click("#home-search");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await settle(page);
  const empty = await readHome(page);
  r.empty = { hidden: empty.hidden, total: empty.total, newShelfHidden: empty.newShelfHidden, status: empty.status };

  await typeInto(page, "#home-search", "docker");
  const urlBefore = page.url();
  let navigated = 0;
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) navigated += 1; });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1200);
  const afterEnter = await readHome(page).catch(() => null);
  r.enter = { urlBefore, urlAfter: page.url(), navigations: navigated, value: await page.inputValue("#home-search").catch(() => null), resultsAfter: afterEnter?.total };
  await page.screenshot({ path: path.join(ASSETS, `${label}-tras-enter.png`) });
  await page.close();
  return r;
}

async function visual(context, base, label) {
  const shots = {};
  for (const theme of ["light", "dark"]) {
    for (const width of [1280, 375]) {
      const page = await context.newPage();
      watch(page, label);
      await page.setViewportSize({ width, height: width === 375 ? 812 : 800 });
      await page.addInitScript((t) => localStorage.setItem("academia-theme", t), theme);
      await page.goto(`${base}index.html`, { waitUntil: "load" });
      await typeInto(page, "#home-search", "errores en produccion");
      const info = await page.evaluate(() => ({
        theme: document.documentElement.dataset.theme,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        markColor: (() => { const m = document.querySelector("#home-results mark"); if (!m) return null; const s = getComputedStyle(m); return [s.color, s.backgroundColor]; })(),
      }));
      await page.locator("#home-results").screenshot({ path: path.join(ASSETS, `${label}-inicio-${theme}-${width}.png`) }).catch(async () => page.screenshot({ path: path.join(ASSETS, `${label}-inicio-${theme}-${width}.png`) }));
      await page.goto(`${base}articulos.html`, { waitUntil: "load" });
      await typeInto(page, "#catalog-search", "api rest");
      const art = await page.evaluate(() => ({ overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, visible: document.querySelectorAll("[data-slug][data-search]:not(.is-hidden)").length }));
      await page.screenshot({ path: path.join(ASSETS, `${label}-articulos-${theme}-${width}.png`) });
      shots[`${theme}-${width}`] = { home: info, articulos: art };
      await page.close();
    }
  }
  return shots;
}

function contrast(rgbA, rgbB) {
  const parse = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const [l1, l2] = [lum(parse(rgbA)), lum(parse(rgbB))].sort((a, b) => b - a);
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
}

const summarizeTiming = (t) => ({
  keystrokes: t.inputMs.length,
  inputHandlerMaxMs: Math.round(Math.max(0, ...t.inputMs) * 10) / 10,
  inputHandlerP95Ms: Math.round([...t.inputMs].sort((a, b) => a - b)[Math.floor(t.inputMs.length * 0.95)] * 10) / 10 || 0,
  inputHandlerOver50: t.inputMs.filter((x) => x > 50).map((x) => Math.round(x)),
  eventTimingMaxDuration: Math.max(0, ...t.events.map((e) => e.duration)),
  eventTimingOver50: t.events.filter((e) => e.duration > 50).map((e) => `${e.name}:${Math.round(e.duration)}/${Math.round(e.processing)}`),
  longTasks: t.long,
});

(async () => {
  const servers = [await startServer("rama"), await startServer("main")];
  const base = path.join(os.homedir(), ".cache/mentorai-qa-tmp");
  fs.mkdirSync(base, { recursive: true });
  const profile = fs.mkdtempSync(path.join(base, "cdp-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, { headless: true, channel: "chrome", serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
    const only = (process.env.ONLY ?? "battery,letters,slow,features,articulos,visual,file").split(",");

    if (only.includes("battery")) {
      for (const t of ["rama", "main"]) {
        const b = await homeBattery(context, httpBase(t), `${t}-http`);
        out[`battery-${t}`] = { pass: b.rows.filter((x) => x.pass).length, failing: b.rows.filter((x) => !x.pass).map((x) => `${x.id}${x.todo ? "(todo)" : ""} «${x.q}»`), timing: summarizeTiming(b.timing) };
        save(`bateria-ui-${t}.json`, b.rows);
        if (t === "rama") out["battery-rama-vs-node"] = compareWithNode(b.cache);
      }
    }
    if (only.includes("file")) {
      const b = await homeBattery(context, fileBase("rama"), "rama-file");
      out["battery-rama-file"] = { pass: b.rows.filter((x) => x.pass).length, failing: b.rows.filter((x) => !x.pass).map((x) => `${x.id} «${x.q}»`) };
      save("bateria-ui-rama-file.json", b.rows);
      const f = await homeFeatures(context, fileBase("rama"), "rama-file");
      out["features-rama-file"] = { n: f.n_checks, csharp: f["C#"].ok, zx: f.zx, enter: f.enter, multi: f["errores en produccion"] };
    }
    if (only.includes("letters")) {
      for (const t of ["rama", "main"]) {
        out[`letras-${t}-caliente`] = await letterByLetter(context, httpBase(t), `${t}-letras`, ["servidor", "produccion", "memoria"]);
        out[`letras-${t}-frio`] = await letterByLetter(context, httpBase(t), `${t}-letras-frio`, ["servidor"], { warm: false });
      }
    }
    if (only.includes("slow")) {
      for (const t of ["rama", "main"]) out[`red-lenta-${t}`] = await slowIndex(context, httpBase(t), t);
    }
    if (only.includes("features")) {
      for (const t of ["rama", "main"]) {
        const f = await homeFeatures(context, httpBase(t), t);
        save(`casos-inicio-${t}.json`, f);
        out[`casos-${t}`] = {
          n: f.n_checks, counts: { año: f["año"].tutorials.length, diseño: f["diseño"].tutorials.length, diseno: f["diseno"].tutorials.length, español: f["español"].tutorials.length, espanol: f["espanol"].tutorials.length },
          csharp: f["C#"], go: f.go, ia: f.ia,
          multi: { "errores en produccion": f["errores en produccion"], "api rest": f["api rest"], "docker kubernetes": f["docker kubernetes"] },
          colecciones: { k8s: f.k8s, sobrevivir: f["sobrevivir al fallo"], composer: f.composer, outbox: f.outbox },
          docker: f["qué es docker"], zx: f.zx, empty: f.empty, enter: f.enter,
        };
      }
    }
    if (only.includes("articulos")) {
      const qs = ["docker kubernetes", "errores en produccion", "api rest", "php docker", "go", "C#", "diseno", "contenedores"];
      for (const t of ["rama", "main"]) {
        const a = await articulos(context, httpBase(t), `${t}-articulos`, qs);
        out[`articulos-${t}`] = { ...a.result, timing: summarizeTiming(a.timing) };
      }
    }
    if (only.includes("visual")) {
      const v = await visual(context, httpBase("rama"), "rama");
      for (const k of Object.keys(v)) if (v[k].home.markColor) v[k].home.markContrast = contrast(...v[k].home.markColor);
      out.visual = v;
    }
  } finally {
    if (context) await context.close().catch(() => {});
    fs.rmSync(profile, { recursive: true, force: true });
    for (const s of servers) s.kill();
    out.errors = errors;
    save(`resultado-${process.env.ONLY ?? "todo"}.json`, out);
    console.log(JSON.stringify(out, null, 1));
  }
})();
