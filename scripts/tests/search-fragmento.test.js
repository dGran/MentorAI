"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES = path.join(__dirname, "..", "..", "assets", "js", "modules");
const UI_TEXT_SOURCE = fs.readFileSync(path.join(MODULES, "ui-text.js"), "utf8");
const SEARCH_SOURCE = fs.readFileSync(path.join(MODULES, "search.js"), "utf8");
const ENGINE_SOURCE = fs.readFileSync(path.join(MODULES, "search-engine.js"), "utf8");

const CONTEXT_CHARACTERS = 70;
const FILLER_WORD = "relleno ";

function loadSearchModule(index) {
  const sandbox = { console, document: {}, location: { pathname: "/index.html" } };
  sandbox.window = sandbox;

  if (index) sandbox.MENTORAI_SEARCH = index;

  vm.createContext(sandbox);
  vm.runInContext(UI_TEXT_SOURCE, sandbox);
  vm.runInContext(SEARCH_SOURCE, sandbox);
  vm.runInContext(ENGINE_SOURCE, sandbox);

  return sandbox.MentorAI;
}

function loadSearch(index) {
  const MentorAI = loadSearchModule(index);

  return { fragmentFor: (slug, query) => MentorAI.Search.fragmento(slug, MentorAI.SearchEngine.search(query)) };
}

const filler = (words) => FILLER_WORD.repeat(words).trim();

test("without an index there is no fragment", () => {
  assert.equal(loadSearch(null).fragmentFor("opcache", "precarga"), "");
});

test("the fragment is asked with the search of the engine, never with loose terms", () => {
  const { Search } = loadSearchModule({ opcache: "activa la precarga" });

  assert.throws(() => Search.fragmento("opcache", ["precarga"]), { name: "TypeError" });
});

test("a slug without indexed text has no fragment", () => {
  assert.equal(loadSearch({ otro: "texto" }).fragmentFor("opcache", "precarga"), "");
});

test("a query that does not appear has no fragment", () => {
  assert.equal(loadSearch({ opcache: "la cache de opcodes" }).fragmentFor("opcache", "precarga"), "");
});

test("a short text is shown whole with the match marked and no ellipsis", () => {
  const search = loadSearch({ opcache: "activa la precarga en produccion" });

  assert.equal(
    search.fragmentFor("opcache", "precarga"),
    "activa la <mark>precarga</mark> en produccion"
  );
});

test("a match deep inside a long text is cut at spaces with ellipsis on both sides", () => {
  const body = `${filler(30)} activa la precarga en produccion ${filler(30)}`;
  const fragment = loadSearch({ opcache: body }).fragmentFor("opcache", "precarga");

  assert.ok(fragment.startsWith("…relleno"), fragment);
  assert.ok(fragment.endsWith("relleno…"), fragment);
  assert.ok(fragment.includes("activa la <mark>precarga</mark> en produccion"), fragment);
  assert.ok(fragment.length < body.length);
});

test("a match at the start has no leading ellipsis", () => {
  const body = `precarga al arrancar ${filler(30)}`;
  const fragment = loadSearch({ opcache: body }).fragmentFor("opcache", "precarga");

  assert.ok(fragment.startsWith("<mark>precarga</mark>"), fragment);
  assert.ok(fragment.endsWith("…"), fragment);
});

test("the fragment keeps no more than the context around the match", () => {
  const body = `${filler(30)} precarga ${filler(30)}`;
  const fragment = loadSearch({ opcache: body }).fragmentFor("opcache", "precarga");
  const visibleText = fragment.replace(/<\/?mark>/g, "").replace(/…/g, "");

  assert.ok(visibleText.length <= 2 * CONTEXT_CHARACTERS + "precarga".length, visibleText);
});

test("indexed text is escaped as HTML around the mark", () => {
  const search = loadSearch({ php: "usa <?php y la precarga & mas" });

  assert.equal(
    search.fragmentFor("php", "precarga"),
    "usa &lt;?php y la <mark>precarga</mark> &amp; mas"
  );
});

test("an indexed text with case and accents is found by its normalized terms", () => {
  const { Search, searchTerm } = loadSearchModule({ seguridad: "Configura la Autenticación con JWT" });
  const isFound = (term) => Search.coincidencias(Search.cuerpo(), searchTerm(term)).has("seguridad");

  assert.equal(isFound("autenticacion") && isFound("jwt"), true);
});

test("the fragment shows the original case and accents around the mark", () => {
  const search = loadSearch({ seguridad: "Configura la Autenticación en producción" });

  assert.equal(
    search.fragmentFor("seguridad", "autenticacion"),
    "Configura la <mark>Autenticación</mark> en producción"
  );
});

test("a text whose length changes when normalized still marks the right word", () => {
  const search = loadSearch({ cafe: "un cafe\u0301 con la precarga activa" });

  assert.equal(search.fragmentFor("cafe", "precarga"), "un cafe con la <mark>precarga</mark> activa");
});
