"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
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

const { MentorAI: PAGE } = openArticles("");
const { Catalog } = PAGE;
const { CARGANDO, FALLIDO, LISTO } = PAGE.Search.ESTADOS_DE_CARGA;

test("no matches and no filters: says there are no articles for that search and offers to search everywhere", () => {
  const feedback = Catalog.feedbackFor({ hasTerms: true, hasActiveFilters: false, visibleCount: 0, loaderState: LISTO });

  assert.equal(feedback.empty, Catalog.FEEDBACK.NO_MATCH_FOR_QUERY);
  assert.equal(feedback.status, null);
});

test("no matches with filters active: keeps proposing to remove them, with or without a query", () => {
  for (const hasTerms of [true, false]) {
    const feedback = Catalog.feedbackFor({ hasTerms, hasActiveFilters: true, visibleCount: 0, loaderState: LISTO });

    assert.equal(feedback.empty, Catalog.FEEDBACK.NO_MATCH_FOR_FILTERS);
  }
});

test("while the index loads it says it is searching the content and never shows the empty state", () => {
  const feedback = Catalog.feedbackFor({ hasTerms: true, hasActiveFilters: false, visibleCount: 0, loaderState: CARGANDO });

  assert.equal(feedback.status, Catalog.FEEDBACK.LOADING);
  assert.equal(feedback.empty, null);
});

test("if the index fails it warns with a retry", () => {
  const feedback = Catalog.feedbackFor({ hasTerms: true, hasActiveFilters: false, visibleCount: 3, loaderState: FALLIDO });

  assert.equal(feedback.status, Catalog.FEEDBACK.FAILED);
  assert.equal(feedback.empty, null);
});

test("with no cards and a failed index it only warns and offers the retry, since the content was not searched", () => {
  for (const hasActiveFilters of [false, true]) {
    const feedback = Catalog.feedbackFor({ hasTerms: true, hasActiveFilters, visibleCount: 0, loaderState: FALLIDO });

    assert.equal(feedback.status, Catalog.FEEDBACK.FAILED);
    assert.equal(feedback.empty, null);
  }
});

test("with visible cards and the index ready there is nothing to say", () => {
  assert.deepEqual({ ...Catalog.feedbackFor({ hasTerms: true, hasActiveFilters: false, visibleCount: 2, loaderState: LISTO }) }, { status: null, empty: null });
});

function feedbackElements() {
  const names = ["status", "statusText", "retry", "empty", "emptyText", "searchEverywhere", "searchInput", "filterCount"];
  const elements = Object.fromEntries(names.map((name) => [name, fakeElement()]));

  elements.searchInput.focus = () => {
    elements.focused = elements.searchInput;
  };

  return elements;
}

test("the painted empty state names the query and the button reads «Buscar “<consulta>” en todo MentorAI»", () => {
  const elements = feedbackElements();

  Catalog.paintFeedback(elements, { query: "tdd", hasTerms: true, hasActiveFilters: false, visibleCount: 0, loaderState: LISTO });

  assert.equal(elements.empty.hidden, false);
  assert.match(elements.emptyText.textContent, /No hay artículos para «tdd»/);
  assert.equal(elements.searchEverywhere.hidden, false);
  assert.equal(elements.searchEverywhere.textContent, "Buscar “tdd” en todo MentorAI");
  assert.equal(elements.status.hidden, true);
});

test("the painted empty state with filters has no button to search everywhere", () => {
  const elements = feedbackElements();

  Catalog.paintFeedback(elements, { query: "tdd", hasTerms: true, hasActiveFilters: true, visibleCount: 0, loaderState: LISTO });

  assert.equal(elements.emptyText.textContent, "No hay artículos que coincidan con los filtros. Prueba a quitar alguno.");
  assert.equal(elements.searchEverywhere.hidden, true);
});

test("the painted loading and failed states", () => {
  const elements = feedbackElements();

  Catalog.paintFeedback(elements, { query: "prefetch", hasTerms: true, hasActiveFilters: false, visibleCount: 0, loaderState: CARGANDO });

  assert.equal(elements.status.hidden, false);
  assert.equal(elements.statusText.textContent, "Buscando dentro del contenido…");
  assert.equal(elements.retry.hidden, true);
  assert.equal(elements.empty.hidden, true);

  Catalog.paintFeedback(elements, { query: "prefetch", hasTerms: true, hasActiveFilters: false, visibleCount: 0, loaderState: FALLIDO });

  assert.equal(elements.status.hidden, false);
  assert.match(elements.statusText.textContent, /No se pudo buscar dentro del contenido/);
  assert.equal(elements.retry.hidden, false);
  assert.equal(elements.retry.textContent, "Reintentar");
});

test("«Buscar en todo MentorAI» opens the palette with the query and returns the focus to the button", () => {
  const elements = feedbackElements();
  const opened = [];

  PAGE.SearchPalette = { open: (options) => opened.push(options) };
  Catalog.wireFeedback(elements, { retry: () => {} });
  Catalog.paintFeedback(elements, { query: "tdd", hasTerms: true, hasActiveFilters: false, visibleCount: 0, loaderState: LISTO });
  elements.searchEverywhere.click();

  assert.equal(opened.length, 1);
  assert.equal(opened[0].query, "tdd");
  assert.equal(opened[0].returnFocusTo, elements.searchEverywhere);
});

