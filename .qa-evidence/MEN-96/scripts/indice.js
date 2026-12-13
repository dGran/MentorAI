"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = process.argv[2];
const { construir } = require(path.join(ROOT, "scripts/generar-indice.js"));
const contenido = construir();
const json = contenido.slice(contenido.indexOf("{"), contenido.lastIndexOf("}") + 1);
const indice = JSON.parse(json);
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "tutorials/manifest.js"), "utf8"), sandbox);
const tutorials = sandbox.window.ACADEMIA_TUTORIALS;
const publicados = tutorials.filter((t) => t.status !== "soon");
const faltan = publicados.filter((t) => !(t.slug in indice)).map((t) => t.slug);
const textos = Object.values(indice);
const cuenta = (re) => textos.filter((t) => re.test(t)).length;
const ocurrencias = (re) => textos.reduce((n, t) => n + (t.match(re) || []).length, 0);
const out = {
  bytes: Buffer.byteLength(contenido),
  entradas: Object.keys(indice).length,
  publicados: publicados.length,
  publicadosQueFaltan: faltan,
  entradasConPalabraCopiar_mayus: cuenta(/\bCopiar\b/),
  ocurrenciasLoQueTeLlevas: ocurrencias(/Lo que te llevas/gi),
  entradasCon8592: cuenta(/8592|x2190/i),
  entradasConEntidadNumericaCruda: cuenta(/&#x?[0-9a-f]+;/i),
  entradasConFlechaIzq: cuenta(/←/),
  entradasConEnye: cuenta(/ñ/),
  entradasConAcentos: cuenta(/[áéíóú]/),
  entradasConMayusculas: cuenta(/[A-Z]/),
  esNFC: textos.every((t) => t === t.normalize("NFC")),
};
console.log(JSON.stringify(out, null, 1));
