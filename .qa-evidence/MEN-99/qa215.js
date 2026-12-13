"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("playwright");

const SERVER = "/private/tmp/claude-501/s/486902593559/scratchpad/review209/server.py";
const AXE = "/private/tmp/claude-501/s/486902593559/scratchpad/men95/axe.min.js";
const ROOTS = { rama: "/Users/davidgran/projects/mentorai-wt-men99", main: "/Users/davidgran/projects/mentorai" };
const PORTS = { rama: 8155, main: 8150 };
const OUT = process.argv[2];
const ASSETS = path.join(OUT, "assets");
fs.mkdirSync(ASSETS, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const NOW = 1765600000000;
const START_SLUGS = ["el-grado-que-no-hiciste", "backend-cimientos"];
const STATES = {
  none: {},
  activity: {
    "academia-progress": ["cr-medir-primero"],
    "academia-reading": { "go-que-es": { percent: 40, updatedAt: NOW }, "linux-filesystem": { percent: 25, updatedAt: NOW - 1000 } },
  },
  oneCourse: { "academia-progress": ["cr-medir-primero"] },
  fourCourses: { "academia-progress": ["cr-medir-primero", "inf-servidor-por-dentro", "k8s-objetos", "pr-http1-a-http3"] },
  many: {
    "academia-progress": ["cr-medir-primero", "inf-servidor-por-dentro", "k8s-objetos", "pr-http1-a-http3", "sd-falacias", "linux-filesystem"],
    "academia-reading": { "go-que-es": { percent: 40, updatedAt: NOW } },
    "academia-quiz-supabase": { passed: false, bestScore: 1, attempts: 1 },
    "academia-quiz-cache-y-rendimiento": { passed: true, bestScore: 14, attempts: 1 },
  },
  failedOnly: { "academia-quiz-supabase": { passed: false, bestScore: 1, attempts: 1 } },
};
const RAW = {
  corruptJson: { "academia-progress": "{not json", "academia-reading": "[[[", "academia-quiz-go": "nope{" },
  wrongTypes: { "academia-progress": "{\"a\":1}", "academia-reading": "\"texto\"", "academia-quiz-go": "5", "academia-quiz-docker": "null" },
  readingArray: { "academia-progress": "[]", "academia-reading": "[1,2]" },
  readingNullEntry: { "academia-reading": "{\"go-que-es\":null}" },
};

const results = {};
const consoleErrors = [];
const record = (key, value) => { results[key] = value; console.log(key, JSON.stringify(value)); };
const url = (k, file = "index.html") => `http://localhost:${PORTS[k]}/${file}`;
const fileUrl = (k, file = "index.html") => `file://${ROOTS[k]}/${file}`;

function attach(page, label) {
  page.on("pageerror", (e) => consoleErrors.push({ label, kind: "pageerror", text: String(e), url: page.url() }));
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push({ label, kind: "console", text: m.text(), url: page.url() }); });
}

async function seed(page, target, { state = {}, raw = {}, theme = null } = {}) {
  await page.goto(target);
  await page.evaluate(({ state, raw, theme }) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(state)) localStorage.setItem(k, JSON.stringify(v));
    for (const [k, v] of Object.entries(raw)) localStorage.setItem(k, v);
    if (theme) localStorage.setItem("academia-theme", theme);
  }, { state, raw, theme });
  await page.reload();
  await page.waitForLoadState("load");
  await wait(350);
}

