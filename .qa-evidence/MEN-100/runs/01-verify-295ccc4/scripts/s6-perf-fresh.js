"use strict";
const { TARGETS, wait, withBrowser } = require("./lib");
(async () => {
  for (const [name, target] of Object.entries(TARGETS)) {
    await withBrowser(async (page) => {
      await page.addInitScript(() => { window.__lt = []; new PerformanceObserver((list) => list.getEntries().forEach((entry) => window.__lt.push([Math.round(entry.startTime), Math.round(entry.duration)]))).observe({ type: "longtask", buffered: true }); });
      await page.goto(`${target.http}articulos.html`);
      await page.waitForSelector("#cards [data-slug]");
      await wait(800);
      const before = await page.evaluate(() => window.__lt.length);
      const startedAt = await page.evaluate(() => performance.now());
      await page.focus("#catalog-search");
      await page.keyboard.type("contenedores docker", { delay: 80 });
      await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 });
      await wait(800);
      await page.keyboard.type(" compose", { delay: 80 });
      await wait(300);
      const tasks = await page.evaluate((from) => window.__lt.filter(([start]) => start >= from), startedAt);
      console.log(name, "longtasks after typing start [startMs,durMs]:", JSON.stringify(tasks), "pre-typing:", before);
    });
  }
})();
