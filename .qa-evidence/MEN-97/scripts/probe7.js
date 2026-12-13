const fs = require("fs");
const path = require("path");
const { withBrowser, openPage, assetsDir } = require("./lib");
const LESSONS = ["cr-http-cache", "cr-paginacion", "extensiones-php", "pm-attributes", "rest-diseno-de-urls", "rust-pattern-matching"];
const WIDTHS = [320, 375, 561, 600, 768, 900, 1024, 1280, 1440, 1920];
const SHOTS = ["cr-http-cache", "rest-diseno-de-urls", "pm-attributes"];
const TARGETS = (process.env.TARGETS || "main,fix05").split(",");
withBrowser(async (browser) => {
  const rows = [];
  for (const target of TARGETS) for (const lesson of LESSONS) for (const width of WIDTHS) {
    const page = await openPage(browser, { target, url: `tutorials/${lesson}.html`, width });
    const heads = await page.evaluate(() => [...document.querySelectorAll(".compare__col h4")].filter((h) => h.querySelector("code")).map((h, index) => {
      const col = h.closest(".compare__col");
      col.setAttribute("data-qa-col", String(index));
      const s = getComputedStyle(col);
      const card = col.getBoundingClientRect();
      const contentRight = card.right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth);
      const lines = (node) => { const r = document.createRange(); r.selectNodeContents(node); return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size; };
      const rightOf = (node) => { const r = document.createRange(); r.selectNode(node); return r.getBoundingClientRect().right; };
      const maxRight = Math.max(...[...h.childNodes].filter((n) => n.nodeType === 1 || n.textContent.trim()).map(rightOf));
      const codes = [...h.querySelectorAll("code")].map((c) => `${c.textContent.slice(0, 12)}:${lines(c)}`);
      const textRows = new Set([...h.childNodes].filter((n) => n.nodeType === 1 || n.textContent.trim()).flatMap((n) => { const r = document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top)); })).size;
      return { h4: h.textContent.trim().replace(/\s+/g, " ").slice(0, 40), codes, overCard: Math.round(maxRight - card.right), overContent: Math.round(maxRight - contentRight), h4Scroll: h.scrollWidth - h.clientWidth, rows: textRows, docExcess: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    }));
    for (const h of heads) rows.push({ target, lesson, width, ...h });
    if (width === 320 && SHOTS.includes(lesson)) for (let i = 0; i < heads.length; i++) {
      const el = await page.$(`[data-qa-col="${i}"]`);
      await el.scrollIntoViewIfNeeded();
      await el.screenshot({ path: path.join(assetsDir(target, "codigo-en-linea"), `titulo-${lesson}-320-${i}.png`) });
    }
    await page.close();
  }
  for (const target of TARGETS) fs.writeFileSync(path.join(assetsDir(target, "codigo-en-linea"), "titulos-compare.json"), JSON.stringify(rows.filter((r) => r.target === target), null, 1));
  for (const r of rows) console.log(`${r.target} ${r.width} ${r.lesson} «${r.h4}» code=[${r.codes}] filas=${r.rows} sobreTarjeta=${r.overCard} sobreContenido=${r.overContent} h4scroll=${r.h4Scroll} doc=${r.docExcess}`);
});
