"use strict";
const { TARGETS, wait, withBrowser, shot } = require("./lib");
(async () => {
  for (const [name, target] of Object.entries(TARGETS)) {
    await withBrowser(async (page) => {
      const word = "supercalifragilisticoespialidosoextraordinariamentelargo";
      await page.goto(`${target.http}articulos.html?q=${word}`);
      await page.waitForFunction(() => window.MENTORAI_SEARCH, null, { timeout: 15000 }).catch(() => {});
      await wait(400);
      const metrics = await page.evaluate(() => {
        const text = document.getElementById("cards-empty-text") ?? document.getElementById("cards-empty");
        const rect = text.getBoundingClientRect();
        return { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, emptyTextRect: [rect.left, rect.right].map(Math.round), emptyScrollWidth: text.scrollWidth };
      });
      if (name === "branch") await shot(page, "branch-15-palabra-larga-320");
      await page.click("#open-filters");
      await wait(400);
      const drawer = await page.evaluate(() => {
        const element = document.getElementById("filter-drawer");
        const style = getComputedStyle(element);
        const last = [...element.querySelectorAll("select")].pop();
        return { overflowY: style.overflowY, maxHeight: style.maxHeight, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight };
      });
      for (let index = 0; index < 30; index += 1) {
        await page.keyboard.press("Tab");
        const isLast = await page.evaluate(() => document.activeElement === [...document.querySelectorAll("#filter-drawer select")].pop());
        if (isLast) break;
      }
      const lastSelectVisible = await page.evaluate(() => {
        const select = [...document.querySelectorAll("#filter-drawer select")].pop();
        const rect = select.getBoundingClientRect();
        return { focused: document.activeElement === select, top: Math.round(rect.top), bottom: Math.round(rect.bottom), innerHeight: window.innerHeight };
      });
      console.log(name, JSON.stringify({ metrics, drawer, lastSelectVisible }));
    }, { viewport: { width: 320, height: 640 } });
  }
})();
