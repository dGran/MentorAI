"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isDeepStrictEqual } = require("node:util");

const { loadRealSite, searchIn } = require("./buscador-sitio.js");
const { TOP_RESULTS, casesFor } = require("./buscador-consultas.js");

const site = loadRealSite();
const run = (query) => searchIn(site, query);
const resultsOf = (query) => {
  const { terms, ...results } = run(query);

  return results;
};
const sameResults = (query, reference) => isDeepStrictEqual(resultsOf(query), resultsOf(reference));

const CASES = casesFor(sameResults);

for (const { id, query, check, todo } of CASES) {
  test(`${id} «${query}»`, { todo }, () => {
    const results = run(query);

    assert.ok(check(results), `${id} «${query}»: ${JSON.stringify({ ...results, tutorials: results.tutorials.slice(0, TOP_RESULTS) })}`);
  });
}
