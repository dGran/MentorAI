const path = require("path");
const { withBrowser, openPage, assetsDir } = require("./lib");
const CASES = [["tutorials/cr-http-cache.html", 320, ["private", "no-store"]], ["tutorials/pm-attributes.html", 320, ["@Route"]], ["tutorials/rust-pattern-matching.html", 320, ["match"]], ["tutorials/rest-diseno-de-urls.html", 1280, ["?cursor=eyJpZCI6MTI4fQ", "?pagina=2&por_pagina=20"]], ["tutorials/sec-logging-seguro.html", 600, ["x@x.es"]]];
withBrowser(async (browser) => {
  for (const target of ["branch", "main"]) for (const [url, width, texts] of CASES) {
    const page = await openPage(browser, { target, url, width });
    const info = await page.evaluate((texts) => {
      const res = [];
      for (const code of document.querySelectorAll(".prose :not(pre) > code")) {
        if (!texts.some((t) => code.textContent.startsWith(t))) continue;
        const range = document.createRange(); range.selectNodeContents(code);
        const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
        if (tops < 2) continue;
        const chain = []; let p = code.parentElement; for (let i = 0; i < 4 && p; i++, p = p.parentElement) chain.push(p.tagName.toLowerCase() + (p.className ? "." + String(p.className).split(" ")[0] : "") + `(${Math.round(p.getBoundingClientRect().width)}px,${getComputedStyle(p).display})`);
        const r = code.getBoundingClientRect();
        code.scrollIntoView({ block: "center" });
        code.setAttribute("data-qa", "1");
        res.push({ text: code.textContent, lines: tops, width: Math.round(r.width), cs: getComputedStyle(code).display + " ws=" + getComputedStyle(code).whiteSpace, chain: chain.join(" < ") });
      }
      return res;
    }, texts);
    console.log(target, url, width, JSON.stringify(info));
    const el = await page.$("[data-qa]");
    if (el) { const parent = await el.evaluateHandle((e) => e.closest("p, li, td, .callout, div")); await parent.asElement().screenshot({ path: path.join(assetsDir(target, "codigo-en-linea"), `partido-${url.replace(/^tutorials\/|\.html$/g, "")}-${width}.png`) }).catch((e) => console.log("shot", e.message)); }
    await page.close();
  }
});