const homeSnapshot = (page) => page.evaluate((START_SLUGS) => {
  const vis = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0 : null; };
  const slugsIn = (id) => [...(document.getElementById(id)?.querySelectorAll('a[href*="#ruta-"]') ?? [])].map((a) => decodeURIComponent(a.getAttribute("href").split("#ruta-")[1]));
  const start = document.getElementById("home-start");
  const exams = document.getElementById("home-exams");
  const cont = document.getElementById("home-continue");
  const startSlugs = start && !start.hidden ? slugsIn("home-start") : [];
  const pathSlugs = slugsIn("home-paths");
  return {
    activityAttr: document.documentElement.hasAttribute("data-learner-activity"),
    theme: document.documentElement.getAttribute("data-theme"),
    lead: vis(".hero__lead"), stats: vis(".stats"), hint: vis(".hero-search__hint"), eyebrow: vis(".hero .eyebrow"),
    heroH: Math.round(document.querySelector(".hero").getBoundingClientRect().height),
    continueHidden: cont?.hidden, continueTop: cont && !cont.hidden ? Math.round(cont.getBoundingClientRect().top + scrollY) : null,
    continueTitleBottom: cont && !cont.hidden ? Math.round(cont.querySelector(".shelf__title").getBoundingClientRect().bottom + scrollY) : null,
    startHidden: start?.hidden, startSlugs, pathSlugs, totalPaths: (window.MENTORAI_PATHS ?? []).length,
    repeated: startSlugs.filter((s) => pathSlugs.includes(s)),
    examsHidden: exams?.hidden,
    examRows: [...(exams?.querySelectorAll(".exam-list li") ?? [])].map((li) => ({ text: li.textContent.replace(/\s+/g, " ").trim().slice(0, 90), href: li.querySelector("a")?.getAttribute("href") })),
    examHint: exams?.querySelector(".shelf__hint")?.textContent ?? null,
    seeAll: exams?.querySelector(".shelf__more a") ? { text: exams.querySelector(".shelf__more a").textContent, href: exams.querySelector(".shelf__more a").getAttribute("href") } : null,
    homeNewCards: document.querySelectorAll("#home-new a").length,
    homeResults: Boolean(document.getElementById("home-results")),
    searchTag: document.getElementById("home-search")?.tagName,
  };
}, START_SLUGS);

const paletteState = (page) => page.evaluate(() => ({
  open: document.getElementById("search-palette")?.open ?? null,
  focus: document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName,
}));

async function runAxe(page) {
  await page.addScriptTag({ path: AXE });
  return page.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ["violations"] });
    return r.violations.filter((v) => ["critical", "serious"].includes(v.impact)).map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
  });
}

