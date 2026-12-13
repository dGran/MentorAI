const { withBrowser, openPage } = require("./lib");
const PAGES = ["tutorials/cr-http-cache.html", "tutorials/pm-attributes.html", "tutorials/rest-diseno-de-urls.html"];
withBrowser(async (browser) => {
  for (const width of [320, 375, 414, 480, 560]) for (const url of PAGES) {
    const page = await openPage(browser, { target: "fix", url, width });
    const out = await page.evaluate(() => [...document.querySelectorAll(".compare__col h4")].filter((h) => h.querySelector("code")).map((h) => { const card = h.closest(".compare__col").getBoundingClientRect(); const right = Math.max(...[...h.childNodes].map((n) => { const r = document.createRange(); r.selectNode(n); return r.getBoundingClientRect().right; })); return Math.round(right - card.right); }));
    console.log(width, url, "exceso sobre el borde de la tarjeta (px):", out.join(","));
    await page.close();
  }
});
