"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "js", "modules", "search-palette-interaction.js"), "utf8");
const EDITABLE_TARGET = { closest: () => ({}) };
const PAGE_TARGET = { closest: () => null };
const DELAY_MS = 400;

function loadInteraction() {
  const sandbox = {};

  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SOURCE, sandbox);

  return sandbox.MentorAI.PaletteInteraction;
}

const rows = (...ids) => ids.map((id) => ({ id }));

const key = (fields) => ({ key: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, defaultPrevented: false, target: PAGE_TARGET, ...fields });

test("arrow keys move the selection and wrap around the ends", () => {
  const { nextIndex } = loadInteraction();

  assert.equal(nextIndex(0, 1, 3), 1);
  assert.equal(nextIndex(2, 1, 3), 0);
  assert.equal(nextIndex(0, -1, 3), 2);
  assert.equal(nextIndex(-1, 1, 3), 0);
  assert.equal(nextIndex(-1, -1, 3), 2);
  assert.equal(nextIndex(0, 1, 0), -1);
});

test("new results preselect the first row, and the empty palette selects nothing", () => {
  const selection = loadInteraction().createSelection();

  selection.replace(rows("a", "b"), { isPreselected: true });
  assert.equal(selection.selected().id, "a");

  selection.clear();
  selection.replace(rows("c", "d"), { isPreselected: false });
  assert.equal(selection.selected(), null);
  assert.equal(selection.index(), -1);
});

test("the selected row is kept when the results are repainted and it is still there", () => {
  const selection = loadInteraction().createSelection();

  selection.replace(rows("a", "b", "c"), { isPreselected: true });
  selection.move(1);
  selection.move(1);
  selection.replace(rows("x", "a", "b", "c"), { isPreselected: true });

  assert.equal(selection.selected().id, "c");
  assert.equal(selection.index(), 3);
});

test("a selected row that disappears falls back to the first one", () => {
  const selection = loadInteraction().createSelection();

  selection.replace(rows("a", "b"), { isPreselected: true });
  selection.move(1);
  selection.replace(rows("c", "d"), { isPreselected: true });

  assert.equal(selection.selected().id, "c");
});

test("moving with the arrows wraps and selecting a position keeps it when it exists", () => {
  const selection = loadInteraction().createSelection();

  selection.replace(rows("a", "b", "c"), { isPreselected: false });
  selection.move(-1);
  assert.equal(selection.selected().id, "c");

  selection.selectAt(1);
  assert.equal(selection.selected().id, "b");

  selection.selectAt(9);
  assert.equal(selection.selected().id, "b");
  assert.equal(selection.rowAt(0).id, "a");
});

test("Ctrl+K, ⌘K and / open the palette; other combinations do not", () => {
  const { isShortcut } = loadInteraction();

  assert.equal(isShortcut(key({ key: "k", ctrlKey: true })), true);
  assert.equal(isShortcut(key({ key: "K", metaKey: true })), true);
  assert.equal(isShortcut(key({ key: "/" })), true);
  assert.equal(isShortcut(key({ key: "/", shiftKey: true })), true);
  assert.equal(isShortcut(key({ key: "k" })), false);
  assert.equal(isShortcut(key({ key: "k", ctrlKey: true, shiftKey: true })), false);
  assert.equal(isShortcut(key({ key: "k", ctrlKey: true, altKey: true })), false);
  assert.equal(isShortcut(key({ key: "/", ctrlKey: true })), false);
  assert.equal(isShortcut(key({ key: undefined, ctrlKey: true })), false);
});

test("/ typed in a field and keys already handled do not open the palette", () => {
  const { isShortcut } = loadInteraction();

  assert.equal(isShortcut(key({ key: "/", target: EDITABLE_TARGET })), false);
  assert.equal(isShortcut(key({ key: "k", ctrlKey: true, target: EDITABLE_TARGET })), true);
  assert.equal(isShortcut(key({ key: "k", ctrlKey: true, defaultPrevented: true })), false);
  assert.equal(isShortcut(key({ key: "/", target: {} })), true);
});

