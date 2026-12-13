#!/usr/bin/env node
/* ============================================================
   MentorAI — Generador del índice de búsqueda full-text
   ------------------------------------------------------------
   Extrae el texto del cuerpo de cada tutorial y escribe
   tutorials/search-index.js, que asigna window.MENTORAI_SEARCH.

     node scripts/generar-indice.js            regenera el índice
     node scripts/generar-indice.js --comprobar   sale con 1 si está desfasado

   El índice NO se edita a mano: se regenera al tocar cualquier
   tutorial. `scripts/validar.js` comprueba que esté al día.

   Se indexa también el contenido de los bloques de código: buscar
   `hash_equals` o `X-Accel-Buffering` es justo lo que se hace cuando
   te topas con el problema en el trabajo.
   ============================================================ */

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DESTINO = path.join(ROOT, "tutorials", "search-index.js");

const CABECERA = `/* ============================================================
   Índice de búsqueda full-text — GENERADO, no editar a mano
   ------------------------------------------------------------
   Se regenera con: node scripts/generar-indice.js
   Cada clave es el slug de un tutorial; el valor, el texto de su
   cuerpo tal cual (mayúsculas y acentos, espacios colapsados). El
   navegador calcula la versión normalizada al cargarlo.
   Mismo patrón file:// que el resto: un .js que asigna a un global.
   ============================================================ */

window.MENTORAI_SEARCH = `;

const BOTON_DE_COPIAR = /<button class="copy-btn"[\s\S]*?<\/button>/g;
const ANCLA_DE_TITULO = /<a [^>]*class="anchor"[^>]*>[\s\S]*?<\/a>/g;
const TITULO_DEL_RESUMEN = /<h2 id="resumen"[\s\S]*?<\/h2>/g;
const CABECERA_DE_LO_QUE_TE_LLEVAS = /<div class="keypoints">\s*<h3>[\s\S]*?<\/h3>/g;
const ENTIDAD_HEXADECIMAL = /&#x([0-9a-f]+);/gi;
const ENTIDAD_DECIMAL = /&#([0-9]+);/g;
const BASE_HEXADECIMAL = 16;
const BASE_DECIMAL = 10;
const MAYOR_PUNTO_DE_CODIGO = 0x10ffff;

function caracterDelCodigo(codigo, base) {
  const puntoDeCodigo = parseInt(codigo, base);

  if (puntoDeCodigo > MAYOR_PUNTO_DE_CODIGO) return " ";

  return String.fromCodePoint(puntoDeCodigo);
}

function textoDelCuerpo(html) {
  const inicio = html.indexOf('<article class="prose">');
  const fin = html.indexOf("</article>", inicio);

  if (inicio === -1 || fin === -1) return "";

  return html
    .slice(inicio, fin)
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, " ")
    .replace(/<svg[\s\S]*?<\/svg>/g, " ")
    .replace(/<nav class="tutorial-nav"[\s\S]*?<\/nav>/g, " ")
    .replace(BOTON_DE_COPIAR, " ")
    .replace(ANCLA_DE_TITULO, " ")
    .replace(TITULO_DEL_RESUMEN, " ")
    .replace(CABECERA_DE_LO_QUE_TE_LLEVAS, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(ENTIDAD_HEXADECIMAL, (entidad, codigo) => caracterDelCodigo(codigo, BASE_HEXADECIMAL))
    .replace(ENTIDAD_DECIMAL, (entidad, codigo) => caracterDelCodigo(codigo, BASE_DECIMAL))
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&[a-z]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .normalize("NFC");
}

function construir() {
  const indice = {};

  const ficheros = fs
    .readdirSync(path.join(ROOT, "tutorials"))
    .filter((f) => f.endsWith(".html") && !f.startsWith("_"))
    .sort();

  for (const fichero of ficheros) {
    const slug = fichero.replace(/\.html$/, "");
    const texto = textoDelCuerpo(fs.readFileSync(path.join(ROOT, "tutorials", fichero), "utf8"));

    if (texto === "") {
      console.warn(`  aviso: ${fichero} no tiene <article class="prose">, se queda fuera`);
      continue;
    }

    indice[slug] = texto;
  }

  return CABECERA + JSON.stringify(indice) + ";\n";
}

function ejecutar() {
  const contenido = construir();
  const isSoloComprobacion = process.argv.includes("--comprobar");
  const actual = fs.existsSync(DESTINO) ? fs.readFileSync(DESTINO, "utf8") : "";

  if (isSoloComprobacion) {
    if (actual === contenido) {
      console.log("El índice de búsqueda está al día.");
      process.exit(0);
    }

    console.error("El índice de búsqueda está desfasado. Ejecuta: node scripts/generar-indice.js");
    process.exit(1);
  }

  fs.writeFileSync(DESTINO, contenido);

  const entradas = Object.keys(JSON.parse(contenido.slice(CABECERA.length, -2))).length;
  const tamano = (Buffer.byteLength(contenido) / 1024).toFixed(0);

  console.log(`Índice escrito: ${entradas} tutoriales, ${tamano} KB en tutorials/search-index.js`);
}

module.exports = { textoDelCuerpo, construir };

if (require.main === module) ejecutar();
