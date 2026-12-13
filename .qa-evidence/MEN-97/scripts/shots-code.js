const path = require("path");
const { withBrowser, openPage, assetsDir } = require("./lib");
const CASES = [
  ["largo", "tutorials/bd-anomalias-en-dos-terminales.html", 600, (s) => s.startsWith("ERROR 1213"), "p, li"],
  ["corto", "tutorials/bd-bloqueo-optimista.html", 320, (s) => s.startsWith("READ COMMITTED"), "p, li"],
  ["tabla", "tutorials/bd-bloqueo-pesimista.html", 320, (_, el) => Boolean(el.closest("table")), ".table-wrap, table"],
  ["tabla", "tutorials/bd-bloqueo-pesimista.html", 1280, (_, el) => Boolean(el.closest("table")), ".table-wrap, table"],
];
withBrowser(async (browser) => {
  for (const target of ["main", "branch"]) for (const [kind, url, width, test, hostSel] of CASES) for (const theme of ["light", "dark"]) {
    const page = await openPage(browser, { target, url, width, theme });
    const found = await page.evaluate(({ testSrc, hostSel }) => {
      const test = eval(testSrc);
      const code = [...document.querySelectorAll(".prose :not(pre) > code")].find((c) => test(c.textContent.trim(), c));
      if (!code) return null;
      const host = code.closest(hostSel);
      host.setAttribute("data-qa-host", "1");
      host.scrollIntoView({ block: "center" });
      const wrap = host.closest(".table-wrap, .table-scroll, div") ;
      return { text: code.textContent.slice(0, 40), hostScroll: host.scrollWidth, hostClient: host.clientWidth, doc: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    }, { testSrc: test.toString(), hostSel });
    const name = `${kind}-${url.replace(/^tutorials\/|\.html$/g, "")}-${width}-${theme}.png`;
    if (found) await (await page.$("[data-qa-host]")).screenshot({ path: path.join(assetsDir(target, "codigo-en-linea"), name) });
    console.log(target, name, JSON.stringify(found));
    await page.close();
  }
});
