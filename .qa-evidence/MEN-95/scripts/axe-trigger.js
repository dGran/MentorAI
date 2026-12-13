const fs = require("fs");
const { BRANCH, ASSETS, withBrowser, newPage, shot } = require("./lib");
const AXE = fs.readFileSync("/private/tmp/claude-501/s/486902593559/scratchpad/men95/axe.min.js", "utf8");
withBrowser(async (context) => {
  const out = [];
  for (const width of [1023, 1024, 1280]) {
    const page = await newPage(context, { viewport: { width, height: 800 } });
    await page.goto(BRANCH + "articulos.html");
    await page.addScriptTag({ content: AXE });
    const r = await page.evaluate(async () => {
      const res = await axe.run({ include: [["body"]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
      const v = res.violations.find((x) => x.id === "label-content-name-mismatch");
      const rule = axe.getRules().find((x) => x.ruleId === "label-content-name-mismatch");
      return v ? { impact: v.impact, tags: v.tags, help: v.help, node: v.nodes[0].html.slice(0, 200), summary: v.nodes[0].failureSummary } : { none: true, tags: rule?.tags };
    });
    out.push({ width, ...r });
    if (width === 1280) await shot(page, "pildora-1280", { clip: { x: 700, y: 0, width: 580, height: 70 } });
    await page.close();
  }
  console.log(JSON.stringify(out, null, 1));
  fs.writeFileSync(`${ASSETS}/05b-axe-label-in-name.json`, JSON.stringify(out, null, 1));
});
