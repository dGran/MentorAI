const { assetsDir } = require("./lib");
const path = require("path");
for (const target of ["main", "branch"]) for (const mode of ["http", "file"]) {
  const rows = require(path.join(assetsDir(target), `sweep-${mode}.json`));
  const themeMismatch = rows.filter((r) => r.dataTheme !== r.theme).length;
  const shownSets = {};
  for (const r of rows) { const key = r.width + " " + r.shown.join(",").replace(/Repaso \(\d+\)/, "Repaso(N)").replace(/Tema[^,]*/, "Tema"); shownSets[key] = (shownSets[key] || 0) + 1; }
  const tight = rows.filter((r) => r.width > 560 && r.width < 1024).reduce((m, r) => (r.roomForSearch < m.roomForSearch ? r : m), { roomForSearch: 1e9 });
  const noRoom = rows.filter((r) => r.width > 560 && r.width < 1024 && r.roomForSearch < 40);
  console.log(`\n== ${target} ${mode}: ${rows.length} vistas, desborde ${rows.filter((r) => r.isBad).length}, errores ${rows.filter((r) => r.errors.length).length}, tema distinto ${themeMismatch}`);
  console.log(`  hueco lupa 561-1023: min ${tight.roomForSearch} (${tight.seedName} ${tight.url} @${tight.width} ${tight.theme}); <40: ${noRoom.length}`);
  for (const [k, v] of Object.entries(shownSets).sort((a, b) => parseInt(a[0]) - parseInt(b[0]))) console.log(`  @${k}  x${v}`);
  const byPage = {};
  for (const r of rows.filter((r) => r.seedName === "nuevo" && r.theme === "light")) byPage[r.url] = byPage[r.url] || {};
  for (const r of rows.filter((r) => r.seedName === "nuevo" && r.theme === "light")) byPage[r.url][r.width] = `nav=[${r.active}] drawer=[${r.drawerActive}]`;
  for (const [url, w] of Object.entries(byPage)) console.log(`  activo ${url}: 600 ${w[600]} | 1280 ${w[1280]}`);
  for (const r of rows.filter((r) => r.seedName === "nuevo" && r.theme === "light" && r.url === "tutorials/tdd-ciclo.html")) console.log(`  crumb @${r.width}: ${JSON.stringify(r.crumbShown)} overflow=${r.crumbOverflow}`);
  const repaso = rows.filter((r) => r.seedName !== "nuevo").map((r) => r.shown.find((s) => s.startsWith("Repaso")));
  console.log(`  repaso sembrado: ${[...new Set(repaso)].join(" | ")}`);
  const brand = {};
  for (const r of rows) brand[r.width] = r.brandVisibleText + "/" + r.brandAccessibleName;
  console.log("  marca: " + Object.entries(brand).map(([w, b]) => w + "=" + b).join(" "));
}
