"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const THEME_SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "js", "modules", "theme.js"), "utf8");
const THEME_KEY = "academia-theme";
const BACKGROUND_BY_THEME = { light: "#f7f8fc", dark: "#0a0c12" };
const TOGGLE_SELECTOR = ".theme-toggle, .nav-drawer__theme-toggle";
const THEME_COLOR_SELECTOR = 'meta[name="theme-color"]';

function createThemeColorMeta(theme) {
  return { media: `(prefers-color-scheme: ${theme})`, content: BACKGROUND_BY_THEME[theme] };
}

function createSystemPreference(isDark) {
  const listeners = [];
  const query = {
    matches: isDark,
    addEventListener: (type, listener) => listeners.push(listener),
  };
  const change = (isNowDark) => {
    query.matches = isNowDark;
    listeners.forEach((listener) => listener({ matches: isNowDark }));
  };

  return { query, change };
}

function createToggle() {
  const attributes = new Map();

  return {
    innerHTML: "",
    title: "",
    clickListeners: [],
    setAttribute: (name, value) => attributes.set(name, value),
    getAttribute: (name) => attributes.get(name) ?? null,
    addEventListener(type, listener) {
      this.clickListeners.push(listener);
    },
  };
}

function loadPage({ storedTheme, isSystemDark }) {
  const attributes = new Map();
  const themeColorMetas = [createThemeColorMeta("light"), createThemeColorMeta("dark")];
  const toggle = createToggle();
  const stored = new Map(storedTheme ? [[THEME_KEY, storedTheme]] : []);
  const systemPreference = createSystemPreference(isSystemDark);
  const root = {
    classList: { add() {}, remove() {} },
    setAttribute: (name, value) => attributes.set(name, value),
    getAttribute: (name) => attributes.get(name) ?? null,
  };
  const elementsBySelector = { [TOGGLE_SELECTOR]: [toggle], [THEME_COLOR_SELECTOR]: themeColorMetas };

  const sandbox = {
    console,
    document: {
      documentElement: root,
      querySelector: (selector) => (selector === ".theme-toggle" ? toggle : null),
      querySelectorAll: (selector) => elementsBySelector[selector] ?? [],
    },
    localStorage: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, String(value)),
      removeItem: (key) => stored.delete(key),
    },
    matchMedia: () => systemPreference.query,
    requestAnimationFrame: () => {},
    getComputedStyle: () => ({
      getPropertyValue: (property) => (property === "--bg" ? ` ${BACKGROUND_BY_THEME[attributes.get("data-theme")]}` : ""),
    }),
  };
  sandbox.window = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(THEME_SOURCE, sandbox);
  sandbox.MentorAI.initTheme();

  return {
    theme: () => attributes.get("data-theme"),
    storedTheme: () => stored.get(THEME_KEY) ?? null,
    barColors: () => themeColorMetas.map((meta) => meta.content),
    toggleLabel: () => toggle.getAttribute("aria-label"),
    clickToggle: () => toggle.clickListeners.forEach((listener) => listener()),
    changeSystemTo: (theme) => systemPreference.change(theme === "dark"),
  };
}

test("la barra de la PWA usa el fondo del tema guardado aunque el sistema prefiera el claro", () => {
  const page = loadPage({ storedTheme: "dark", isSystemDark: false });

  assert.deepEqual(page.barColors(), [BACKGROUND_BY_THEME.dark, BACKGROUND_BY_THEME.dark]);
});

test("sin tema guardado sigue al sistema y no guarda nada", () => {
  const page = loadPage({ storedTheme: null, isSystemDark: true });

  assert.equal(page.theme(), "dark");
  assert.equal(page.storedTheme(), null);
  assert.equal(page.toggleLabel(), "Tema del sistema. Cambiar a claro");
});

test("el interruptor recorre claro, oscuro y sistema, y la barra le sigue", () => {
  const page = loadPage({ storedTheme: "light", isSystemDark: true });

  page.clickToggle();

  assert.equal(page.theme(), "dark");
  assert.equal(page.storedTheme(), "dark");

  page.clickToggle();
  page.changeSystemTo("light");

  assert.equal(page.theme(), "light");
  assert.equal(page.storedTheme(), null);
  assert.deepEqual(page.barColors(), [BACKGROUND_BY_THEME.light, BACKGROUND_BY_THEME.light]);

  page.clickToggle();

  assert.equal(page.storedTheme(), "light");
  assert.equal(page.toggleLabel(), "Tema claro. Cambiar a oscuro");
});

test("en modo sistema, un cambio del sistema repinta el tema y la barra", () => {
  const page = loadPage({ storedTheme: null, isSystemDark: false });

  page.changeSystemTo("dark");

  assert.equal(page.theme(), "dark");
  assert.deepEqual(page.barColors(), [BACKGROUND_BY_THEME.dark, BACKGROUND_BY_THEME.dark]);
});

test("con un tema elegido, un cambio del sistema no lo pisa", () => {
  const page = loadPage({ storedTheme: "light", isSystemDark: false });

  page.changeSystemTo("dark");

  assert.equal(page.theme(), "light");
  assert.deepEqual(page.barColors(), [BACKGROUND_BY_THEME.light, BACKGROUND_BY_THEME.light]);
});
