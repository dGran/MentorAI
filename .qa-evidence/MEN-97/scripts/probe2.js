const path = require("path");
const { withBrowser, openPage, assetsDir } = require("./lib");
const CASES = [["tutorials/rest-diseno-de-urls.html", 1024, "?cursor="], ["tutorials/rest-diseno-de-urls.html", 1280, "?cursor="], ["tutorials/rest-diseno-de-urls.html", 1920, "?cursor="], ["tutorials/rest-diseno-de-urls.html", 320, "?cursor="]];
withBrowser(async (browser) => {
  for (const target of (process.env.TARGETS || "main,fix").split(",")) for (const [url, width, start] of CASES) {
    const page = await openPage(browser, { target, url, width });
    const info = await page.evaluate((start) => {
      const code = [...document.querySelectorAll(".prose :not(pre) > code")].find((c) => c.textContent.trim().startsWith(start) && c.closest(".compare, p"));
      const range = document.createRange(); range.selectNodeContents(code);
      const lines = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
      const r = code.getBoundingClientRect();
      const host = code.closest("h4, p, li");
      const hostR = host.getBoundingClientRect();
      const before = { lines, w: Math.round(r.width), right: Math.round(r.right), hostRight: Math.round(hostR.right), hostW: Math.round(host.clientWidth) };
      const saved = code.style.cssText;
      code.style.whiteSpace = "nowrap"; code.style.maxWidth = "none"; code.style.flexShrink = "0";
      const natural = Math.round(code.getBoundingClientRect().width);
      code.style.cssText = saved;
      code.scrollIntoView({ block: "center" });
      code.setAttribute("data-qa", "1");
      return { ...before, natural, overflowsHost: r.right > hostR.right + 1, text: JSON.stringify(code.textContent) };
    }, start);
    console.log(target, url, width, JSON.stringify(info));
    const host = await page.$("[data-qa]");
    const box = await host.evaluateHandle((e) => e.closest(".compare__col, p"));
    await box.asElement().screenshot({ path: path.join(assetsDir(target, "codigo-en-linea"), `caso-${url.replace(/^tutorials\/|\.html$/g, "")}-${width}.png`) });
    await page.close();
  }
});
