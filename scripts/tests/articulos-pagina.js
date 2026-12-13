"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES = path.join(__dirname, "..", "..", "assets", "js", "modules");
const MODULES_IN_PAGE_ORDER = ["core.js", "ui-text.js", "catalog-card.js", "catalog-filters.js", "catalog.js", "search.js", "search-engine.js"];
const INPUT_EVENT = "input";
const CLICK_EVENT = "click";
const INDEX_FOR_PREFETCH = { rabbitmq: "Con prefetch el consumidor no se lleva mas mensajes de los que puede procesar." };

const TUTORIALS = [
  { slug: "rabbitmq", title: "RabbitMQ", description: "Colas de mensajes", categories: ["mensajeria"], tags: [], level: "Intermedio", minutes: 20, href: "tutorials/rabbitmq.html", status: "published" },
  { slug: "regex", title: "Expresiones regulares", description: "Patrones de texto", categories: ["herramientas"], tags: [], level: "Intermedio", minutes: 12, href: "tutorials/regex.html", status: "published" },
];

function fakeElement() {
  const listeners = {};

  return {
    value: "",
    hidden: false,
    textContent: "",
    addEventListener: (event, listener) => {
      listeners[event] = [...(listeners[event] ?? []), listener];
    },
    dispatchEvent: (event) => (listeners[event.type] ?? []).forEach((listener) => listener(event)),
    click() {
      this.dispatchEvent({ type: CLICK_EVENT });
    },
  };
}

function fakeCard(tutorial, searchText) {
  const classes = new Set();

  return {
    dataset: { slug: tutorial.slug, search: searchText(tutorial), categories: tutorial.categories.join(" "), level: tutorial.level, minutes: String(tutorial.minutes), tags: "" },
    classList: { toggle: (name, isOn) => (isOn ? classes.add(name) : classes.delete(name)), has: (name) => classes.has(name) },
  };
}

function openArticles(search) {
  const input = fakeElement();
  const injectedScripts = [];
  const timers = [];
  const sandbox = {
    console,
    URLSearchParams,
    Event: class {
      constructor(type) {
        this.type = type;
      }
    },
    setTimeout: (callback) => timers.push(callback),
    clearTimeout: () => {},
    location: { pathname: "/articulos.html", search },
    ACADEMIA_TUTORIALS: TUTORIALS,
    MENTORAI_COURSES: [],
    MENTORAI_PATHS: [],
    document: {
      getElementById: (id) => (id === "catalog-search" ? input : null),
      createElement: () => ({ remove: () => {} }),
      head: { appendChild: (script) => injectedScripts.push(script) },
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of MODULES_IN_PAGE_ORDER) {
    vm.runInContext(fs.readFileSync(path.join(MODULES, file), "utf8"), sandbox, { filename: file });
  }

  const { CatalogFilters, CatalogCard } = sandbox.MentorAI;
  const summaries = [];
  const cards = TUTORIALS.map((tutorial) => fakeCard(tutorial, CatalogCard.searchText));

  CatalogFilters.setCards(cards, (summary) => summaries.push(summary));
  CatalogFilters.wireSearch();
  CatalogFilters.apply();

  const settle = () => new Promise((resolve) => setImmediate(resolve));
  const lastSummary = () => summaries.at(-1);

  return { sandbox, input, injectedScripts, timers, settle, lastSummary, MentorAI: sandbox.MentorAI };
}

function feedbackElements() {
  const names = ["status", "statusText", "retry", "empty", "emptyText", "searchEverywhere", "searchInput", "filterCount"];
  const elements = Object.fromEntries(names.map((name) => [name, fakeElement()]));

  elements.searchInput.focus = () => {
    elements.focused = elements.searchInput;
  };

  return elements;
}


module.exports = { INPUT_EVENT, CLICK_EVENT, INDEX_FOR_PREFETCH, fakeElement, openArticles, feedbackElements };
