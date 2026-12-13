"use strict";
const path = require("path");
const ROOT = process.argv[2];
const re = new RegExp(process.argv[3], "g");
const { construir } = require(path.join(ROOT, "scripts/generar-indice.js"));
const c = construir();
const indice = JSON.parse(c.slice(c.indexOf("{"), c.lastIndexOf("}") + 1));
for (const [slug, t] of Object.entries(indice)) {
  for (const m of t.matchAll(re)) console.log(slug, "|", t.slice(Math.max(0, m.index - 60), m.index + 60).replace(/\s+/g, " "));
}
