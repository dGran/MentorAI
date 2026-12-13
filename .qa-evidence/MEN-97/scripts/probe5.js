const path = require("path");
const { withBrowser, openPage, assetsDir } = require("./lib");
const PAGES = ["tutorials/cr-http-cache.html", "tutorials/pm-attributes.html", "tutorials/rest-diseno-de-urls.html"];
withBrowser(async (browser) => {
  for (const target of ["main", "fix"]) for (const url of PAGES) for (const theme of ["light", "dark"]) {
    const page = await openPage(browser, { target, url, width: 320, theme });
    const info = await page.evaluate(() => [...document.querySelectorAll(".compare__col h4")].filter((h) => h.querySelector("code")).map((h, i) => {
      const col = h.closest(".compare__col"); col.setAttribute("data-qa" + i, "1");
      const card = col.getBoundingClientRect();
      const kids = [...h.childNodes].map((n) => { const r = document.createRange(); r.selectNode(n); const b = r.getBoundingClientRect(); return Math.round(b.right); });
      return { h4: h.textContent.trim().slice(0, 35), cardRight: Math.round(card.right), maxChildRight: Math.max(...kids), scroll: `${h.scrollWidth}/${h.clientWidth}`, docExcess: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    }));
    console.log(target, url, theme, JSON.stringify(info));
    for (let i = 0; i < info.length; i++) { const el = await page.$(`[data-qa${i}]`); await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: path.join(assetsDir(target, "codigo-en-linea"), `h4-${url.replace(/^tutorials\/|\.html$/g, "")}-320-${theme}-${i}.png`) }); }
    await page.close();
  }
});
