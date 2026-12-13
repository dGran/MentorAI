"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "js", "modules", "search-palette-view.js"), "utf8");

function loadView() {
  const document = { createElement: (tagName) => ({ tagName, attributes: {}, setAttribute(name, value) { this.attributes[name] = value; } }) };
  const sandbox = { document, navigator: { platform: "Linux" } };

  sandbox.window = sandbox;
  sandbox.MentorAI = { escapeHtml: (text) => String(text), Icons: { for: () => "" } };
  vm.createContext(sandbox);
  vm.runInContext(SOURCE, sandbox);

  return sandbox.MentorAI.PaletteView;
}

const lessons = { id: "lessons", label: "Lecciones", total: 67, rows: [{ id: "lesson:a", title: "A", detail: "", href: "a.html" }], more: null };

test("each group is named with its label and its count as separate words", () => {
  const { html } = loadView().list([lessons]);

  assert.match(html, /role="group" aria-label="Lecciones \(67\)"/);
  assert.doesNotMatch(html, /aria-labelledby/);
});

test("the scrolling results are a named region that the keyboard can reach", () => {
  const dialog = loadView().createDialog();
  const region = dialog.innerHTML.match(/<div class="search-palette__results"[^>]*>/)[0];

  assert.match(region, /role="region"/);
  assert.match(region, /tabindex="0"/);
  assert.match(region, /aria-label="[^"]+"/);
  assert.doesNotMatch(region, /aria-label="Resultados"/);
});

test("the header button is named by its visible «Buscar» and keeps the shortcut out of the name", () => {
  const trigger = loadView().createTrigger();

  assert.equal(trigger.attributes["aria-label"], undefined);
  assert.match(trigger.innerHTML, /<span class="search-trigger__label visually-hidden">Buscar<\/span>/);
  assert.match(trigger.innerHTML, /<kbd class="search-trigger__shortcut" aria-hidden="true">/);
  assert.equal(trigger.attributes["aria-keyshortcuts"], "Control+K /");
});
