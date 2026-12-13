"use strict";
const path = require("path");
const { construir } = require(path.join(process.argv[2], "scripts/generar-indice.js"));
const q = process.argv[3];
const c = construir();
const indice = JSON.parse(c.slice(c.indexOf("{"), c.lastIndexOf("}") + 1));
const normalize = (t) => String(t).toLowerCase().normalize("NFD").replace(/ñ/g, "ñ").replace(/[̀-ͯ]/g, "");
for (const [slug, t] of Object.entries(indice)) {
  const i = normalize(t).indexOf(q);
  if (i >= 0 && !/[áéíóúñÁÉÍÓÚÑ]/.test(t.slice(Math.max(0, i - 80), i + q.length + 80))) console.log(slug, "|", JSON.stringify(t.slice(Math.max(0, i - 40), i + q.length + 40)));
}
