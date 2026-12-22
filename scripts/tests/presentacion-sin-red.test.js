"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const OFFLINE_SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "js", "modules", "offline.js"), "utf8");
const BASE = "https://example.test/MentorAI/";
const COURSE = { slug: "gherkin-bdd", modules: [{ lessons: ["gk-con-presentacion", "gk-sin-presentacion"] }] };
const REGISTRY = { lessons: { "gk-con-presentacion": { data: "tutorials/presentaciones/gk-con-presentacion.js" } } };

function cachesHolding(urls) {
  const cache = { match: async (url) => (urls.includes(url) ? {} : undefined) };

  return { has: async () => true, open: async () => cache };
}

function offlineWith(registry, cachedUrls = []) {
  const window = { MENTORAI_COURSES: [COURSE], ACADEMIA_TUTORIALS: [{ slug: "gk-con-presentacion" }], MENTORAI_LESSON_SLIDES: registry };

  window.window = window;
  window.caches = cachesHolding(cachedUrls);
  window.MentorAI = { basePath: () => "" };
  vm.runInNewContext(OFFLINE_SOURCE, { window, location: { href: `${BASE}cursos.html` }, URL, caches: window.caches });

  return window.MentorAI.Offline;
}

test("saving a course also saves the slides of its lessons that have them", () => {
  assert.deepEqual(offlineWith(REGISTRY).urlsForCourse(COURSE.slug), [
    `${BASE}tutorials/gk-con-presentacion.html`,
    `${BASE}tutorials/presentaciones/gk-con-presentacion.js`,
    `${BASE}tutorials/gk-sin-presentacion.html`,
  ]);
});

test("without presentations a course saves its lessons, as before", () => {
  assert.deepEqual(offlineWith(undefined).urlsForCourse(COURSE.slug), [
    `${BASE}tutorials/gk-con-presentacion.html`,
    `${BASE}tutorials/gk-sin-presentacion.html`,
  ]);
});

test("downloading everything includes every presentation", () => {
  assert.ok(offlineWith(REGISTRY).urlsForEverything().includes(`${BASE}tutorials/presentaciones/gk-con-presentacion.js`));
});

test("a course saved before its lessons had slides is still listed as saved, so it can be removed", async () => {
  const savedBeforeSlides = [`${BASE}tutorials/gk-con-presentacion.html`, `${BASE}tutorials/gk-sin-presentacion.html`];

  assert.deepEqual(await offlineWith(REGISTRY, savedBeforeSlides).savedCourseSlugs(), ["gherkin-bdd"]);
});

test("a course missing one of its lessons is not listed as saved", async () => {
  assert.deepEqual(await offlineWith(REGISTRY, [`${BASE}tutorials/gk-con-presentacion.html`]).savedCourseSlugs(), []);
});
