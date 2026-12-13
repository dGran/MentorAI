"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES = path.join(__dirname, "..", "..", "assets", "js", "modules");
const MODULES_IN_PAGE_ORDER = ["storage.js", "ui-text.js", "ui-icons.js", "paths.js", "home.js", "perfil.js", "sync.js"];
const START_ROUTE_SLUGS = ["el-grado-que-no-hiciste", "backend-cimientos"];
const OTHER_ROUTE_SLUG = "php-a-fondo";
const GIST_ID = "gist-propio";
const GIST_FILE = "mentorai-progreso.json";
const SECONDS = 1000;
const HOME_CONTAINERS = ["home-start", "home-continue", "home-new", "home-popular", "home-route", "home-paths"];

const route = (slug) => ({ slug, title: `Ruta ${slug}`, summary: "Resumen", icon: "bolt", steps: [] });

function memoryStorage(initialEntries) {
  const entries = new Map(Object.entries(initialEntries).map(([key, value]) => [key, JSON.stringify(value)]));

  return {
    getItem: (key) => (entries.has(key) ? entries.get(key) : null),
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: (key) => entries.delete(key),
    key: (index) => [...entries.keys()][index] ?? null,
    get length() {
      return entries.size;
    },
  };
}

const jsonResponse = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) });

function loadHomeWithSync(remoteData) {
  const elements = {};
  const attributes = new Set();
  const remote = JSON.stringify({ version: 2, datos: remoteData });
  const sandbox = {
    console,
    TextEncoder,
    navigator: { onLine: true },
    location: { hash: "" },
    addEventListener() {},
    ACADEMIA_TUTORIALS: [],
    MENTORAI_COURSES: [],
    MENTORAI_PATHS: [route(OTHER_ROUTE_SLUG), ...START_ROUTE_SLUGS.map(route)],
    localStorage: memoryStorage({ "academia-sync": { token: "ghp_prueba", gistId: GIST_ID, ultimaSync: Date.now() - 60 * SECONDS } }),
    fetch: (url, options = {}) =>
      Promise.resolve(
        (options.method ?? "GET") === "GET" ? jsonResponse({ id: GIST_ID, files: { [GIST_FILE]: { content: remote, truncated: false } } }) : jsonResponse({})
      ),
    document: {
      visibilityState: "visible",
      documentElement: { toggleAttribute: (name, isOn) => (isOn ? attributes.add(name) : attributes.delete(name)) },
      getElementById: (id) => (HOME_CONTAINERS.includes(id) ? (elements[id] ??= { hidden: true, innerHTML: "" }) : null),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of MODULES_IN_PAGE_ORDER) {
    vm.runInContext(fs.readFileSync(path.join(MODULES, file), "utf8"), sandbox, { filename: file });
  }

  return { MentorAI: sandbox.MentorAI, elements };
}

const routeSlugsIn = (element) => [...element.innerHTML.matchAll(/href="rutas\.html#ruta-([^"]+)"/g)].map((match) => match[1]);

test("after a sync that brings no activity, the Rutas shelf still leaves out the routes of «Empieza aquí»", async () => {
  const { MentorAI, elements } = loadHomeWithSync({ "academia-bookmarks": ["regex"] });

  MentorAI.Home.render();
  MentorAI.Home.renderPaths();
  await MentorAI.Sync.sincronizar();

  assert.deepEqual(routeSlugsIn(elements["home-start"]), START_ROUTE_SLUGS);
  assert.deepEqual(routeSlugsIn(elements["home-paths"]), [OTHER_ROUTE_SLUG]);
});