const FRAME_PROBE = () => {
  window.__probe = { frames: 0, fullFrames: 0, leadInsertedWithAttr: null };
  const isFull = () => {
    const lead = document.querySelector(".hero__lead");
    const stats = document.querySelector(".hero .stats");
    const shown = (e) => e && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0;
    return Boolean(shown(lead) || shown(stats));
  };
  const started = performance.now();
  const tick = () => {
    window.__probe.frames += 1;
    if (isFull()) window.__probe.fullFrames += 1;
    if (performance.now() - started < 4000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const observer = new MutationObserver(() => {
    if (window.__probe.leadInsertedWithAttr !== null) return;
    if (!document.querySelector(".hero__lead")) return;
    window.__probe.leadInsertedWithAttr = document.documentElement.hasAttribute("data-learner-activity");
    observer.disconnect();
  });
  observer.observe(document, { childList: true, subtree: true });
};

(async () => {
  const servers = Object.keys(ROOTS).map((k) => spawn("python3", [SERVER, ROOTS[k], String(PORTS[k])], { stdio: "ignore" }));
  const base = path.join(os.homedir(), ".cache/mentorai-qa-tmp");
  fs.mkdirSync(base, { recursive: true });
  const profile = fs.mkdtempSync(path.join(base, "cdp-"));
  let context = null;
  try {
    await wait(1000);
    context = await chromium.launchPersistentContext(profile, { headless: true, channel: "chrome", serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    attach(page, "main-page");

    // A. Texto del botón a 4 anchos
    for (const platform of ["MacIntel", "Win32"]) {
      const p2 = await context.newPage();
      attach(p2, `A-${platform}`);
      await p2.addInitScript((pl) => {
        Object.defineProperty(Navigator.prototype, "platform", { get: () => pl });
        Object.defineProperty(Navigator.prototype, "userAgentData", { get: () => undefined });
      }, platform);
      for (const [w, h] of [[320, 640], [375, 812], [768, 1024], [1280, 800]]) {
        for (const st of ["none", "activity"]) {
          await p2.setViewportSize({ width: w, height: h });
          await seed(p2, url("rama"), { state: STATES[st] });
          const m = await p2.evaluate(() => {
            const b = document.getElementById("home-search");
            const l = b.querySelector(".hero-search__label");
            const k = b.querySelector(".hero-search__keys");
            const br = b.getBoundingClientRect(), lr = l.getBoundingClientRect(), kr = k.getBoundingClientRect();
            const range = document.createRange(); range.selectNodeContents(l);
            const tr = range.getBoundingClientRect();
            return {
              tag: b.tagName, type: b.type, label: l.textContent, keys: k.textContent, ariaKeys: b.getAttribute("aria-keyshortcuts"),
              accName: b.getAttribute("aria-label"),
              clipped: l.scrollWidth > l.clientWidth + 1 || tr.right > br.right + 0.5 || tr.left < br.left - 0.5,
              textInsideButton: tr.left >= br.left && tr.right <= br.right + 0.5 && tr.bottom <= br.bottom + 0.5,
              keysInsideButton: kr.left >= br.left && kr.right <= br.right + 0.5 && kr.bottom <= br.bottom + 0.5,
              keysVisible: getComputedStyle(k).display !== "none" && kr.width > 0,
              buttonInViewport: br.left >= 0 && br.right <= innerWidth,
              docOverflowX: document.documentElement.scrollWidth > innerWidth,
              textOverflow: getComputedStyle(l).textOverflow, whiteSpace: getComputedStyle(l).whiteSpace,
            };
          });
          record(`A.boton.${platform}.${w}x${h}.${st}`, m);
          if (platform === "Win32" && st === "none") await p2.locator(".hero").screenshot({ path: path.join(ASSETS, `A-boton-${w}.png`) });
        }
      }
      await p2.close();
    }
    await page.setViewportSize({ width: 375, height: 812 });
    await seed(page, url("main"), {});
    await page.locator(".hero").screenshot({ path: path.join(ASSETS, "A-main-buscador-375.png") });
    await page.setViewportSize({ width: 1280, height: 800 });

    // B. Apertura de la paleta desde el botón
    for (const how of ["click", "Enter", "Space", "/", "Control+k"]) {
      await seed(page, url("rama"), {});
      if (how === "click") await page.click("#home-search");
      else {
        let found = false;
        for (let i = 0; i < 40 && !found; i += 1) {
          await page.keyboard.press("Tab");
          found = await page.evaluate(() => document.activeElement?.id === "home-search");
        }
        if (!found) { record(`B.${how}.tab`, "no llega por Tab"); continue; }
        await page.keyboard.press(how);
      }
      await wait(200);
      const opened = await paletteState(page);
      if (how === "Enter") await page.screenshot({ path: path.join(ASSETS, "B-paleta-abierta-enter.png") });
      await page.keyboard.press("Escape");
      await wait(200);
      const closed = await paletteState(page);
      record(`B.abrir.${how}`, { opened, closedFocus: closed.focus, closedOpen: closed.open });
    }
    await seed(page, url("rama"), {});
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("/");
    await wait(200);
    const slashBody = await paletteState(page);
    await page.keyboard.press("Escape");
    await wait(150);
    record("B.abrir./desde-body", { opened: slashBody, closedFocus: (await paletteState(page)).focus });

    // C. Escribir + Enter no recarga
    for (const k of ["main", "rama"]) {
      await seed(page, url(k), {});
      await page.evaluate(() => { window.__marker = "sin-recarga"; });
      if (k === "main") {
        await page.click("#home-search");
        await page.keyboard.type("docker");
        await wait(300);
        const before = await page.evaluate(() => ({ value: document.getElementById("home-search").value, results: !document.getElementById("home-results")?.hidden }));
        await page.keyboard.press("Enter");
        await wait(1200);
        const after = await page.evaluate(() => ({ marker: window.__marker ?? null, value: document.getElementById("home-search")?.value, url: location.href }));
        record("C.main.teclear-enter", { before, after });
        continue;
      }
      await page.focus("#home-search");
      await page.keyboard.type("docker");
      await wait(300);
      const typedOnButton = await page.evaluate(() => ({ marker: window.__marker ?? null, url: location.href, paletteOpen: document.getElementById("search-palette")?.open }));
      await page.keyboard.press("Enter");
      await wait(200);
      await page.keyboard.type("docker");
      await wait(1200);
      const inPalette = await page.evaluate(() => ({ marker: window.__marker ?? null, value: document.getElementById("search-palette-input").value, options: document.querySelectorAll('#search-palette [role="option"]').length, url: location.href }));
      await page.screenshot({ path: path.join(ASSETS, "C-paleta-docker.png") });
      const nav = page.waitForNavigation({ timeout: 4000 }).catch(() => null);
      await page.keyboard.press("Enter");
      await nav;
      await wait(300);
      const afterEnter = await page.evaluate(() => ({ marker: window.__marker ?? null, url: location.href }));
      record("C.rama.teclear-enter", { typedOnButton, inPalette, afterEnter });
    }

    // D/E. Hero sin y con actividad, rama vs main
    for (const [w, h] of [[1280, 800], [320, 640]]) {
      await page.setViewportSize({ width: w, height: h });
      for (const st of ["none", "activity"]) {
        for (const k of ["main", "rama"]) {
          await seed(page, url(k), { state: STATES[st] });
          const snap = await homeSnapshot(page);
          const heroBox = await page.evaluate(() => [...document.querySelectorAll(".hero > .container > *, .hero > *")].map((e) => ({ cls: e.className, h: Math.round(e.getBoundingClientRect().height), top: Math.round(e.getBoundingClientRect().top) })));
          record(`DE.${w}x${h}.${st}.${k}`, { ...snap, examRows: snap.examRows.length, firstScreen: snap.continueTitleBottom !== null ? snap.continueTitleBottom <= h : null, heroBox });
          await page.screenshot({ path: path.join(ASSETS, `DE-${st}-${w}-${k}.png`) });
        }
      }
    }
    await page.setViewportSize({ width: 1280, height: 800 });

    // F. Destello: frames con el hero entero, CPU x4
    for (const vehicle of ["http", "file"]) {
      for (const [k, st] of [["rama", "activity"], ["rama", "none"], ["main", "activity"]]) {
        const p3 = await context.newPage();
        attach(p3, `F-${vehicle}`);
        const target = vehicle === "http" ? url(k) : fileUrl(k);
        await p3.goto(target);
        await p3.evaluate((state) => { localStorage.clear(); for (const [kk, v] of Object.entries(state)) localStorage.setItem(kk, JSON.stringify(v)); }, STATES[st]);
        await p3.addInitScript(FRAME_PROBE);
        const cdp = await context.newCDPSession(p3);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        const runs = [];
        for (let i = 0; i < 5; i += 1) {
          await p3.reload();
          await wait(4300);
          runs.push(await p3.evaluate(() => window.__probe));
        }
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
        record(`F.${vehicle}.${k}.${st}`, runs);
        await p3.close();
      }
    }

    // G. Exámenes
    for (const st of ["none", "oneCourse", "fourCourses", "many", "failedOnly"]) {
      for (const k of ["main", "rama"]) {
        await seed(page, url(k), { state: STATES[st] });
        const snap = await homeSnapshot(page);
        record(`G.${st}.${k}`, { hidden: snap.examsHidden, count: snap.examRows.length, rows: k === "rama" ? snap.examRows : snap.examRows.slice(0, 2), hint: snap.examHint, seeAll: snap.seeAll, activityAttr: snap.activityAttr, startHidden: snap.startHidden });
        if (k === "rama" && ["many", "oneCourse"].includes(st) && !snap.examsHidden) await page.locator("#home-exams").screenshot({ path: path.join(ASSETS, `G-examenes-${st}.png`) });
      }
    }
    await page.setViewportSize({ width: 320, height: 640 });
    await seed(page, url("rama"), { state: STATES.many });
    await page.locator("#home-exams").screenshot({ path: path.join(ASSETS, "G-examenes-many-320.png") });
    await page.setViewportSize({ width: 1280, height: 800 });

    // H. localStorage corrupto
    for (const [name, raw] of Object.entries(RAW)) {
      const before = consoleErrors.length;
      await seed(page, url("rama"), { raw });
      const snap = await homeSnapshot(page);
      const inlineVsModule = await page.evaluate(() => ({ attr: document.documentElement.hasAttribute("data-learner-activity"), module: MentorAI.Progress.count() > 0 || MentorAI.Reading.list().length > 0 }));
      await page.click("#home-search"); await wait(150);
      const pal = await paletteState(page);
      await page.keyboard.press("Escape");
      record(`H.${name}`, { newErrors: consoleErrors.slice(before), homeNewCards: snap.homeNewCards, examsHidden: snap.examsHidden, examRows: snap.examRows, inlineVsModule, paletteOpens: pal.open });
    }

    // I. Rutas sin repetir + sincronización simulada
    for (const st of ["none", "activity"]) {
      for (const k of ["main", "rama"]) {
        await seed(page, url(k), { state: STATES[st] });
        const s = await homeSnapshot(page);
        record(`I.${st}.${k}`, { startSlugs: s.startSlugs, pathCount: s.pathSlugs.length, totalPaths: s.totalPaths, repeated: s.repeated, missing: (await page.evaluate(() => (window.MENTORAI_PATHS ?? []).map((p) => p.slug))).filter((x) => !s.pathSlugs.includes(x) && !s.startSlugs.includes(x)) });
      }
    }
    const remote = (datos) => JSON.stringify({ version: 2, exportadoEn: new Date(NOW).toISOString(), datos });
    for (const [scenario, datos] of [["marcadores", { "academia-bookmarks": ["docker-imagenes"] }], ["progreso", { "academia-progress": ["sd-falacias"] }]]) {
      for (const k of ["main", "rama"]) {
        const p4 = await context.newPage();
        attach(p4, `I-sync-${scenario}`);
        let gets = 0, patches = 0;
        await p4.route("https://api.github.com/**", async (route) => {
          const req = route.request();
          if (req.method() === "GET") { gets += 1; return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "qa-gist", files: { "mentorai-progreso.json": { content: remote(datos), truncated: false } } }) }); }
          patches += 1;
          return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
        });
        await p4.goto(url(k));
        await p4.evaluate(() => { localStorage.clear(); });
        await p4.reload();
        await wait(400);
        const before = await homeSnapshot(p4);
        await p4.evaluate(() => { document.getElementById("home-paths").firstElementChild.dataset.qaMarker = "1"; localStorage.setItem("academia-sync", JSON.stringify({ token: "qa-fake-token", gistId: "qa-gist" })); });
        await p4.evaluate(() => MentorAI.Sync.sincronizar({ forzar: true }));
        await wait(800);
        const after = await homeSnapshot(p4);
        const repainted = await p4.evaluate(() => !document.querySelector("#home-paths [data-qa-marker]"));
        record(`I.sync.${scenario}.${k}`, { gets, patches, repainted, before: { start: before.startSlugs, paths: before.pathSlugs.length, repeated: before.repeated, attr: before.activityAttr }, after: { start: after.startSlugs, startHidden: after.startHidden, paths: after.pathSlugs.length, repeated: after.repeated, attr: after.activityAttr, lead: after.lead } });
        await p4.close();
      }
    }

    // J. file:// y sin conexión, dos temas
    for (const theme of ["light", "dark"]) {
      for (const st of ["none", "activity"]) {
        const before = consoleErrors.length;
        await seed(page, fileUrl("rama"), { state: STATES[st], theme });
        await context.setOffline(true);
        await page.reload();
        await wait(500);
        const snap = await homeSnapshot(page);
        await page.click("#home-search");
        await wait(150);
        const pal = await paletteState(page);
        await page.keyboard.type("opcache");
        await wait(2500);
        const found = await page.evaluate(() => ({ options: document.querySelectorAll('#search-palette [role="option"]').length, status: document.querySelector(".search-palette__status:not([hidden])")?.textContent ?? null }));
        await page.screenshot({ path: path.join(ASSETS, `J-file-offline-${theme}-${st}-paleta.png`) });
        await page.keyboard.press("Escape");
        await wait(150);
        const focusBack = (await paletteState(page)).focus;
        await page.screenshot({ path: path.join(ASSETS, `J-file-offline-${theme}-${st}.png`) });
        await context.setOffline(false);
        record(`J.file-offline.${theme}.${st}`, { theme: snap.theme, attr: snap.activityAttr, lead: snap.lead, stats: snap.stats, startHidden: snap.startHidden, repeated: snap.repeated, examsHidden: snap.examsHidden, examRows: snap.examRows.length, homeNew: snap.homeNewCards, paletteOpen: pal.open, paletteFocus: pal.focus, found, focusBack, errors: consoleErrors.slice(before).map((e) => e.text.slice(0, 160)) });
      }
    }

    // K. axe
    for (const theme of ["light", "dark"]) {
      for (const st of ["none", "activity"]) {
        for (const [w, h] of [[1280, 800], [320, 640]]) {
          const row = {};
          for (const k of ["main", "rama"]) {
            await page.setViewportSize({ width: w, height: h });
            await seed(page, url(k), { state: STATES[st], theme });
            row[k] = await runAxe(page);
          }
          record(`K.axe.${theme}.${st}.${w}`, row);
        }
      }
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const k of ["main", "rama"]) {
      await seed(page, url(k), { state: STATES.activity });
      await page.click("#home-search"); await wait(300);
      record(`K.axe.paleta-abierta.${k}`, await runAxe(page));
      await page.keyboard.press("Escape");
    }

    // M. Regresión: paleta del header y estanterías
    for (const k of ["main", "rama"]) {
      const out = {};
      await seed(page, url(k), {});
      await page.click(".search-trigger"); await wait(200);
      out.click = await paletteState(page);
      await page.keyboard.type("docker"); await wait(1200);
      out.options = await page.evaluate(() => document.querySelectorAll('#search-palette [role="option"]').length);
      await page.keyboard.press("Escape"); await wait(150);
      out.escFocus = (await paletteState(page)).focus;
      await page.keyboard.press("Control+k"); await wait(200);
      out.ctrlK = await paletteState(page);
      await page.keyboard.press("Escape");
      record(`M.header.${k}`, out);
    }
    for (const st of ["none", "activity", "many"]) {
      const html = {};
      for (const k of ["main", "rama"]) {
        await seed(page, url(k), { state: STATES[st] });
        html[k] = await page.evaluate(() => Object.fromEntries(["home-continue", "home-new", "home-popular", "home-route", "home-repaso"].map((id) => { const e = document.getElementById(id); return [id, e ? `${e.hidden}|${e.innerHTML.replace(/\s+/g, " ").trim()}` : null]; })));
      }
      record(`M.estanterias.${st}`, Object.fromEntries(Object.keys(html.main).map((id) => [id, { equal: html.main[id] === html.rama[id], hidden: html.rama[id]?.split("|")[0], len: html.rama[id]?.length }])));
    }

    record("L.consola", consoleErrors.filter((e) => !/manifest\.webmanifest/.test(e.text)));
    record("L.consola.manifest", consoleErrors.filter((e) => /manifest\.webmanifest/.test(e.text)).length);
  } finally {
    if (context) await context.close().catch(() => {});
    for (const s of servers) s.kill();
    fs.rmSync(profile, { recursive: true, force: true });
    fs.writeFileSync(path.join(ASSETS, "resultados.json"), JSON.stringify(results, null, 2));
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
