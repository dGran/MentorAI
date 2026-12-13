"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODAL_SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "js", "modules", "modal.js"), "utf8");
const FOCUSABLE = "a[href], button";
const OPEN_CLASS = "is-open";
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
    click: () => (listeners[CLICK] ?? []).forEach((listener) => listener({ type: CLICK })),
    focus: () => {
      document.activeElement = element;
    },
  };

  return element;
}

function setUp({ initialFocus = null, withBackdrop = true } = {}) {
  const keyListeners = [];
  const document = {
    activeElement: null,
    body: { style: { overflow: "auto" } },
    addEventListener: (event, listener) => {
      if (event === KEYDOWN) keyListeners.push(listener);
    },
  };
  const sandbox = { document, requestAnimationFrame: (callback) => callback() };

  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(MODAL_SOURCE, sandbox);

  const element = (name) => fakeElement(document, name);
  const panel = element("panel");
  const opener = element("opener");
  const backdrop = withBackdrop ? element("backdrop") : null;
  const closeButton = element("close");
  const firstLink = element("first-link");
  const lastLink = element("last-link");
  const focusables = [closeButton, firstLink, lastLink];

  panel.querySelectorAll = (selector) => (selector === FOCUSABLE ? focusables : []);
  panel.querySelector = (selector) => (selector === FOCUSABLE ? focusables[0] : null);

  const drawer = sandbox.MentorAI.Drawer.create({
    panel,
    opener,
    backdrop,
    closers: [closeButton],
    focusable: FOCUSABLE,
    ...(initialFocus ? { initialFocus: () => ({ firstLink, lastLink })[initialFocus] } : {}),
  });

  const press = (key, { shiftKey = false } = {}) => {
    const event = { type: KEYDOWN, key, shiftKey, isDefaultPrevented: false };

    event.preventDefault = () => {
      event.isDefaultPrevented = true;
    };
    keyListeners.forEach((listener) => listener(event));

    return event;
  };

  return { drawer, document, panel, opener, backdrop, closeButton, firstLink, lastLink, press };
}

test("a new drawer starts closed: inert panel and the opener says it is collapsed", () => {
  const { drawer, panel, opener } = setUp();

  assert.equal(drawer.isOpen(), false);
  assert.equal(panel.inert, true);
  assert.equal(opener.getAttribute("aria-expanded"), "false");
});

test("the opener opens it: panel and backdrop shown, not inert, page scroll locked and focus inside", () => {
  const { drawer, document, panel, opener, backdrop, closeButton } = setUp();

  opener.click();

  assert.equal(drawer.isOpen(), true);
  assert.equal(panel.classList.contains(OPEN_CLASS), true);
  assert.equal(backdrop.classList.contains(OPEN_CLASS), true);
  assert.equal(panel.inert, false);
  assert.equal(opener.getAttribute("aria-expanded"), "true");
  assert.equal(document.body.style.overflow, "hidden");
  assert.equal(document.activeElement, closeButton);
});

test("the focus can start on the element the caller chooses", () => {
  const { document, opener, lastLink } = setUp({ initialFocus: "lastLink" });

  opener.click();

  assert.equal(document.activeElement, lastLink);
});

for (const way of ["Escape", "backdrop", "close button"]) {
  test(`${way} closes it, restores the scroll and gives the focus back to the opener`, () => {
    const { drawer, document, panel, opener, backdrop, closeButton, press } = setUp();

    opener.click();

    if (way === "Escape") assert.equal(press("Escape").isDefaultPrevented, true);

    if (way === "backdrop") backdrop.click();

    if (way === "close button") closeButton.click();

    assert.equal(drawer.isOpen(), false);
    assert.equal(panel.inert, true);
    assert.equal(backdrop.classList.contains(OPEN_CLASS), false);
    assert.equal(opener.getAttribute("aria-expanded"), "false");
    assert.equal(document.body.style.overflow, "auto");
    assert.equal(document.activeElement, opener);
  });
}

test("Tab wraps inside the open drawer in both directions", () => {
  const { document, opener, closeButton, lastLink, press } = setUp();

  opener.click();
  lastLink.focus();
  press("Tab");

  assert.equal(document.activeElement, closeButton);

  press("Tab", { shiftKey: true });

  assert.equal(document.activeElement, lastLink);
});

test("closed, it leaves Escape, Tab and the focus alone", () => {
  const { drawer, document, opener, press } = setUp();
  const elsewhere = { focus: () => {} };

  document.activeElement = elsewhere;

  assert.equal(press("Escape").isDefaultPrevented, false);
  assert.equal(press("Tab").isDefaultPrevented, false);

  drawer.close();

  assert.equal(document.activeElement, elsewhere);
  assert.equal(opener.getAttribute("aria-expanded"), "false");
});

test("it works without a backdrop", () => {
  const { drawer, opener, press } = setUp({ withBackdrop: false });

  opener.click();
  press("Escape");

  assert.equal(drawer.isOpen(), false);
});