test("the input turns arrows and Enter into commands, except while composing", () => {
  const { inputCommand, COMMANDS } = loadInteraction();

  assert.equal(inputCommand(key({ key: "ArrowDown" })), COMMANDS.NEXT);
  assert.equal(inputCommand(key({ key: "ArrowUp" })), COMMANDS.PREVIOUS);
  assert.equal(inputCommand(key({ key: "Enter" })), COMMANDS.ACTIVATE);
  assert.equal(inputCommand(key({ key: "a" })), null);
  assert.equal(inputCommand(key({ key: "Enter", isComposing: true })), null);
});

function fakeClock() {
  const timers = new Map();
  let nextTimer = 0;

  return {
    schedule: (callback, delay) => {
      nextTimer += 1;
      timers.set(nextTimer, { callback, delay });

      return nextTimer;
    },
    cancel: (timer) => timers.delete(timer),
    runAll: () => {
      for (const [timer, { callback }] of [...timers]) {
        timers.delete(timer);
        callback();
      }
    },
    pending: () => [...timers.values()],
  };
}

test("the live region only announces the last message after a pause", () => {
  const clock = fakeClock();
  const region = { textContent: "" };
  const announcer = loadInteraction().createAnnouncer(region, { delayMs: DELAY_MS, schedule: clock.schedule, cancel: clock.cancel });

  announcer.say("3 resultados");
  announcer.say("2 resultados");
  announcer.say("1 resultado");

  assert.equal(region.textContent, "");
  assert.equal(clock.pending().length, 1);
  assert.equal(clock.pending()[0].delay, DELAY_MS);

  clock.runAll();
  assert.equal(region.textContent, "1 resultado");
});

test("silencing the announcer drops the pending message and empties the region", () => {
  const clock = fakeClock();
  const region = { textContent: "viejo" };
  const announcer = loadInteraction().createAnnouncer(region, { delayMs: DELAY_MS, schedule: clock.schedule, cancel: clock.cancel });

  announcer.say("nuevo");
  announcer.silence();
  clock.runAll();

  assert.equal(region.textContent, "");
  assert.equal(clock.pending().length, 0);
});

test("a row is found by its id even when another one is selected", () => {
  const selection = loadInteraction().createSelection();

  selection.replace(rows("a", "b", "more"), { isPreselected: true });

  assert.equal(selection.positionOf("more"), 2);
  assert.equal(selection.positionOf("missing"), -1);
  assert.equal(selection.selected().id, "a");
});

test("each move command has its step", () => {
  const { STEPS, COMMANDS } = loadInteraction();

  assert.equal(STEPS[COMMANDS.NEXT], 1);
  assert.equal(STEPS[COMMANDS.PREVIOUS], -1);
});

function fakeFocusable({ isConnected = true, isRendered = true, isInert = false, isBody = false } = {}) {
  return {
    isConnected,
    isBody,
    getClientRects: () => (isRendered ? [{}] : []),
    closest: () => (isInert ? {} : null),
  };
}

test("closing gives the focus back to what had it before, if it is still there and visible", () => {
  const { focusTargetOnClose } = loadInteraction();
  const trigger = fakeFocusable();
  const chip = fakeFocusable();
  const body = fakeFocusable({ isBody: true });

  assert.equal(focusTargetOnClose(chip, trigger, body), chip);
  assert.equal(focusTargetOnClose(trigger, trigger, body), trigger);
});

test("closing falls back to the header button when the previous focus is gone, hidden, inert or the page itself", () => {
  const { focusTargetOnClose } = loadInteraction();
  const trigger = fakeFocusable();
  const body = fakeFocusable({ isBody: true });

  assert.equal(focusTargetOnClose(fakeFocusable({ isConnected: false }), trigger, body), trigger);
  assert.equal(focusTargetOnClose(fakeFocusable({ isRendered: false }), trigger, body), trigger);
  assert.equal(focusTargetOnClose(fakeFocusable({ isInert: true }), trigger, body), trigger);
  assert.equal(focusTargetOnClose(body, trigger, body), trigger);
  assert.equal(focusTargetOnClose(null, trigger, body), trigger);
});
