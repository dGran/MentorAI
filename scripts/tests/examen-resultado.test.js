"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES = path.join(__dirname, "..", "..", "assets", "js", "modules");
const MODULES_IN_PAGE_ORDER = ["storage.js", "quiz.js"];

function quizModule() {
  const sandbox = {
    console,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { readyState: "loading", addEventListener() {}, querySelector: () => null, getElementById: () => null },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of MODULES_IN_PAGE_ORDER) {
    vm.runInContext(fs.readFileSync(path.join(MODULES, file), "utf8"), sandbox, { filename: file });
  }

  return sandbox.MentorAI.Quiz;
}

const mergedResult = (previous, passed, score) => JSON.parse(JSON.stringify(quizModule().mergedResult(previous, passed, score)));

test("the first attempt starts from nothing", () => {
  assert.deepEqual(mergedResult(null, false, 4), { passed: false, bestScore: 4, attempts: 1 });
});

test("a later attempt keeps the best score, the pass and counts the attempt", () => {
  assert.deepEqual(mergedResult({ passed: true, bestScore: 9, attempts: 2 }, false, 3), { passed: true, bestScore: 9, attempts: 3 });
});

test("a stored result without a numeric best score keeps its pass and attempts, and never saves a broken score", () => {
  assert.deepEqual(mergedResult({ passed: true, attempts: 3 }, false, 3), { passed: true, bestScore: 3, attempts: 4 });
  assert.deepEqual(mergedResult({ passed: false, bestScore: null, attempts: 2 }, true, 8), { passed: true, bestScore: 8, attempts: 3 });
  assert.deepEqual(mergedResult({ passed: "yes", bestScore: "9" }, false, 5), { passed: false, bestScore: 5, attempts: 1 });
});
