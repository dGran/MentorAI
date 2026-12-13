const fs = require("fs");
const { BRANCH, ASSETS, withBrowser, newPage, shot } = require("./lib");
withBrowser(async (context) => {
  const out = {};
  for (const [name, platform] of [["mac", "MacIntel"], ["linux", "Linux x86_64"], ["windows", "Win32"]]) {
    const page = await newPage(context, { viewport: { width: 1280, height: 800 } });
    await page.addInitScript((p) => {
      Object.defineProperty(Navigator.prototype, "platform", { get: () => p });
      Object.defineProperty(Navigator.prototype, "userAgentData", { get: () => ({ platform: p }) });
    }, platform);
    await page.goto(BRANCH + "index.html");
    out[name] = await page.evaluate(() => { const t = document.querySelector(".search-trigger"); return { kbd: t.querySelector("kbd").textContent, keys: t.getAttribute("aria-keyshortcuts"), title: t.title }; });
    await page.keyboard.press("Control+k");
    out[name].ctrlKOpens = await page.evaluate(() => document.getElementById("search-palette").open);
    if (name === "linux") await shot(page, "pildora-ctrl-k-linux", { clip: { x: 900, y: 0, width: 380, height: 70 } });
    await page.close();
  }
  console.log(JSON.stringify(out));
  fs.writeFileSync(`${ASSETS}/09-platform.json`, JSON.stringify(out, null, 1));
});
