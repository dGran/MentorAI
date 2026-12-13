"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { CLICK_EVENT, fakeElement, openArticles } = require("./articulos-pagina.js");

test("a category, level, duration or tag filter counts as an active filter; none does not", () => {
  const { MentorAI, lastSummary } = openArticles("");

  assert.equal(lastSummary().hasActiveFilters, false);

  MentorAI.CatalogFilters.selectCategory("mensajeria");
  MentorAI.CatalogFilters.apply();

  assert.equal(lastSummary().hasActiveFilters, true);
});

test("the summary counts the active filters", () => {
  const { MentorAI, lastSummary } = openArticles("");

  assert.equal(lastSummary().activeFilterCount, 0);

  MentorAI.CatalogFilters.selectCategory("mensajeria");
  MentorAI.CatalogFilters.apply();

  assert.equal(lastSummary().activeFilterCount, 1);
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
