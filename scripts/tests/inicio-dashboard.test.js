"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES = path.join(__dirname, "..", "..", "assets", "js", "modules");
const MODULES_IN_PAGE_ORDER = ["storage.js", "ui-text.js", "ui-icons.js", "paths.js", "home.js"];
const PROGRESS_KEY = "academia-progress";
const READING_KEY = "academia-reading";
const COMPACT_HERO_CLASS = "hero--compact";
const START_ROUTE_SLUGS = ["el-grado-que-no-hiciste", "backend-cimientos"];
const OTHER_ROUTE_SLUG = "php-a-fondo";

const lesson = (slug) => ({
  slug,
  title: `Lección ${slug}`,
  description: "Descripción",
  href: `tutorials/${slug}.html`,
  level: "Intermedio",
  minutes: 10,
  icon: "code",
  date: "2026-12-01",
  status: "published",
});

const TUTORIALS = [lesson("git-ramas"), lesson("sql-joins")];
const COURSES = [{ slug: "git", title: "Git", summary: "Ramas", lessons: ["git-ramas", "sql-joins"] }];
const route = (slug) => ({ slug, title: `Ruta ${slug}`, summary: "Resumen", icon: "bolt", steps: [{ type: "course", ref: "git" }] });
const PATHS = [route(OTHER_ROUTE_SLUG), ...START_ROUTE_SLUGS.map(route)];

function fakeElement() {
  const classes = new Set();

  return {
    hidden: true,
    innerHTML: "",
    textContent: "",
    classList: {
      toggle: (name, isOn) => (isOn ? classes.add(name) : classes.delete(name)),
      contains: (name) => classes.has(name),
    },
  };
}

function fakePaletteButton() {
  const attributes = {};
  const listeners = {};
  const shortcutLabel = { textContent: "" };

  return {
    attributes,
    shortcutLabel,
    setAttribute: (name, value) => (attributes[name] = value),
    querySelector: (selector) => (selector === "[data-palette-shortcut]" ? shortcutLabel : null),
    addEventListener: (type, listener) => (listeners[type] = listener),
    click: () => listeners.click?.(),
  };
}

function loadHome(storedEntries = {}, { paletteButton = null } = {}) {
  const entries = new Map(Object.entries(storedEntries).map(([key, value]) => [key, JSON.stringify(value)]));
  const elements = paletteButton ? { "home-search": paletteButton } : {};
  const sandbox = {
    console,
    ACADEMIA_TUTORIALS: TUTORIALS,
    MENTORAI_COURSES: COURSES,
    MENTORAI_PATHS: PATHS,
    localStorage: { getItem: (key) => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) },
    document: { getElementById: (id) => (elements[id] ??= fakeElement()), querySelector: () => null },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of MODULES_IN_PAGE_ORDER) {
    vm.runInContext(fs.readFileSync(path.join(MODULES, file), "utf8"), sandbox, { filename: file });
  }

  sandbox.MentorAI.Home.render();

  return { elements, MentorAI: sandbox.MentorAI };
}

const routeSlugsIn = (element) => [...element.innerHTML.matchAll(/href="rutas\.html#ruta-([^"]+)"/g)].map((match) => match[1]);

const WITHOUT_ACTIVITY = {};
const WITH_A_LESSON_DONE = { [PROGRESS_KEY]: ["git-ramas"] };
const WITH_A_READING_IN_PROGRESS = { [READING_KEY]: { "sql-joins": { percent: 40, updatedAt: 1 } } };

test("a reader without activity keeps the full hero", () => {
  assert.equal(loadHome(WITHOUT_ACTIVITY).elements["home-hero"].classList.contains(COMPACT_HERO_CLASS), false);
});

test("a reader with a lesson done gets the compact hero", () => {
  assert.equal(loadHome(WITH_A_LESSON_DONE).elements["home-hero"].classList.contains(COMPACT_HERO_CLASS), true);
});

test("a reader with a reading in progress gets the compact hero", () => {
  assert.equal(loadHome(WITH_A_READING_IN_PROGRESS).elements["home-hero"].classList.contains(COMPACT_HERO_CLASS), true);
});

test("without activity, the Rutas shelf leaves out the routes that «Empieza aquí» already shows", () => {
  const { elements } = loadHome(WITHOUT_ACTIVITY);

  assert.deepEqual(routeSlugsIn(elements["home-start"]), START_ROUTE_SLUGS);
  assert.deepEqual(routeSlugsIn(elements["home-paths"]), [OTHER_ROUTE_SLUG]);
});

test("with activity, «Empieza aquí» is hidden and the Rutas shelf shows every route", () => {
  const { elements } = loadHome(WITH_A_LESSON_DONE);

  assert.equal(elements["home-start"].hidden, true);
  assert.deepEqual(routeSlugsIn(elements["home-paths"]), [OTHER_ROUTE_SLUG, ...START_ROUTE_SLUGS]);
});

function initPaletteButtonWith(shortcut) {
  const button = fakePaletteButton();
  const { MentorAI } = loadHome(WITHOUT_ACTIVITY, { paletteButton: button });
  const openings = [];

  MentorAI.PaletteView = { shortcut: () => shortcut };
  MentorAI.SearchPalette = { open: (options) => openings.push(options) };
  MentorAI.Home.initPaletteButton();

  return { button, openings };
}

test("the home search button opens the palette and gives the focus back to the button on close", () => {
  const { button, openings } = initPaletteButtonWith({ label: "Ctrl K", keys: "Control+K /" });

  button.click();

  assert.equal(openings.length, 1);
  assert.equal(openings[0].returnFocusTo, button);
});

test("the home search button shows and announces the shortcut of the platform", () => {
  const { button } = initPaletteButtonWith({ label: "⌘K", keys: "Meta+K /" });

  assert.equal(button.shortcutLabel.textContent, "⌘K");
  assert.equal(button.attributes["aria-keyshortcuts"], "Meta+K /");
});
