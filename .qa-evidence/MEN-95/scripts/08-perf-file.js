"use strict";
const fs = require("fs");
const { BRANCH, FILE, ASSETS, withBrowser, newPage, shot } = require("./lib");
const { paletteState, openWithClick, clearAndType, waitIndexSettled } = require("./palette-helpers");

const INSTRUMENT = () => {
  window.__perf = { events: [], handlers: [], longtasks: [] };
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) if (["keydown", "keyup", "keypress", "input", "click", "pointerup", "pointerdown"].includes(e.name)) window.__perf.events.push({ name: e.name, duration: e.duration, processing: e.processingEnd - e.processingStart });
  }).observe({ type: "event", buffered: true, durationThreshold: 16 });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) window.__perf.longtasks.push({ duration: e.duration, start: e.startTime });
  }).observe({ type: "longtask", buffered: true });
};
const HOOK_INPUT = () => {
  let start = 0;
  window.addEventListener("input", () => (start = performance.now()), true);
  document.getElementById("search-palette-input").addEventListener("input", (event) => {
    const handler = performance.now() - start;
    requestAnimationFrame(() => setTimeout(() => window.__perf.handlers.push({ value: event.target.value, handler, toFrame: performance.now() - start }), 0));
  });
};

async function typeMeasured(page, text) {
  for (const character of text) {
    await page.keyboard.type(character);
    await page.waitForTimeout(160);
  }
}

(async () => {
  const report = {};
  await withBrowser(async (context) => {
    for (const throttle of [1, 4]) {
      const page = await newPage(context, { indexDelayMs: 300 });
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
      await page.addInitScript(INSTRUMENT);
      await page.goto(BRANCH + "index.html");
      await page.waitForTimeout(500);
      await openWithClick(page);
      await page.evaluate(HOOK_INPUT);
      await page.evaluate(() => (window.__perf.events = []));
      await typeMeasured(page, "kubernetes docker");
      await waitIndexSettled(page);
      await page.waitForTimeout(500);
      const typing = await page.evaluate(() => JSON.parse(JSON.stringify(window.__perf)));
      await page.evaluate(() => Object.assign(window.__perf, { events: [], handlers: [], longtasks: [] }));
      await page.fill("#search-palette-input", "");
      await page.focus("#search-palette-input");
      await typeMeasured(page, "datos");
      await page.waitForTimeout(300);
      const typingLoaded = await page.evaluate(() => JSON.parse(JSON.stringify(window.__perf)));
      await page.evaluate(() => Object.assign(window.__perf, { events: [], handlers: [], longtasks: [] }));
      await page.click(".search-palette__option--more >> nth=-1");
      await page.waitForTimeout(400);
      for (let i = 0; i < 3; i++) { await page.keyboard.press("ArrowDown"); await page.waitForTimeout(120); }
      await page.keyboard.press("Backspace");
      await page.waitForTimeout(400);
      const expand = await page.evaluate(() => JSON.parse(JSON.stringify(window.__perf)));
      const max = (list, field) => Math.round(Math.max(0, ...list.map((x) => x[field])) * 10) / 10;
      report[`cpu x${throttle}`] = {
        typingIndexArriving: { maxEventDuration: max(typing.events, "duration"), maxHandler: max(typing.handlers, "handler"), maxToFrame: max(typing.handlers, "toFrame"), longtasks: typing.longtasks.map((t) => Math.round(t.duration)), slowEvents: typing.events.filter((e) => e.duration > 50) },
        typingIndexLoaded: { maxEventDuration: max(typingLoaded.events, "duration"), maxHandler: max(typingLoaded.handlers, "handler"), maxToFrame: max(typingLoaded.handlers, "toFrame"), longtasks: typingLoaded.longtasks.map((t) => Math.round(t.duration)) },
        expandLessons297: { events: expand.events.map((e) => `${e.name}:${Math.round(e.duration)}`), longtasks: expand.longtasks.map((t) => Math.round(t.duration)) },
        handlersSample: typing.handlers.map((h) => `${h.value}:${h.handler.toFixed(1)}/${h.toFrame.toFixed(1)}`),
        errors: page.log.errors,
      };
      await page.close();
    }

    {
      const page = await newPage(context);
      await page.goto(FILE + "tutorials/contenedor-di.html");
      await openWithClick(page);
      await clearAndType(page, "hash_equals");
      await waitIndexSettled(page);
      const s = await paletteState(page);
      await shot(page, "file-contenido-hash-equals");
      report.fileContent = { status: s.statusText, groups: s.groups.map((g) => `${g.head}:${g.rows.length}`), hasFragment: s.groups.some((g) => g.rows.some((r) => r.fragment?.includes("<mark>"))), errors: page.log.errors };
      await page.close();
    }
  });
  fs.writeFileSync(`${ASSETS}/08-perf-file.json`, JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1).slice(0, 5000));
})();
