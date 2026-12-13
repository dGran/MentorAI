"use strict";
const { TARGETS, wait, withBrowser } = require("./lib");
(async () => {
  for (const [name, target] of Object.entries(TARGETS)) {
    await withBrowser(async (page, context) => {
      await page.goto(`${target.http}articulos.html`);
      await page.waitForSelector("#cards [data-slug]");
      await page.evaluate(() => window.MentorAI.Search.cargar());
      await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 });
      await wait(500);
      const rows = await page.evaluate(() => {
        const input = document.getElementById("catalog-search");
        const out = [];
        for (const text of ["contenedores docker compose", "base de datos relacional", "php memoria opcache", "c", "x", "zz", "a"]) {
          input.value = ""; input.dispatchEvent(new Event("input"));
          for (let index = 1; index <= text.length; index += 1) {
            input.value = text.slice(0, index);
            const started = performance.now();
            input.dispatchEvent(new Event("input"));
            document.body.offsetHeight;
            out.push([input.value, Math.round((performance.now() - started) * 10) / 10]);
          }
        }
        return out.filter((row) => row[1] > 20);
      });
      console.log(name, "keystrokes >20ms:", JSON.stringify(rows));
      const typed = await page.evaluate(async () => {
        const input = document.getElementById("catalog-search");
        input.value = ""; input.dispatchEvent(new Event("input"));
        const longTasks = [];
        const observer = new PerformanceObserver((list) => list.getEntries().forEach((entry) => longTasks.push(Math.round(entry.duration))));
        observer.observe({ type: "longtask", buffered: false });
        window.__lt = longTasks;
        return true;
      });
      await page.focus("#catalog-search");
      await page.keyboard.type("contenedores docker", { delay: 60 });
      await wait(300);
      console.log(name, "longtasks while typing (real keys):", JSON.stringify(await page.evaluate(() => window.__lt)));
    });
    await withBrowser(async (page) => {
      await page.goto(`${target.http}articulos.html`);
      await page.waitForSelector("#cards [data-slug]");
      await page.click("#open-filters");
      await wait(300);
      await page.setViewportSize({ width: 1280, height: 800 });
      await wait(400);
      console.log(name, "resize-open", JSON.stringify(await page.evaluate(() => ({ isOpen: document.getElementById("filter-drawer").classList.contains("is-open"), overflow: document.body.style.overflow, backdrop: getComputedStyle(document.getElementById("filter-drawer-backdrop")).display }))));
    }, { viewport: { width: 375, height: 740 } });
  }
})();
