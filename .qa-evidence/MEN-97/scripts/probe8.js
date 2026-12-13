const path = require("path");
const { withBrowser, openPage, assetsDir } = require("./lib");
const CASES = [["extensiones-php", 600], ["rest-diseno-de-urls", 1280], ["rust-pattern-matching", 1024]];
withBrowser(async (browser) => {
  for (const target of ["main", "fix05"]) for (const [lesson, width] of CASES) {
    const page = await openPage(browser, { target, url: `tutorials/${lesson}.html`, width });
    await page.evaluate(() => { const h = [...document.querySelectorAll(".compare__col h4")].find((x) => x.querySelector("code")); h.closest(".compare").setAttribute("data-qa", "1"); });
    const el = await page.$("[data-qa]");
    await el.scrollIntoViewIfNeeded();
    await el.screenshot({ path: path.join(assetsDir(target, "codigo-en-linea"), `titulo-${lesson}-${width}.png`) });
    await page.close();
  }
});
