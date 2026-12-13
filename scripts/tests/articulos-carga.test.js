"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { INPUT_EVENT, INDEX_FOR_PREFETCH, openArticles } = require("./articulos-pagina.js");

const { MentorAI: PAGE } = openArticles("");
const { CARGANDO, FALLIDO, LISTO } = PAGE.Search.ESTADOS_DE_CARGA;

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
