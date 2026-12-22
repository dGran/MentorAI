"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..", "..");
const MODULES_IN_PAGE_ORDER = ["storage.js", "ui-text.js", "ui-icons.js", "paths.js", "home.js"].map((file) => path.join(ROOT, "assets", "js", "modules", file));
const LEARNER_ACTIVITY_ATTRIBUTE = "data-learner-activity";
const INLINE_SCRIPTS = /<script>([\s\S]*?)<\/script>/g;

const inlineActivityScript = () =>
  [...fs.readFileSync(path.join(ROOT, "index.html"), "utf8").matchAll(INLINE_SCRIPTS)]
    .map((match) => match[1])
    .find((source) => source.includes(LEARNER_ACTIVITY_ATTRIBUTE));

function fakeRootElement() {
  const attributes = new Set();

  return {
    setAttribute: (name) => attributes.add(name),
    toggleAttribute: (name, isOn) => (isOn ? attributes.add(name) : attributes.delete(name)),
    hasAttribute: (name) => attributes.has(name),
  };
}

function fakeStorage(rawEntries, { isBroken = false } = {}) {
  return {
    getItem(key) {
      if (isBroken) throw new Error("SecurityError");

      return rawEntries[key] ?? null;
    },
    setItem() {},
  };
}

function sandboxWith(rawEntries, options) {
  const root = fakeRootElement();
  const elements = {};
  const sandbox = {
    console,
    ACADEMIA_TUTORIALS: [],
    MENTORAI_COURSES: [],
    MENTORAI_PATHS: [],
    localStorage: fakeStorage(rawEntries, options),
    document: {
      documentElement: root,
      getElementById: (id) => (elements[id] ??= { hidden: true, innerHTML: "" }),
      querySelector: () => null,
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  return { sandbox, root };
}

function markFromInlineScript(rawEntries, options) {
  const { sandbox, root } = sandboxWith(rawEntries, options);

  vm.runInContext(inlineActivityScript(), sandbox);

  return root.hasAttribute(LEARNER_ACTIVITY_ATTRIBUTE);
}

function markFromHome(rawEntries, options) {
  const { sandbox, root } = sandboxWith(rawEntries, options);

  for (const file of MODULES_IN_PAGE_ORDER) {
    vm.runInContext(fs.readFileSync(file, "utf8"), sandbox, { filename: file });
  }

  sandbox.MentorAI.Home.render();

  return root.hasAttribute(LEARNER_ACTIVITY_ATTRIBUTE);
}

const STATES = [
  { name: "nothing stored", entries: {}, hasActivity: false },
  { name: "an empty progress list", entries: { "academia-progress": "[]" }, hasActivity: false },
  { name: "a lesson done", entries: { "academia-progress": '["git-ramas"]' }, hasActivity: true },
  { name: "an empty reading map", entries: { "academia-reading": "{}" }, hasActivity: false },
  { name: "a reading in progress", entries: { "academia-reading": '{"tdd-ciclo":{"percent":40,"updatedAt":1}}' }, hasActivity: true },
  { name: "a corrupted progress list", entries: { "academia-progress": "[\"git" }, hasActivity: false },
  { name: "a progress that is not a list", entries: { "academia-progress": '{"git-ramas":true}' }, hasActivity: false },
  { name: "a reading stored as null", entries: { "academia-reading": "null" }, hasActivity: false },
  { name: "a reading stored as text", entries: { "academia-reading": '"tdd-ciclo"' }, hasActivity: false },
  { name: "a corrupted progress next to a reading", entries: { "academia-progress": "{", "academia-reading": '{"tdd-ciclo":{"percent":40}}' }, hasActivity: true },
  { name: "a reading stored as a list", entries: { "academia-reading": '["tdd-ciclo"]' }, hasActivity: false },
  { name: "a reading stored as a list of entries", entries: { "academia-reading": '[{"percent":40,"updatedAt":1}]' }, hasActivity: false },
  { name: "a reading map with only malformed entries", entries: { "academia-reading": '{"tdd-ciclo":null,"git-ramas":{"updatedAt":1},"sql":{"percent":"40"}}' }, hasActivity: false },
  { name: "a reading map with one valid entry among malformed ones", entries: { "academia-reading": '{"tdd-ciclo":null,"git-ramas":{"percent":12,"updatedAt":1}}' }, hasActivity: true },
  { name: "other keys only", entries: { "academia-theme": "dark", "academia-bookmarks": '["git-ramas"]' }, hasActivity: false },
];

test("index.html marks the learner activity before the first paint", () => {
  assert.ok(inlineActivityScript(), "index.html needs an inline script that sets the learner activity mark");
});

for (const { name, entries, hasActivity } of STATES) {
  test(`the inline script and the home agree on the learner activity with ${name}`, () => {
    assert.equal(markFromInlineScript(entries), hasActivity);
    assert.equal(markFromHome(entries), hasActivity);
  });
}

test("the inline script and the home both see no activity when the storage cannot be read", () => {
  assert.equal(markFromInlineScript({}, { isBroken: true }), false);
  assert.equal(markFromHome({}, { isBroken: true }), false);
});
