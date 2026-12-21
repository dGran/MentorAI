const fs = require("fs"), os = require("os"), path = require("path");
const { loadPlaywright } = require(path.join(process.argv[2], "scripts/voz-local.js"));
const [repo, out, base] = process.argv.slice(2);
const LESSON = "gk-behat-primeros-pasos";
const WITHOUT = "gk-que-es-bdd";
const results = [];
const record = (id, ok, detail) => { results.push({ id, ok, detail }); console.log(ok ? "OK " : "FALLO", id, JSON.stringify(detail)); };

function contrastScript() {
  const channel = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
  const root = document.querySelector("dialog.slides-viewer");
  const items = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent.trim() || seen.has(el)) continue;
    seen.add(el);
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || style.visibility === "hidden" || el.closest(".visually-hidden,[class*='sr-only']")) continue;
    const fg = parse(style.color), bg = bgOf(el);
    const l1 = lum(fg), l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const size = parseFloat(style.fontSize), bold = Number(style.fontWeight) >= 700;
    const large = size >= 24 || (bold && size >= 18.66);
    const needed = el.closest("button:disabled") ? 0 : large ? 3 : 4.5;
    items.push({ text: n.textContent.trim().slice(0, 40), ratio: Number(ratio.toFixed(2)), needed });
  }
  return items;
}

(async () => {
  const { chromium } = loadPlaywright();
  const profileRoot = path.join(os.homedir(), ".cache/mentorai-qa-tmp");
  fs.mkdirSync(profileRoot, { recursive: true });
  const profile = fs.mkdtempSync(path.join(profileRoot, "cdp-"));
  const context = await chromium.launchPersistentContext(profile, { channel: "chrome", headless: true, viewport: { width: 1280, height: 800 } });
  const errors = [];
  try {
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const shot = (name) => page.screenshot({ path: path.join(out, name) });

    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${base}/tutorials/${LESSON}.html`);
      const open = page.getByRole("button", { name: "Ver presentación" });
      await open.waitFor();
      const download = page.getByRole("link", { name: /Descargar \.pptx/ });
      if (scheme === "light") record("C2-botones", true, { descarga: await download.textContent(), href: await download.getAttribute("href") });
      await open.click();
      const dialog = page.locator("dialog.slides-viewer");
      await dialog.waitFor();
      const name = await page.evaluate(() => document.getElementById(document.querySelector("dialog.slides-viewer").getAttribute("aria-labelledby")).textContent);
      const stage = dialog.locator("[aria-roledescription='diapositiva']");
      const status = dialog.locator("[role=status]");
      const lows = [];
      const measured = [];
      const checkContrast = async (label) => { for (const i of await page.evaluate(contrastScript)) { if (i.needed > 0) measured.push({ label, ...i }); if (i.ratio < i.needed) lows.push({ label, ...i }); } };
      await checkContrast("1");
      await shot(`${scheme}-01-portada.png`);
      await page.keyboard.press("ArrowRight");
      const second = { posicion: await stage.getAttribute("aria-label"), anuncio: (await status.textContent()).trim() };
      await checkContrast("2");
      await shot(`${scheme}-02-puntos.png`);
      const visit = { 5: "codigo", 13: "tabla", 56: "comparativa", 57: "resumen" };
      for (const [n, label] of Object.entries(visit)) {
        while (Number((await stage.getAttribute("aria-label")).split(" ")[0]) < Number(n)) await page.keyboard.press("ArrowRight");
        await checkContrast(n);
        await shot(`${scheme}-${n}-${label}.png`);
      }
      await page.keyboard.press("End");
      const atEnd = { posicion: await stage.getAttribute("aria-label"), siguienteDesactivado: await dialog.getByRole("button", { name: /siguiente/i }).isDisabled(), foco: await page.evaluate(() => document.activeElement.textContent.trim() || document.activeElement.getAttribute("aria-label")) };
      await page.keyboard.press("Home");
      const atStart = await stage.getAttribute("aria-label");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      const closed = { dialogoFuera: (await dialog.count()) === 0, focoEnBoton: await page.evaluate(() => document.activeElement.textContent.includes("Ver presentación")) };
      const ok = name.startsWith("Presentación:") && second.posicion === "2 de 57" && second.anuncio.startsWith("Diapositiva 2 de 57") && atEnd.posicion === "57 de 57" && atEnd.siguienteDesactivado && atStart === "1 de 57" && closed.dialogoFuera && closed.focoEnBoton;
      record(`C2-visor-${scheme}`, ok, { nombre: name, second, atEnd, atStart, closed });
      const lowest = measured.reduce((min, item) => (item.ratio < min.ratio ? item : min), measured[0]);
      record(`C2-contraste-${scheme}`, lows.length === 0 && measured.length > 0, { medidos: measured.length, minimo: lowest, porDebajo: lows });
    }

    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(`${base}/tutorials/${WITHOUT}.html`);
    await page.locator(".tutorial-actions").waitFor();
    await page.waitForTimeout(800);
    const actions = await page.locator(".tutorial-actions").innerText();
    record("C2-sin-presentacion", !/presentación|pptx/i.test(actions), { acciones: actions.replace(/\s+/g, " ") });
    await shot("sin-presentacion.png");

    const filePage = await context.newPage();
    filePage.on("pageerror", (e) => errors.push(`file: ${e.message}`));
    await filePage.goto(`file://${repo}/tutorials/${LESSON}.html`);
    await filePage.getByRole("button", { name: "Ver presentación" }).click();
    await filePage.locator("dialog.slides-viewer").waitFor();
    await filePage.keyboard.press("ArrowRight");
    const filePos = await filePage.locator("dialog.slides-viewer [aria-roledescription='diapositiva']").getAttribute("aria-label");
    await filePage.screenshot({ path: path.join(out, "file-02.png") });
    record("C2-file", filePos === "2 de 57", { posicion: filePos });
    await filePage.close();

    await page.goto(`${base}/cursos.html`);
    await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 20000 }).catch(() => page.reload());
    await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 20000 });
    const save = page.locator('.offline-btn[data-slug="gherkin-bdd"]');
    await save.waitFor();
    if ((await save.getAttribute("data-state")) !== "saved") await save.click();
    await page.waitForFunction(() => document.querySelector('.offline-btn[data-slug="gherkin-bdd"]').dataset.state === "saved", null, { timeout: 120000 });
    const cached = await page.evaluate(async (lesson) => { const keys = []; for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) keys.push(r.url); return keys.filter((u) => u.includes("presentaciones")); }, LESSON);
    await context.setOffline(true);
    await page.goto(`${base}/tutorials/${LESSON}.html`);
    await page.getByRole("button", { name: "Ver presentación" }).click();
    await page.locator("dialog.slides-viewer").waitFor();
    await page.keyboard.press("ArrowRight");
    const offPos = await page.locator("dialog.slides-viewer [aria-roledescription='diapositiva']").getAttribute("aria-label");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    const link = page.locator("a.tutorial-action[download]");
    const offline = { posicion: offPos, descarga: (await link.textContent()).trim(), href: await link.getAttribute("href"), ariaDisabled: await link.getAttribute("aria-disabled"), enCache: cached };
    await shot("sin-red-acciones.png");
    record("C2-C3-sin-red", offPos === "2 de 57" && offline.href === null && offline.ariaDisabled === "true" && /sin conexión/.test(offline.descarga), offline);
    await context.setOffline(false);
    record("sin-errores", errors.length === 0, { errores: errors });
  } finally {
    await context.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
  fs.writeFileSync(path.join(out, "resultados.json"), JSON.stringify(results, null, 2));
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})();