test("typing 3 or more letters reports the index as loading until it arrives, then as ready", async () => {
  const { input, injectedScripts, settle, lastSummary, sandbox } = openArticles("");

  input.value = "prefetch";
  input.dispatchEvent({ type: INPUT_EVENT });

  assert.equal(lastSummary().loaderState, CARGANDO);
  assert.equal(lastSummary().visibleCount, 0);
  assert.equal(lastSummary().query, "prefetch");

  sandbox.MENTORAI_SEARCH = INDEX_FOR_PREFETCH;
  injectedScripts[0].onload();
  await settle();

  assert.equal(lastSummary().loaderState, LISTO);
  assert.equal(lastSummary().visibleCount, 1);
});

test("an index that fails to load is reported as failed, and retrying loads it again", async () => {
  const { input, injectedScripts, settle, lastSummary, MentorAI, sandbox } = openArticles("");

  input.value = "prefetch";
  input.dispatchEvent({ type: INPUT_EVENT });
  injectedScripts[0].onerror();
  await settle();

  assert.equal(lastSummary().loaderState, FALLIDO);

  MentorAI.CatalogFilters.retrySearch();

  assert.equal(lastSummary().loaderState, CARGANDO);
  assert.equal(injectedScripts.length, 2);

  sandbox.MENTORAI_SEARCH = INDEX_FOR_PREFETCH;
  injectedScripts[1].onload();
  await settle();

  assert.equal(lastSummary().loaderState, LISTO);
  assert.equal(lastSummary().visibleCount, 1);
});

test("an index that takes longer than the deadline is reported as failed", () => {
  const { input, timers, lastSummary } = openArticles("");

  input.value = "prefetch";
  input.dispatchEvent({ type: INPUT_EVENT });
  timers.forEach((expire) => expire());

  assert.equal(lastSummary().loaderState, FALLIDO);
});

test("a category, level, duration or tag filter counts as an active filter; none does not", () => {
  const { MentorAI, lastSummary } = openArticles("");

  assert.equal(lastSummary().hasActiveFilters, false);

  MentorAI.CatalogFilters.selectCategory("mensajeria");
  MentorAI.CatalogFilters.apply();

  assert.equal(lastSummary().hasActiveFilters, true);
});

test("«Reintentar» asks for the index again and leaves the focus in the search field, since the button hides itself", () => {
  const elements = feedbackElements();
  let retries = 0;

  Catalog.wireFeedback(elements, { retry: () => (retries += 1) });
  elements.retry.click();

  assert.equal(retries, 1);
  assert.equal(elements.focused, elements.searchInput);
});

test("«Reintentar» repaints at once when the index already arrived through the palette", async () => {
  const { input, injectedScripts, settle, lastSummary, MentorAI, sandbox } = openArticles("");

  input.value = "prefetch";
  input.dispatchEvent({ type: INPUT_EVENT });
  injectedScripts[0].onerror();
  await settle();
  sandbox.MENTORAI_SEARCH = INDEX_FOR_PREFETCH;
  MentorAI.CatalogFilters.retrySearch();

  assert.equal(lastSummary().loaderState, LISTO);
  assert.equal(lastSummary().visibleCount, 1);
});

test("the summary counts the active filters", () => {
  const { MentorAI, lastSummary } = openArticles("");

  assert.equal(lastSummary().activeFilterCount, 0);

  MentorAI.CatalogFilters.selectCategory("mensajeria");
  MentorAI.CatalogFilters.apply();

  assert.equal(lastSummary().activeFilterCount, 1);
});

test("«Filtrar» shows how many filters are active, since the chips are not on the page below 560 px", () => {
  const elements = { ...feedbackElements(), filterCount: fakeElement() };
  const summary = { query: "", hasTerms: false, hasActiveFilters: true, visibleCount: 4, loaderState: LISTO };

  Catalog.paintFeedback(elements, { ...summary, activeFilterCount: 2 });

  assert.equal(elements.filterCount.hidden, false);
  assert.equal(elements.filterCount.textContent, "2");

  Catalog.paintFeedback(elements, { ...summary, hasActiveFilters: false, activeFilterCount: 0 });

  assert.equal(elements.filterCount.hidden, true);
});

test("starring an article updates the «Guardados» count in every chip row, the drawer's included", () => {
  const { MentorAI, sandbox } = openArticles("");
  const countIn = () => ({ textContent: "0" });
  const rows = [countIn(), countIn()];
  const containers = rows.map((count) => ({ querySelectorAll: () => [], querySelector: () => count }));
  const star = fakeElement();

  star.dataset = { bookmarkSlug: "rabbitmq" };
  star.classList = { toggle: () => {} };
  sandbox.document.querySelectorAll = () => [star];
  MentorAI.Bookmarks = { toggle: () => true, count: () => 1, has: () => false };
  containers.forEach((container) => MentorAI.CatalogFilters.wireChips(container));
  MentorAI.CatalogFilters.wireBookmarks(containers[0]);
  star.dispatchEvent({ type: CLICK_EVENT, preventDefault: () => {}, stopPropagation: () => {} });

  assert.deepEqual(rows.map((count) => count.textContent), ["1", "1"]);
});
