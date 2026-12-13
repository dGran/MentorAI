"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODAL_SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "js", "modules", "modal.js"), "utf8");
const FOCUSABLE = "a[href], button";
const HIDDEN = "hidden";
const RENDERED = [{ width: 10 }];
const NOT_RENDERED = [];

function loadModal({ overflow = "" } = {}) {
  const document = { activeElement: null, body: { style: { overflow } } };
  const sandbox = { document };

  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(MODAL_SOURCE, sandbox);

  return { MentorAI: sandbox.MentorAI, document };
}

function fakeFocusable(document, name, { isRendered = true } = {}) {
  const element = {
    name,
    getClientRects: () => (isRendered ? RENDERED : NOT_RENDERED),
    focus: () => {
      document.activeElement = element;
    },
  };

  return element;
}

const fakeContainer = (focusables) => ({ querySelectorAll: (selector) => (selector === FOCUSABLE ? focusables : []) });

function tab({ shiftKey = false } = {}) {
  const event = { key: "Tab", shiftKey, isDefaultPrevented: false };

  event.preventDefault = () => {
    event.isDefaultPrevented = true;
  };

  return event;
}

function trapWith(names, { hidden = [] } = {}) {
  const { MentorAI, document } = loadModal();
  const elements = names.map((name) => fakeFocusable(document, name, { isRendered: !hidden.includes(name) }));
  const trap = MentorAI.FocusTrap.create(fakeContainer(elements), FOCUSABLE);
  const focus = (name) => elements.find((element) => element.name === name).focus();

  return { trap, document, focus };
}

test("Tab on the last focusable goes back to the first one", () => {
  const { trap, document, focus } = trapWith(["close", "input", "results"]);
  const event = tab();

  focus("results");
  trap.handleTab(event);

  assert.equal(document.activeElement.name, "close");
  assert.equal(event.isDefaultPrevented, true);
});

test("Shift+Tab on the first focusable goes to the last one", () => {
  const { trap, document, focus } = trapWith(["close", "input", "results"]);
  const event = tab({ shiftKey: true });

  focus("close");
  trap.handleTab(event);

  assert.equal(document.activeElement.name, "results");
  assert.equal(event.isDefaultPrevented, true);
});

test("Tab in the middle is left to the browser", () => {
  const { trap, document, focus } = trapWith(["close", "input", "results"]);
  const forward = tab();
  const backward = tab({ shiftKey: true });

  focus("input");
  trap.handleTab(forward);
  trap.handleTab(backward);

  assert.equal(document.activeElement.name, "input");
  assert.equal(forward.isDefaultPrevented, false);
  assert.equal(backward.isDefaultPrevented, false);
});

test("elements that are not rendered do not count as the ends of the trap", () => {
  const { trap, document, focus } = trapWith(["close", "input", "retry"], { hidden: ["retry"] });
  const event = tab();

  focus("input");
  trap.handleTab(event);

  assert.equal(document.activeElement.name, "close");
  assert.equal(event.isDefaultPrevented, true);
});

test("a trap with nothing to focus does nothing", () => {
  const { trap } = trapWith([]);
  const event = tab();

  trap.handleTab(event);

  assert.equal(event.isDefaultPrevented, false);
});

test("locking the scroll hides the overflow and releasing it restores what there was", () => {
  const { MentorAI, document } = loadModal({ overflow: "clip" });
  const drawer = {};

  MentorAI.ScrollLock.lock(drawer);
  assert.equal(document.body.style.overflow, HIDDEN);

  MentorAI.ScrollLock.release(drawer);
  assert.equal(document.body.style.overflow, "clip");
});

test("the scroll stays locked until the last owner releases it", () => {
  const { MentorAI, document } = loadModal();
  const filterDrawer = {};
  const palette = {};

  MentorAI.ScrollLock.lock(filterDrawer);
  MentorAI.ScrollLock.lock(palette);
  MentorAI.ScrollLock.release(palette);
  assert.equal(document.body.style.overflow, HIDDEN);

  MentorAI.ScrollLock.release(filterDrawer);
  assert.equal(document.body.style.overflow, "");
});

test("locking twice or releasing an owner that never locked changes nothing", () => {
  const { MentorAI, document } = loadModal();
  const drawer = {};
  const stranger = {};

  MentorAI.ScrollLock.release(stranger);
  assert.equal(document.body.style.overflow, "");

  MentorAI.ScrollLock.lock(drawer);
  MentorAI.ScrollLock.lock(drawer);
  MentorAI.ScrollLock.release(stranger);
  assert.equal(document.body.style.overflow, HIDDEN);

  MentorAI.ScrollLock.release(drawer);
  assert.equal(document.body.style.overflow, "");
});
