"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { fakeElement, openArticles, feedbackElements } = require("./articulos-pagina.js");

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

test("«Reintentar» asks for the index again and leaves the focus in the search field, since the button hides itself", () => {
  const elements = feedbackElements();
  let retries = 0;

  Catalog.wireFeedback(elements, { retry: () => (retries += 1) });
  elements.retry.click();

  assert.equal(retries, 1);
  assert.equal(elements.focused, elements.searchInput);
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
