const fs = require("fs");
const path = require("path");
const { withBrowser, openPage, assetsDir } = require("./lib");

const AXE_SOURCE = fs.readFileSync("/Users/davidgran/.local/share/ecmvela-qa/node_modules/axe-core/axe.min.js", "utf8");
const TARGET = process.argv[2] || "branch";
const PAGES = ["index.html", "cursos.html", "perfil.html", "offline.html", "curso.html?slug=testing", "tutorials/tdd-ciclo.html", "tutorials/composer.html"];
const WIDTHS = [320, 600, 640, 1023, 1280];
const THEMES = ["light", "dark"];
const SERIOUS = ["critical", "serious"];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const contrastOf = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) { const s = c.match(/srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?/); return s ? [s[1] * 255, s[2] * 255, s[3] * 255, s[4] === undefined ? 1 : +s[4]] : [0, 0, 0, 0]; } const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]]; };
  const over = (top, bottom) => { const a = top[3]; return [top[0] * a + bottom[0] * (1 - a), top[1] * a + bottom[1] * (1 - a), top[2] * a + bottom[2] * (1 - a), 1]; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const bgOf = (el) => { const layers = []; let node = el; while (node && node.nodeType === 1) { const c = parse(getComputedStyle(node).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break; node = node.parentElement; } let base = parse(getComputedStyle(document.body).backgroundColor); if (base[3] < 1) base = [255, 255, 255, 1]; for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base); return base; };
  const ratio = (el) => { const fg = parse(getComputedStyle(el).color); const bg = bgOf(el); const a = lum(fg[3] < 1 ? over(fg, bg) : fg); const b = lum(bg); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100; };
  const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  return [...document.querySelectorAll(".nav__actions .nav__link, .nav-drawer__link, .breadcrumb > a, .breadcrumb > span")].filter(visible).map((el) => `${el.textContent.trim().slice(0, 20)}${el.classList.contains("is-active") ? "*" : ""}=${ratio(el)}`);
};

withBrowser(async (browser) => {
  const results = [];
  const contrasts = [];
  for (const theme of THEMES) {
    for (const url of PAGES) {
      for (const width of WIDTHS) {
        const page = await openPage(browser, { target: TARGET, url, width, theme });
        const scan = async (state) => {
          await page.evaluate(AXE_SOURCE);
          const { violations } = await page.evaluate((tags) => window.axe.run(document, { runOnly: { type: "tag", values: tags } }), TAGS);
          for (const violation of violations.filter((v) => SERIOUS.includes(v.impact))) {
            for (const node of violation.nodes) results.push({ theme, url, width, state, rule: violation.id, impact: violation.impact, target: node.target.join(" ") });
          }
          contrasts.push({ theme, url, width, state, values: await page.evaluate(contrastOf) });
        };
        await scan("cerrado");
        if (await page.isVisible(".nav__burger")) {
          await page.click(".nav__burger");
          await page.waitForTimeout(400);
          
          await scan("drawer");
        }
        await page.close();
      }
    }
  }
  fs.writeFileSync(path.join(assetsDir(TARGET), "axe.json"), JSON.stringify({ results, contrasts }, null, 1));
  const keys = [...new Set(results.map((r) => `${r.impact} ${r.rule} ${r.target}`))];
  console.log(`${results.length} nodos críticos/serios; únicos: ${keys.length}`);
  for (const key of keys) console.log("  " + key);
  const lows = contrasts.flatMap((c) => c.values.filter((v) => Number(v.split("=").pop()) < 4.5).map((v) => `${c.theme} ${c.url}@${c.width} ${c.state}: ${v}`));
  console.log("contrastes < 4.5:", lows.length);
  for (const low of lows.slice(0, 20)) console.log("  " + low);
  const sample = contrasts.filter((c) => c.url === "curso.html?slug=testing" && c.width === 600);
  for (const c of sample) console.log(`${c.theme} ${c.state}: ${c.values.join(" | ")}`);
});
