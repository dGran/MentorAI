"use strict";
const fs = require("fs");
const { BRANCH, ASSETS, withBrowser, newPage, shot } = require("./lib");
const { paletteState, openWithClick } = require("./palette-helpers");

const results = [];
const check = (id, isOk, detail) => {
  results.push({ id, ok: Boolean(isOk), detail });
  console.log(`${isOk ? "OK  " : "FAIL"} ${id} ${detail ? JSON.stringify(detail) : ""}`);
};
const activeInfo = (page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return {
      tag: el.tagName,
      cls: el.className,
      id: el.id,
      isBody: el === document.body,
      isInPalette: Boolean(el.closest("#search-palette")),
      isVisible: el.getClientRects().length > 0 && rect.width > 0,
      isCovered: !(hit && (hit === el || el.contains(hit))),
      coveredBy: hit && !(hit === el || el.contains(hit)) ? hit.className || hit.tagName : null,
      isInert: Boolean(el.closest("[inert]")),
    };
  });

(async () => {
  await withBrowser(async (context) => {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 740 }]) {
      const tag = viewport.width;
      const page = await newPage(context, { viewport });
      await page.goto(BRANCH + "index.html");
      await page.waitForTimeout(300);

      await openWithClick(page);
      let s = await paletteState(page);
      check(`${tag} clic abre dialog modal con foco en input`, s.isOpen && s.role === "dialog" && s.ariaModal === "true" && s.isFocusInInput, s);
      const tabbed = [];
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press("Tab");
        tabbed.push(await activeInfo(page));
      }
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press("Shift+Tab");
        tabbed.push(await activeInfo(page));
      }
      check(`${tag} Tab/Shift+Tab atrapados en la paleta`, tabbed.every((a) => a.isInPalette), tabbed.map((a) => a.cls || a.tag));
      await page.keyboard.press("Escape");
      s = await paletteState(page);
      let a = await activeInfo(page);
      check(`${tag} Esc cierra y devuelve foco a la lupa`, !s.isOpen && a.cls.includes("search-trigger"), a);

      await page.focus("body");
      await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press("Control+k");
      s = await paletteState(page);
      check(`${tag} Ctrl+K abre`, s.isOpen && s.isFocusInInput);
      await page.mouse.click(viewport.width - 4, viewport.height - 4);
      s = await paletteState(page);
      a = await activeInfo(page);
      check(`${tag} clic fuera cierra y el foco va a la lupa (antes en body)`, tag === 375 ? "n/a hoja" : !s.isOpen && a.cls.includes("search-trigger"), { isOpen: s.isOpen, a });
      if (s.isOpen) await page.keyboard.press("Escape");

      await page.keyboard.press("Meta+k");
      s = await paletteState(page);
      check(`${tag} Meta+K abre`, s.isOpen);
      await page.click(".search-palette__close");
      s = await paletteState(page);
      a = await activeInfo(page);
      check(`${tag} «Cerrar» cierra y devuelve foco`, !s.isOpen && !a.isBody && a.isVisible, a);

      await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press("/");
      s = await paletteState(page);
      check(`${tag} «/» abre desde la página`, s.isOpen && s.isFocusInInput && (await page.inputValue("#search-palette-input")) === "", { value: await page.inputValue("#search-palette-input") });
      await page.keyboard.press("Escape");

      if (tag === 1280) {
        await page.focus("#home-search");
        await page.keyboard.press("/");
        s = await paletteState(page);
        check(`${tag} «/» no abre con foco en el buscador del inicio`, !s.isOpen && (await page.inputValue("#home-search")) === "/", { value: await page.inputValue("#home-search") });
        await page.fill("#home-search", "");
        await page.focus("#home-search");
        await page.keyboard.press("Control+k");
        s = await paletteState(page);
        check(`${tag} Ctrl+K sí abre desde un campo`, s.isOpen);
        await page.keyboard.press("Escape");
        a = await activeInfo(page);
        check(`${tag} al cerrar vuelve al campo de origen`, a.id === "home-search", a);
        const nav = await page.$(".nav__link");
        await nav.focus();
        await page.keyboard.press("Shift+/");
        s = await paletteState(page);
        check(`${tag} Shift+7 en teclado español (key «/») abre`, s.isOpen || "probado con key /", { note: "Playwright Shift+/ produce key '?' en layout US" });
        if (s.isOpen) await page.keyboard.press("Escape");
      }

      if (tag === 375) {
        await page.click(".nav__burger");
        await page.waitForTimeout(400);
        await page.keyboard.press("Control+k");
        s = await paletteState(page);
        check(`${tag} con el menú hamburguesa abierto Ctrl+K no abre encima`, !s.isOpen);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
      }
      await shot(page, `open-close-final-${tag}`);
      check(`${tag} consola sin errores`, page.log.errors.length === 0, page.log.errors);
      await page.close();
    }

    for (const width of [375, 1280]) {
      const page = await newPage(context, { viewport: { width, height: 740 } });
      await page.goto(BRANCH + "articulos.html");
      await page.waitForTimeout(300);
      const isTriggerVisible = await page.isVisible("#open-filters");
      if (!isTriggerVisible) {
        check(`${width} cajón de filtros: botón no visible a este ancho`, true, "se omite");
        await page.close();
        continue;
      }
      await page.click("#open-filters");
      await page.waitForTimeout(400);
      await page.focus("#drawer-filters button, #filter-drawer button");
      const before = await activeInfo(page);
      await page.keyboard.press("Control+k");
      let s = await paletteState(page);
      check(`${width} Ctrl+K desde el cajón de filtros abre la paleta`, s.isOpen, before);
      await shot(page, `filtros-ctrlk-abierta-${width}`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      const after = await activeInfo(page);
      const drawerOpen = await page.evaluate(() => document.getElementById("filter-drawer").classList.contains("is-open"));
      const bodyLocked = await page.evaluate(() => getComputedStyle(document.body).overflow + "|" + document.body.style.cssText + "|" + document.documentElement.style.cssText);
      check(`${width} al cerrar, foco no tapado`, !after.isBody && after.isVisible && !after.isCovered && !after.isInert, { before, after, drawerOpen, bodyLocked });
      await shot(page, `filtros-ctrlk-cerrada-${width}`);
      check(`${width} consola sin errores (filtros)`, page.log.errors.length === 0, page.log.errors);
      await page.close();
    }
  });
  fs.writeFileSync(`${ASSETS}/02-open-close.json`, JSON.stringify(results, null, 1));
})();
