const fs = require("fs");
const path = require("path");
const { withBrowser, pool, assetsDir, TARGETS } = require("./lib");
const TARGET = process.argv[2] || "branch";
const WIDTHS = (process.argv[3] || "320,600,1280").split(",").map(Number);
const BASE = TARGETS[TARGET].http;

const measure = () => {
  const lines = (el) => { const range = document.createRange(); range.selectNodeContents(el); return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size; };
  const naturalWidth = (code) => { const clone = code.cloneNode(true); clone.style.cssText = "display:inline-block;white-space:nowrap;max-width:none;position:absolute;visibility:hidden"; code.parentElement.appendChild(clone); const w = clone.getBoundingClientRect().width; clone.remove(); return w; };
  const contentBox = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return { left: r.left + parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth), right: r.right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth) }; };
  const blockOf = (el) => { let p = el.parentElement; while (p && getComputedStyle(p).display.startsWith("inline")) p = p.parentElement; return p; };
  const codes = [...document.querySelectorAll(".prose :not(pre) > code")].filter((c) => c.getClientRects().length > 0);
  const out = { total: codes.length, inTable: 0, tableWrapped: [], shortSplit: [], longWrapped: 0, overflow: [], excess: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  for (const code of codes) {
    const text = code.textContent.slice(0, 50);
    const isTable = Boolean(code.closest("table"));
    const n = lines(code);
    if (isTable) { out.inTable++; if (n > 1) out.tableWrapped.push(text); continue; }
    const block = blockOf(code);
    const box = contentBox(block);
    const r = code.getBoundingClientRect();
    const available = box.right - box.left;
    const fits = naturalWidth(code) <= available + 0.5;
    if (n > 1 && fits) out.shortSplit.push(text);
    if (n > 1 && !fits) out.longWrapped++;
    if (r.right > box.right + 1 || r.left < box.left - 1) out.overflow.push(`${text} (+${Math.round(r.right - box.right)}px)`);
  }
  out.compareH4 = 0;
  out.compareH4Overflow = [];
  for (const h4 of document.querySelectorAll(".compare__col h4")) {
    if (!h4.querySelector("code")) continue;
    out.compareH4++;
    const col = contentBox(h4.closest(".compare__col"));
    const h = h4.getBoundingClientRect();
    const worst = Math.max(h.right, ...[...h4.querySelectorAll("code")].map((c) => c.getBoundingClientRect().right));
    const card = h4.closest(".compare__col").getBoundingClientRect();
    if (h4.scrollWidth > h4.clientWidth + 1 || worst > col.right + 1) out.compareH4Overflow.push(`${h4.textContent.trim().slice(0, 40)} (+${Math.round(worst - col.right)}px sobre el contenido, +${Math.round(worst - card.right)}px sobre el borde, scroll ${h4.scrollWidth}/${h4.clientWidth})`);
  }
  return out;
};

withBrowser(async (browser) => {
  const probe = await browser.newPage();
  await probe.goto(BASE + "/index.html");
  const views = await probe.evaluate(() => (window.ACADEMIA_TUTORIALS || []).filter((t) => t.status !== "soon").map((t) => t.href));
  await probe.close();
  const summary = {};
  for (const width of WIDTHS) {
    const rows = [];
    const ctxs = await Promise.all(Array.from({ length: 6 }, () => browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block" })));
    let i = 0;
    await pool(views, 6, async (view) => {
      const ctx = ctxs[i++ % 6];
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      try { await page.goto(BASE + "/" + view, { waitUntil: "load", timeout: 20000 }); await page.waitForTimeout(150); rows.push({ view, ...(await page.evaluate(measure)), errors }); }
      catch (e) { rows.push({ view, fatal: String(e).split("\n")[0] }); }
      finally { await page.close(); }
    });
    await Promise.all(ctxs.map((c) => c.close()));
    rows.sort((a, b) => a.view.localeCompare(b.view));
    fs.writeFileSync(path.join(assetsDir(TARGET, "codigo-en-linea"), `inline-${width}.json`), JSON.stringify(rows, null, 1));
    const sum = (k) => rows.reduce((s, r) => s + (Array.isArray(r[k]) ? r[k].length : r[k] || 0), 0);
    summary[width] = { lecciones: rows.length, fatal: rows.filter((r) => r.fatal).length, code: sum("total"), enTabla: sum("inTable"), tablaPartido: sum("tableWrapped"), cortoPartido: sum("shortSplit"), largoPartido: sum("longWrapped"), codeDesborda: sum("overflow"), h4ConCode: sum("compareH4"), h4Desborda: sum("compareH4Overflow"), leccionesConDesborde: rows.filter((r) => r.excess > 0).map((r) => `${r.view} +${r.excess}`), conErrores: rows.filter((r) => r.errors && r.errors.length).length };
    console.log(TARGET, width, JSON.stringify({ ...summary[width], leccionesConDesborde: summary[width].leccionesConDesborde.length }));
  }
  fs.writeFileSync(path.join(assetsDir(TARGET, "codigo-en-linea"), `resumen-${WIDTHS.join("_")}.json`), JSON.stringify(summary, null, 1));
});
