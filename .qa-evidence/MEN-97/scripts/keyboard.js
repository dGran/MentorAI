const fs = require("fs");
const path = require("path");
const { withBrowser, openPage, assetsDir } = require("./lib");
const TARGET = process.argv[2] || "branch";
const CASES = [
  ["index.html", 375, "light", "http"], ["index.html", 600, "light", "http"], ["index.html", 600, "dark", "http"], ["tutorials/tdd-ciclo.html", 640, "dark", "http"],
  ["curso.html?slug=testing", 768, "light", "http"], ["tutorials/composer.html", 1023, "light", "http"], ["index.html", 1024, "light", "http"], ["index.html", 600, "light", "file"],
];
const focusInfo = () => {
  const el = document.activeElement;
  const r = el.getBoundingClientRect();
  const drawer = document.querySelector(".nav-drawer");
  return { label: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40), inHeader: Boolean(el.closest(".nav__inner, header")), inDrawer: Boolean(drawer && drawer.contains(el)), onScreen: r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, isBurger: el.classList.contains("nav__burger"), outline: getComputedStyle(el).outlineStyle + " " + getComputedStyle(el).outlineWidth };
};
const drawerState = () => { const d = document.querySelector(".nav-drawer"); const b = document.querySelector(".nav__burger"); return { open: d ? d.classList.contains("is-open") : null, inert: d ? d.inert : null, expanded: b ? b.getAttribute("aria-expanded") : null, burgerShown: b ? getComputedStyle(b).display !== "none" : false, links: d ? [...d.querySelectorAll(".nav-drawer__link")].map((a) => a.textContent.trim() + (a.classList.contains("is-active") ? "*" : "") + (a.hasAttribute("aria-current") ? "[current]" : "")) : [] }; };

withBrowser(async (browser) => {
  const results = [];
  const shots = assetsDir(TARGET, "teclado");
  for (const [url, width, theme, mode] of CASES) {
    const page = await openPage(browser, { target: TARGET, mode, url, width, theme });
    const r = { url, width, theme, mode, tabs: [] };
    try {
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press("Tab");
        const f = await page.evaluate(focusInfo);
        r.tabs.push(f);
        if (f.isBurger || (!f.inHeader && r.tabs.some((t) => t.inHeader))) break;
      }
      r.headerFocusOffScreen = r.tabs.filter((t) => t.inHeader && !t.onScreen).map((t) => t.label);
      r.before = await page.evaluate(drawerState);
      const reachedBurger = r.tabs.some((t) => t.isBurger);
      r.reachedBurger = reachedBurger;
      if (reachedBurger) {
        await page.keyboard.press("Enter");
        await page.waitForTimeout(450);
        r.afterEnter = { ...(await page.evaluate(drawerState)), focus: await page.evaluate(focusInfo) };
        await page.screenshot({ path: path.join(shots, `drawer-${mode}-${url.replace(/\.html.*$/, "").replace(/[^a-z]+/gi, "_")}-${width}-${theme}.png`) });
        const trap = [];
        for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); trap.push(await page.evaluate(focusInfo)); }
        r.trapAllInside = trap.every((t) => t.inDrawer);
        r.trapSequence = trap.map((t) => t.label);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(350);
        r.afterEsc = { ...(await page.evaluate(drawerState)), focus: await page.evaluate(focusInfo) };
        await page.keyboard.press("Enter");
        await page.waitForTimeout(450);
        await page.keyboard.press("Shift+Tab");
        const beforeClose = await page.evaluate(focusInfo);
        await page.keyboard.press("Enter");
        await page.waitForTimeout(350);
        r.closeButton = { focusedBefore: beforeClose.label, ...(await page.evaluate(drawerState)), focus: await page.evaluate(focusInfo) };
        await page.keyboard.press("Enter");
        await page.waitForTimeout(450);
        for (let i = 0; i < 10; i++) { const f = await page.evaluate(focusInfo); if (f.label === "Perfil") break; await page.keyboard.press("Tab"); }
        await Promise.all([page.waitForNavigation({ timeout: 5000 }).catch(() => null), page.keyboard.press("Enter")]);
        await page.waitForTimeout(300);
        r.navigatedTo = page.url().replace(/^.*\//, "");
      }
    } catch (error) {
      r.fatal = String(error);
    }
    r.errors = page.__errors;
    results.push(r);
    await page.close();
  }
  fs.writeFileSync(path.join(assetsDir(TARGET), "teclado.json"), JSON.stringify(results, null, 1));
  for (const r of results) {
    console.log(`\n${TARGET} ${r.mode} ${r.url} @${r.width} ${r.theme}: tabs=${r.tabs.map((t) => t.label + (t.inHeader ? "" : "(fuera)")).join(" > ")}`);
    console.log(`  foco fuera de pantalla en header: [${r.headerFocusOffScreen}] burger visible=${r.before.burgerShown} alcanzado=${r.reachedBurger}`);
    if (r.afterEnter) {
      console.log(`  Enter: open=${r.afterEnter.open} expanded=${r.afterEnter.expanded} foco=${r.afterEnter.focus.label} enlaces=${r.afterEnter.links.join(",")}`);
      console.log(`  trap dentro=${r.trapAllInside} (${r.trapSequence.join(" > ")})`);
      console.log(`  Esc: open=${r.afterEsc.open} inert=${r.afterEsc.inert} expanded=${r.afterEsc.expanded} focoBurger=${r.afterEsc.focus.isBurger}`);
      console.log(`  Cerrar(${r.closeButton.focusedBefore}): open=${r.closeButton.open} focoBurger=${r.closeButton.focus.isBurger}`);
      console.log(`  Enter en Perfil -> ${r.navigatedTo}`);
    }
    if (r.fatal) console.log("  FATAL " + r.fatal);
    if (r.errors.length) console.log("  ERRORES " + r.errors.join(" ; "));
  }
});
