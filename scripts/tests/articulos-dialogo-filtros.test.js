"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..", "..");
const MODULES = ["modal.js", "catalog.js"].map((file) => path.join(ROOT, "assets", "js", "modules", file));
const ARTICLES_PAGE = fs.readFileSync(path.join(ROOT, "articulos.html"), "utf8");
const RENDERED = [{ width: 10 }];
const KEYDOWN = "keydown";
const CLICK = "click";

function fakeElement(document, name) {
  const listeners = {};
  const attributes = {};
  const classes = new Set();

  const element = {
    name,
    inert: false,
    attributes,
    setAttribute: (attribute, value) => {
      attributes[attribute] = String(value);
    },
    getAttribute: (attribute) => attributes[attribute] ?? null,
    classList: {
      toggle: (className, isOn) => (isOn ? classes.add(className) : classes.delete(className)),
      contains: (className) => classes.has(className),
    },
    getClientRects: () => RENDERED,
    addEventListener: (event, listener) => {
      listeners[event] = [...(listeners[event] ?? []), listener];
    },
    dispatch: (event) => (listeners[event.type] ?? []).forEach((listener) => listener(event)),
    focus: () => {
      document.activeElement = element;
    },
    click: () => element.dispatch({ type: CLICK }),
  };

  return element;
}

function openPage() {
  const documentListeners = {};
  const document = {
    activeElement: null,
    body: { style: { overflow: "" } },
    addEventListener: (event, listener) => {
      documentListeners[event] = [...(documentListeners[event] ?? []), listener];
    },
  };
  const element = (name) => fakeElement(document, name);
  const opener = element("open-filters");
  const close = element("close-filters");
  const backdrop = element("filter-drawer-backdrop");
  const drawer = element("filter-drawer");
  const firstChip = element("chip-all");
  const activeChip = element("chip-php");
  const lastSelect = element("select-tag");
  const focusables = [close, firstChip, activeChip, lastSelect];
  const byId = { "open-filters": opener, "close-filters": close, "filter-drawer-backdrop": backdrop, "filter-drawer": drawer };

  drawer.querySelectorAll = () => focusables;
  drawer.querySelector = (selector) => (selector.includes("is-active") ? activeChip : null);
  document.getElementById = (id) => byId[id] ?? null;

  const sandbox = { document, requestAnimationFrame: (callback) => callback() };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of MODULES) {
    vm.runInContext(fs.readFileSync(file, "utf8"), sandbox, { filename: file });
  }

  sandbox.MentorAI.Catalog.wireDrawer();

  const press = (key, { shiftKey = false } = {}) => {
    const event = { type: KEYDOWN, key, shiftKey, isDefaultPrevented: false };

    event.preventDefault = () => {
      event.isDefaultPrevented = true;
    };
    (documentListeners[KEYDOWN] ?? []).forEach((listener) => listener(event));

    return event;
  };

  const isOpen = () => drawer.classList.contains("is-open");

  return { document, opener, close, backdrop, drawer, activeChip, lastSelect, press, isOpen };
}

function attributesOf(id) {
  return ARTICLES_PAGE.match(new RegExp(`<[a-z]+[^>]*id="${id}"[^>]*>`))?.[0] ?? "";
}

test("the filter panel is marked up as a modal dialog named by its title", () => {
  const drawer = attributesOf("filter-drawer");

  assert.match(drawer, /role="dialog"/);
  assert.match(drawer, /aria-modal="true"/);
  assert.match(drawer, /aria-labelledby="filter-drawer-title"/);
  assert.notEqual(attributesOf("filter-drawer-title"), "");
});

test("«Filtrar» has the visible text in its accessible name and announces the dialog it opens", () => {
  const opener = attributesOf("open-filters");

  assert.doesNotMatch(opener, /aria-label=/);
  assert.match(opener, /aria-haspopup="dialog"/);
  assert.match(opener, /aria-controls="filter-drawer"/);
});

test("closed, the panel is inert so Tab does not reach its controls", () => {
  const { drawer, opener } = openPage();

  assert.equal(drawer.inert, true);
  assert.equal(opener.getAttribute("aria-expanded"), "false");
});

test("opening with a click moves the focus inside the panel", () => {
  const { opener, drawer, activeChip, document, isOpen } = openPage();

  opener.focus();
  opener.click();

  assert.equal(isOpen(), true);
  assert.equal(drawer.inert, false);
  assert.equal(opener.getAttribute("aria-expanded"), "true");
  assert.equal(document.activeElement, activeChip);
});

test("Tab stays trapped inside the open panel", () => {
  const { opener, close, lastSelect, document, press } = openPage();

  opener.click();
  lastSelect.focus();

  const forward = press("Tab");

  assert.equal(document.activeElement, close);
  assert.equal(forward.isDefaultPrevented, true);

  press("Tab", { shiftKey: true });

  assert.equal(document.activeElement, lastSelect);
});

test("Esc closes the panel and the focus goes back to «Filtrar»", () => {
  const { opener, drawer, document, press, isOpen } = openPage();

  opener.click();
  press("Escape");

  assert.equal(isOpen(), false);
  assert.equal(drawer.inert, true);
  assert.equal(opener.getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, opener);
});

test("the close button and the backdrop also give the focus back to «Filtrar»", () => {
  for (const closer of ["close", "backdrop"]) {
    const page = openPage();

    page.opener.click();
    page[closer].click();

    assert.equal(page.isOpen(), false, closer);
    assert.equal(page.document.activeElement, page.opener, closer);
  }
});

test("Esc and Tab do nothing to the page while the panel is closed", () => {
  const { press, document, opener } = openPage();

  opener.focus();

  const escape = press("Escape");
  const tab = press("Tab");

  assert.equal(escape.isDefaultPrevented, false);
  assert.equal(tab.isDefaultPrevented, false);
  assert.equal(document.activeElement, opener);
});
