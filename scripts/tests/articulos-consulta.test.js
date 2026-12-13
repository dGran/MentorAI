"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES = path.join(__dirname, "..", "..", "assets", "js", "modules");
const MODULES_IN_PAGE_ORDER = ["core.js", "ui-text.js", "catalog-card.js", "catalog-filters.js", "search.js", "search-engine.js"];
const INPUT_EVENT = "input";

const TUTORIALS = [
  { slug: "docker-compose", title: "Docker Compose", description: "", categories: [], tags: [], href: "tutorials/docker-compose.html", status: "published" },
  { slug: "regex", title: "Expresiones regulares", description: "", categories: [], tags: [], href: "tutorials/regex.html", status: "published" },
];

function fakeInput() {
  const listeners = [];

  return {
    value: "",
    addEventListener: (event, listener) => {
      if (event === INPUT_EVENT) listeners.push(listener);
    },
    dispatchEvent: (event) => listeners.forEach((listener) => listener(event)),
  };
}

function fakeCard(slug, title) {
  const classes = new Set();

  return {
    dataset: { slug, search: title.toLowerCase(), categories: "", level: "", minutes: "10", tags: "" },
    classList: { toggle: (name, isOn) => (isOn ? classes.add(name) : classes.delete(name)), has: (name) => classes.has(name) },
  };
}

function openArticles(search) {
  const input = fakeInput();
  const injectedScripts = [];
  const sandbox = {
    console,
    URLSearchParams,
    Event: class {
      constructor(type) {
        this.type = type;
      }
    },
    setTimeout: () => null,
    clearTimeout: () => {},
    location: { pathname: "/articulos.html", search },
    ACADEMIA_TUTORIALS: TUTORIALS,
    MENTORAI_COURSES: [],
    MENTORAI_PATHS: [],
    document: {
      getElementById: (id) => (id === "catalog-search" ? input : null),
      createElement: () => ({}),
      head: { appendChild: (script) => injectedScripts.push(script) },
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of MODULES_IN_PAGE_ORDER) {
    vm.runInContext(fs.readFileSync(path.join(MODULES, file), "utf8"), sandbox, { filename: file });
  }

  const cards = TUTORIALS.map((tutorial) => fakeCard(tutorial.slug, tutorial.title));
  const { CatalogFilters } = sandbox.MentorAI;

  CatalogFilters.setCards(cards, null);
  CatalogFilters.wireSearch();
  CatalogFilters.apply();

  const visible = cards.filter((card) => !card.classList.has("is-hidden")).map((card) => card.dataset.slug);

  return { input, visible, injectedScripts };
}

test("Artículos applies the query that arrives in the URL with ?q=", () => {
  const { input, visible } = openArticles("?q=docker");

  assert.equal(input.value, "docker");
  assert.deepEqual(visible, ["docker-compose"]);
});

test("a query of 3 characters or more in the URL also loads the content index", () => {
  const { injectedScripts } = openArticles("?q=docker");

  assert.deepEqual(
    injectedScripts.map((script) => script.src),
    ["./tutorials/search-index.js"]
  );
});

test("without ?q= Artículos shows everything and loads nothing", () => {
  const { input, visible, injectedScripts } = openArticles("");

  assert.equal(input.value, "");
  assert.deepEqual(visible, ["docker-compose", "regex"]);
  assert.equal(injectedScripts.length, 0);
});
