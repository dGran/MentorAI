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

function offlineWith(registry) {
  const window = { MENTORAI_COURSES: [COURSE], ACADEMIA_TUTORIALS: [{ slug: "gk-con-presentacion" }], MENTORAI_LESSON_SLIDES: registry };

  window.window = window;
  window.MentorAI = { basePath: () => "" };
  vm.runInNewContext(OFFLINE_SOURCE, { window, location: { href: `${BASE}cursos.html` }, URL });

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
