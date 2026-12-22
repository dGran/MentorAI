"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES = path.join(__dirname, "..", "..", "assets", "js", "modules");
const MODULES_IN_PAGE_ORDER = ["storage.js", "quiz.js"];
const COURSE = "gherkin-bdd";
const KEY = `academia-quiz-${COURSE}`;

function storedResultOf(raw) {
  const entries = new Map([[KEY, raw]]);
  const sandbox = {
    console,
    localStorage: { getItem: (key) => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value), removeItem: (key) => entries.delete(key) },
    document: { readyState: "loading", addEventListener() {}, querySelector: () => null, getElementById: () => null },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of MODULES_IN_PAGE_ORDER) {
    vm.runInContext(fs.readFileSync(path.join(MODULES, file), "utf8"), sandbox, { filename: file });
  }

  return JSON.parse(JSON.stringify(sandbox.MentorAI.Quiz.resultOf(COURSE)));
}

test("a stored exam result with a numeric best score is read as it is", () => {
  assert.deepEqual(storedResultOf('{"passed":true,"bestScore":9,"attempts":2}'), { passed: true, bestScore: 9, attempts: 2 });
});

test("a stored exam result without a numeric best score reads as no result, so a new attempt starts clean", () => {
  assert.equal(storedResultOf('{"passed":false,"attempts":2}'), null);
  assert.equal(storedResultOf('{"passed":true,"bestScore":null,"attempts":3}'), null);
  assert.equal(storedResultOf('{"passed":true,"bestScore":"9","attempts":3}'), null);
});
