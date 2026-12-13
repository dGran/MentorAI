const { withBrowser, openPage } = require("./lib");
withBrowser(async (browser) => {
  for (const target of (process.env.TARGETS || "main,fix").split(",")) for (const width of [900, 1024, 1100, 1280, 1440, 1920]) {
    const page = await openPage(browser, { target, url: "tutorials/rest-diseno-de-urls.html", width });
    const r = await page.evaluate(() => [...document.querySelectorAll(".compare__col h4 code")].map((c) => { const range = document.createRange(); range.selectNodeContents(c); return c.textContent.slice(0, 10) + ":" + new Set([...range.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size; }).join(" "));
    console.log(target, width, r);
    await page.close();
  }
});
