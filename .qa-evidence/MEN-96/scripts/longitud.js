"use strict";
const path = require("path");
const ROOT = process.argv[2];
const { construir } = require(path.join(ROOT, "scripts/generar-indice.js"));
const c = construir();
const indice = JSON.parse(c.slice(c.indexOf("{"), c.lastIndexOf("}") + 1));
const normalize = (t) => String(t).toLowerCase().normalize("NFD").replace(/ñ/g, "ñ").replace(/[̀-ͯ]/g, "");
const distintas = [];
for (const [slug, t] of Object.entries(indice)) {
  const n = normalize(t);
  if (n.length !== t.length) {
    let i = 0; while (i < t.length && normalize(t[i]) === n[i]) i++;
    distintas.push({ slug, original: t.length, normalizado: n.length, primerDesfase: i, contexto: JSON.stringify(t.slice(Math.max(0, i - 20), i + 10)) });
  }
}
console.log(JSON.stringify({ entradas: Object.keys(indice).length, conLongitudDistinta: distintas.length, distintas }, null, 1));
