"use strict";
const { TARGETS, wait, withBrowser } = require("./lib");
(async () => {
  await withBrowser(async (page) => {
    await page.goto(`${TARGETS.branch.http}articulos.html`);
    await page.waitForSelector("#cards [data-slug]");
    for (const query of ["AbstractSingletonProxyFactoryBean", "ConfigurationManagerInterfaceImplementation", "https://dgran.github.io/MentorAI/articulos.html", "Illuminate\\Database\\Eloquent\\Model", "x".repeat(30), "x".repeat(34), "x".repeat(38)]) {
      await page.fill("#catalog-search", query);
      await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});
      await wait(250);
      const r = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, empty: !document.getElementById("cards-empty").hidden }));
      console.log(query.length, query.slice(0, 50), JSON.stringify(r));
    }
  }, { viewport: { width: 320, height: 640 } });
})();
