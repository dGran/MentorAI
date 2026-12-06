"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const CORE_SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "js", "modules", "core.js"), "utf8");
const THEME_KEY = "academia-theme";
const BACKGROUND_BY_THEME = { light: "#f7f8fc", dark: "#0a0c12" };
const IS_SYSTEM_DARK = false;

function createThemeColorMeta(media) {
  return { name: "theme-color", media, content: BACKGROUND_BY_THEME[media.includes("dark") ? "dark" : "light"] };
}

function loadPage(storedTheme) {
  const attributes = new Map();
  const clickListeners = [];
  const themeColorMetas = [
    createThemeColorMeta("(prefers-color-scheme: light)"),
    createThemeColorMeta("(prefers-color-scheme: dark)"),
  ];
  const root = {
    classList: { add() {}, remove() {} },
    setAttribute: (name, value) => attributes.set(name, value),
    getAttribute: (name) => attributes.get(name) ?? null,
  };
  const themeToggle = { addEventListener: (type, listener) => clickListeners.push(listener) };
  const stored = new Map(storedTheme ? [[THEME_KEY, storedTheme]] : []);

  const sandbox = {
    console,
    document: {
      documentElement: root,
      querySelector: (selector) => (selector === ".theme-toggle" ? themeToggle : null),
      querySelectorAll: (selector) => (selector === 'meta[name="theme-color"]' ? themeColorMetas : []),
    },
    localStorage: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, String(value)),
    },
    matchMedia: () => ({ matches: IS_SYSTEM_DARK }),
    requestAnimationFrame: () => {},
    getComputedStyle: () => ({
      getPropertyValue: (property) => (property === "--bg" ? ` ${BACKGROUND_BY_THEME[attributes.get("data-theme")]}` : ""),
    }),
  };
  sandbox.window = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(CORE_SOURCE, sandbox);
  sandbox.MentorAI.initTheme();

  const themeColors = () => themeColorMetas.map((meta) => meta.content);
  const clickThemeToggle = () => clickListeners.forEach((listener) => listener());

  return { themeColors, clickThemeToggle };
}

test("la barra de la PWA usa el fondo del tema guardado aunque el sistema prefiera el claro", () => {
  const page = loadPage("dark");

  assert.deepEqual(page.themeColors(), [BACKGROUND_BY_THEME.dark, BACKGROUND_BY_THEME.dark]);
});

test("la barra de la PWA sigue al interruptor de tema", () => {
  const page = loadPage("dark");

  page.clickThemeToggle();

  assert.deepEqual(page.themeColors(), [BACKGROUND_BY_THEME.light, BACKGROUND_BY_THEME.light]);
});
