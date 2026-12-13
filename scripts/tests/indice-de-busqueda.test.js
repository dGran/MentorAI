"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const { textoDelCuerpo } = require("../generar-indice.js");

const ROOT = path.join(__dirname, "..", "..");
const DATA_IN_PAGE_ORDER = ["tutorials/manifest.js", "tutorials/courses.js", "tutorials/paths.js", "tutorials/search-index.js"];
const MODULES_IN_PAGE_ORDER = ["ui-text.js", "search.js", "search-engine.js"].map((file) => `assets/js/modules/${file}`);

const MAXIMUM_RESULTS_FOR_COPY = 50;
const MAXIMUM_RESULTS_FOR_SUMMARY = 100;
const LEFT_ARROW = "←";

const article = (body) => `<main><p>fuera</p><article class="prose">${body}</article></main>`;

const COPY_BUTTON = `<button class="copy-btn">
  <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13"/></svg>
  <span class="copy-btn__label">Copiar</span>
</button>`;

const SUMMARY_HEADING = `<h2 id="resumen">
  Resumen
  <a href="#resumen" class="anchor" aria-hidden="true">#</a>
</h2>`;

const KEYPOINTS = `<div class="keypoints">
  <h3>
    <svg width="22" height="22" viewBox="0 0 24 24"><path d="M9 11l3 3L22 4"/></svg>
    Lo que te llevas
  </h3>
  <ul><li>Un contenedor por proceso</li></ul>
</div>`;

function loadSite() {
  const sandbox = { console, location: { pathname: "/index.html" }, document: {} };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of [...DATA_IN_PAGE_ORDER, ...MODULES_IN_PAGE_ORDER]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), sandbox, { filename: file });
  }

  return sandbox;
}

const site = loadSite();
const MentorAI = site.MentorAI;

function searchSite(query) {
  const found = MentorAI.SearchEngine.find(MentorAI.searchTerms(query));

  return {
    paths: Array.from(found.paths, (item) => item.slug),
    courses: Array.from(found.courses, (item) => item.slug),
    tutorials: Array.from([...found.inMetadata, ...found.inContent], (item) => item.slug),
  };
}

test("the copy button label is not indexed but the code it copies is", () => {
  const text = textoDelCuerpo(article(`<div class="code-block">${COPY_BUTTON}<pre><code>docker compose up</code></pre></div>`));

  assert.ok(!MentorAI.normalize(text).includes("copiar"), text);
  assert.ok(text.includes("docker compose up"), text);
});

test("heading anchors are not indexed but the heading is", () => {
  const text = textoDelCuerpo(article('<h2 id="yaml">El fichero YAML <a href="#yaml" class="anchor" aria-hidden="true">#</a></h2>'));

  assert.equal(text, "El fichero YAML");
});

test("the fixed summary heading and the keypoints title are not indexed but the keypoints are", () => {
  const text = textoDelCuerpo(article(`<p>Cuerpo de la lección.</p>${SUMMARY_HEADING}${KEYPOINTS}`));

  assert.equal(text, "Cuerpo de la lección. Un contenedor por proceso");
});

test("decimal and hexadecimal numeric entities are decoded", () => {
  assert.equal(textoDelCuerpo(article("<p>volver &#8592; y &#x2190; atrás</p>")), `volver ${LEFT_ARROW} y ${LEFT_ARROW} atrás`);
});

test("a numeric entity beyond the last unicode code point becomes a space instead of breaking the generator", () => {
  assert.equal(textoDelCuerpo(article("<p>antes &#99999999; despues &#x110000; fin</p>")), "antes despues fin");
});

test("an escaped ampersand before a numeric entity stays literal", () => {
  assert.equal(textoDelCuerpo(article("<code>&amp;#8592;</code>")), "&#8592;");
});

test("named entities are decoded as before", () => {
  assert.equal(textoDelCuerpo(article("<code>&lt;?php if ($a &gt; 1 &amp;&amp; $b) {}</code>&nbsp;fin")), "<?php if ($a > 1 && $b) {} fin");
});

test("the indexed text keeps its case and accents", () => {
  assert.equal(textoDelCuerpo(article("<p>La <strong>Autenticación</strong> en PHP cada Año</p>")), "La Autenticación en PHP cada Año");
});

test("the indexed text is composed so each character normalizes to one character", () => {
  assert.equal(textoDelCuerpo(article("<p>An\u0303o y cafe\u0301</p>")), "Año y café");
});

test("only the article body is indexed and whitespace is collapsed", () => {
  assert.equal(textoDelCuerpo(article("<p>uno\n\n   dos</p>")), "uno dos");
  assert.equal(textoDelCuerpo("<main><p>sin articulo</p></main>"), "");
});

test("normalizing keeps the ñ and drops every other accent and the case", () => {
  assert.equal(MentorAI.normalize("AÑO Ñandú"), "año ñandu");
  assert.equal(MentorAI.normalize("AUTENTICACIÓN"), "autenticacion");
  assert.equal(MentorAI.normalize("an\u0303o"), "año");
});

test("every character of the real index normalizes to a single character, so positions match", () => {
  const characters = new Set(Object.values(site.MENTORAI_SEARCH).join(""));
  const changingLength = [...characters].filter((character) => MentorAI.normalize(character).length !== character.length);

  assert.deepEqual(changingLength, []);
});

test("every published tutorial is in the real index", () => {
  const published = Array.from(site.ACADEMIA_TUTORIALS).filter((tutorial) => tutorial.status !== "soon").map((tutorial) => tutorial.slug);
  const missing = published.filter((slug) => typeof site.MENTORAI_SEARCH[slug] !== "string");

  assert.deepEqual(missing, []);
});

test("searching copiar only finds lessons that talk about copying", () => {
  const found = searchSite("copiar").tutorials.length;

  assert.ok(found < MAXIMUM_RESULTS_FOR_COPY, `${found} results`);
});

test("searching resumen does not find every lesson", () => {
  const found = searchSite("resumen").tutorials.length;

  assert.ok(found < MAXIMUM_RESULTS_FOR_SUMMARY, `${found} results`);
});

test("searching the code of an encoded entity finds nothing", () => {
  assert.deepEqual(searchSite("8592").tutorials, []);
});

test("searching año does not find anomalías", () => {
  assert.ok(!searchSite("año").tutorials.includes("bd-anomalias-en-dos-terminales"));
});

test("autenticación finds the same with or without accents and case", () => {
  const expected = searchSite("autenticación");

  assert.ok(expected.tutorials.includes("autenticacion"));
  assert.deepEqual(searchSite("AUTENTICACION"), expected);
  assert.deepEqual(searchSite("autenticacion"), expected);
});

test("the fragment of a real result shows the accents of the lesson", () => {
  const fragment = MentorAI.Search.fragmento("autenticacion", MentorAI.searchTerms("autenticacion"));

  assert.match(fragment, /<mark>[Aa]utenticación<\/mark>/);
});
