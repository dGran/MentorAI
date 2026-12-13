const fs = require("fs");
const path = require("path");
const { withBrowser, DOSSIER, RUNS } = require("./lib");
const [name, filter] = [process.argv[2], new RegExp(process.argv[3])];
const dirs = { antes: path.join(DOSSIER, "runs", RUNS.main, "assets/header-http"), despues: path.join(DOSSIER, "runs", RUNS.branch, "assets/header-http") };
const files = fs.readdirSync(dirs.despues).filter((f) => filter.test(f)).sort((a, b) => parseInt(a.match(/-(\d+)-/)[1]) - parseInt(b.match(/-(\d+)-/)[1]) || a.localeCompare(b));
const html = `<body style="font:13px sans-serif;margin:8px;background:#888">` + files.map((f) => `<div style="margin:6px 0"><b>${f}</b><div style="display:flex;gap:12px;align-items:flex-start"><div>antes (main)<br><img src="file://${dirs.antes}/${f}"></div><div>después (rama)<br><img src="file://${dirs.despues}/${f}"></div></div></div>`).join("") + "</body>";
const htmlPath = path.join(__dirname, `${name}.html`);
fs.writeFileSync(htmlPath, html);
withBrowser(async (browser) => {
  const page = await browser.newPage({ viewport: { width: 2120, height: 800 } });
  await page.goto("file://" + htmlPath);
  await page.waitForTimeout(500);
  const out = path.join(DOSSIER, "runs", RUNS.branch, "assets", `comparativa-${name}.png`);
  await page.screenshot({ path: out, fullPage: true });
  console.log(out, files.length);
});
