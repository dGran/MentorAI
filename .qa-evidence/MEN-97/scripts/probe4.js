const path = require("path");
const { withBrowser, openPage, assetsDir } = require("./lib");
withBrowser(async (browser) => {
  for (const target of (process.env.TARGETS || "main,fix").split(",")) for (const width of [320, 1024, 1280]) {
    const page = await openPage(browser, { target, url: "tutorials/rust-pattern-matching.html", width });
    const info = await page.evaluate(() => { const c = [...document.querySelectorAll(".compare__col h4 code")].find((x) => x.textContent.trim() === "match"); const range = document.createRange(); range.selectNodeContents(c); c.closest(".compare__col").setAttribute("data-qa", "1"); c.scrollIntoView({ block: "center" }); return new Set([...range.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size; });
    await (await page.$("[data-qa]")).screenshot({ path: path.join(assetsDir(target, "codigo-en-linea"), `caso-rust-pattern-matching-${width}.png`) });
    console.log(target, width, "lineas de `match`:", info);
    await page.close();
  }
});
