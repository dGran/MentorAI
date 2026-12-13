const fs = require("fs");
const path = require("path");
const { withBrowser, openPage, pool, assetsDir } = require("./lib");

const TARGET = process.argv[2] || "branch";
const MODE = process.argv[3] || "http";
const PAGES = ["index.html", "rutas.html", "cursos.html", "articulos.html", "perfil.html", "offline.html", "curso.html?slug=testing", "tutorials/tdd-ciclo.html", "tutorials/composer.html"];
const WIDTHS = [320, 375, 561, 600, 639, 640, 700, 768, 1023, 1024, 1280];
const THEMES = ["light", "dark"];
const dueMap = (count) => JSON.stringify(Object.fromEntries(Array.from({ length: count }, (_, index) => [`z:carga:p${index}x`, { s: 0, d: 0, f: 0 }])));
const SEEDS = { nuevo: {}, repaso120: { "academia-repaso": dueMap(120) }, repaso999: { "academia-repaso": dueMap(999) } };
const SEEDED_PAGES = ["index.html", "curso.html?slug=testing", "tutorials/tdd-ciclo.html"];
const SHOT_WIDTHS = [320, 561, 600, 639, 640, 768, 1023, 1024];

const measure = () => {
  const visible = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
  const label = (el) => (el.getAttribute("aria-label") || el.textContent).trim().replace(/\s+/g, " ");
  const lines = (el) => { const range = document.createRange(); range.selectNodeContents(el); return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size; };
  const inner = document.querySelector(".nav__inner");
  const brandEl = document.querySelector(".brand");
  const brand = brandEl.getBoundingClientRect();
  const actions = [...document.querySelectorAll(".nav__actions > *")].filter(visible);
  const headerItems = [brandEl, ...actions];
  const boxes = headerItems.map((el) => { const r = el.getBoundingClientRect(); return { text: label(el) || "(logo)", left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
  const outside = boxes.filter((b) => b.left < 0 || b.right > document.documentElement.clientWidth);
  const wrapped = actions.filter((el) => el.tagName === "A" && lines(el) > 1).map(label);
  const firstLeft = Math.min(...actions.map((el) => el.getBoundingClientRect().left));
  const innerGap = parseFloat(getComputedStyle(inner).columnGap) || 0;
  const actionsGap = parseFloat(getComputedStyle(document.querySelector(".nav__actions")).columnGap) || 0;
  const roomForSearch = Math.round(firstLeft - brand.right - innerGap - actionsGap);
  const tag = (a) => `${a.textContent.trim()}${a.hasAttribute("aria-current") ? "[current]" : ""}`;
  const active = [...document.querySelectorAll(".nav__actions .nav__link.is-active")].map(tag);
  const drawerActive = [...document.querySelectorAll(".nav-drawer__link.is-active")].map(tag);
  const drawerLinks = [...document.querySelectorAll(".nav-drawer__link")].map((a) => a.textContent.trim());
  const crumb = document.querySelector(".breadcrumb");
  const crumbShown = crumb ? [...crumb.children].filter((el) => getComputedStyle(el).display !== "none").map((el) => (el.tagName.toLowerCase() === "svg" ? ">" : el.textContent.trim())) : null;
  const brandName = brandEl.textContent.trim();
  return {
    dataTheme: document.documentElement.dataset.theme,
    docScroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
    innerScroll: inner.scrollWidth,
    innerClient: inner.clientWidth,
    roomForSearch,
    shown: actions.map(label),
    brandVisibleText: getComputedStyle(brandEl).fontSize !== "0px" ? brandName : "(solo logo)",
    brandAccessibleName: brandEl.getAttribute("aria-label") || brandName,
    outside,
    wrapped,
    headerHeight: Math.round(document.querySelector(".nav, header").getBoundingClientRect().height),
    active,
    drawerActive,
    drawerLinks,
    crumbShown,
    crumbOverflow: crumb ? crumb.scrollWidth > crumb.clientWidth : null,
  };
};

withBrowser(async (context) => {
  const jobs = [];
  for (const [seedName, seed] of Object.entries(SEEDS))
    for (const theme of THEMES)
      for (const url of PAGES)
        for (const width of WIDTHS) {
          if (seedName !== "nuevo" && !SEEDED_PAGES.includes(url)) continue;
          jobs.push({ seedName, seed, theme, url, width });
        }
  const rows = [];
  const shots = assetsDir(TARGET, `header-${MODE}`);
  await pool(jobs, 5, async ({ seedName, seed, theme, url, width }) => {
    const page = await openPage(context, { target: TARGET, mode: MODE, url, width, theme, seed });
    try {
      const data = await page.evaluate(measure);
      const isBad = data.docScroll > data.client || data.innerScroll > data.innerClient || data.outside.length > 0 || data.wrapped.length > 0;
      rows.push({ seedName, theme, url, width, isBad, errors: page.__errors, ...data });
      if (MODE === "http" && SHOT_WIDTHS.includes(width) && (seedName === "nuevo" || seedName === "repaso999")) {
        const name = `${seedName}-${url.replace(/\.html.*$/, "").replace(/[^a-z]+/gi, "_")}-${width}-${theme}.png`;
        await page.screenshot({ path: path.join(shots, name), clip: { x: 0, y: 0, width, height: width <= 560 ? 200 : 110 } });
      }
    } catch (error) {
      rows.push({ seedName, theme, url, width, isBad: true, fatal: String(error) });
    } finally {
      await page.close();
    }
  });
  rows.sort((a, b) => [a.seedName, a.theme, a.url].join().localeCompare([b.seedName, b.theme, b.url].join()) || a.width - b.width);
  fs.writeFileSync(path.join(assetsDir(TARGET), `sweep-${MODE}.json`), JSON.stringify(rows, null, 1));
  const bad = rows.filter((r) => r.isBad);
  const withErrors = rows.filter((r) => r.errors && r.errors.length);
  console.log(`${TARGET} ${MODE}: ${rows.length} vistas, ${bad.length} con desborde, ${withErrors.length} con errores de consola`);
  for (const r of bad.slice(0, 40)) console.log(`  DESBORDE ${r.seedName} ${r.theme} ${r.url} @${r.width}: doc ${r.docScroll}/${r.client} inner ${r.innerScroll}/${r.innerClient} fuera=${(r.outside || []).map((b) => b.text + "[" + b.left + "," + b.right + "]").join("|")} partidos=${(r.wrapped || []).join("|")} ${r.fatal || ""}`);
  for (const r of withErrors.slice(0, 10)) console.log(`  ERROR ${r.url} @${r.width} ${r.theme}: ${r.errors.join(" ; ").slice(0, 200)}`);
});
