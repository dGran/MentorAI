"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES = path.join(__dirname, "..", "..", "assets", "js", "modules");
const MODULES_IN_PAGE_ORDER = ["storage.js", "ui-text.js", "exams.js"];
const PROGRESS_KEY = "academia-progress";
const READING_KEY = "academia-reading";
const COURSE_COUNT = 37;
const QUESTIONS = 10;
const ALL_COURSES_HREF = "cursos.html";

const courseSlug = (position) => `curso-${position + 1}`;
const lessonOf = (slug) => `${slug}-leccion`;
const COURSES = Array.from({ length: COURSE_COUNT }, (_, position) => {
  const slug = courseSlug(position);

  return { slug, title: `Curso ${position + 1}`, lessons: [lessonOf(slug)] };
});

const FAILED = { passed: false, bestScore: 3 };
const PASSED = { passed: true, bestScore: 9 };

function renderExamsShelf({ done = [], reading = {}, results = {} } = {}) {
  const entries = new Map([
    [PROGRESS_KEY, JSON.stringify(done)],
    [READING_KEY, JSON.stringify(reading)],
  ]);
  const host = { hidden: true, innerHTML: "" };
  const sandbox = {
    console,
    MENTORAI_COURSES: COURSES,
    localStorage: { getItem: (key) => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) },
    document: { getElementById: (id) => (id === "home-exams" ? host : null) },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of MODULES_IN_PAGE_ORDER) {
    vm.runInContext(fs.readFileSync(path.join(MODULES, file), "utf8"), sandbox, { filename: file });
  }

  sandbox.MentorAI.examSummary = () => ({ total: QUESTIONS, passingScore: null });
  sandbox.MentorAI.Quiz = { resultOf: (slug) => results[slug] ?? null };
  sandbox.MentorAI.Exams.renderHome();

  return {
    isHidden: host.hidden,
    html: host.innerHTML,
    titles: [...host.innerHTML.matchAll(/class="exam-row__title">([^<]+)</g)].map((match) => match[1]),
    seeAllHref: host.innerHTML.match(/<a [^>]*href="([^"]+)"[^>]*>Ver todos</)?.[1] ?? null,
  };
}

const started = (...positions) => positions.map((position) => lessonOf(courseSlug(position)));

test("without any course started or exam taken, the shelf stays hidden", () => {
  assert.equal(renderExamsShelf().isHidden, true);
});

test("with one course started, the shelf shows only that course's exam", () => {
  const shelf = renderExamsShelf({ done: started(4) });

  assert.equal(shelf.isHidden, false);
  assert.deepEqual(shelf.titles, ["Curso 5"]);
});

test("a course read but not finished counts as started", () => {
  const reading = { [lessonOf(courseSlug(2))]: { percent: 30, updatedAt: 1 } };

  assert.deepEqual(renderExamsShelf({ reading }).titles, ["Curso 3"]);
});

test("a failed exam of a course not started stays on the shelf, waiting to be retried", () => {
  const shelf = renderExamsShelf({ done: started(0), results: { [courseSlug(9)]: FAILED } });

  assert.deepEqual(shelf.titles, ["Curso 10", "Curso 1"]);
});

test("a passed exam of a course not started is left out", () => {
  const shelf = renderExamsShelf({ done: started(0), results: { [courseSlug(9)]: PASSED } });

  assert.deepEqual(shelf.titles, ["Curso 1"]);
});

test("with more than 4 exams, it shows 4, the failed ones first, and «Ver todos» leads to Cursos", () => {
  const shelf = renderExamsShelf({ done: started(0, 1, 2, 3, 4, 5), results: { [courseSlug(5)]: FAILED } });

  assert.deepEqual(shelf.titles, ["Curso 6", "Curso 1", "Curso 2", "Curso 3"]);
  assert.equal(shelf.seeAllHref, ALL_COURSES_HREF);
});

test("with 4 exams or fewer there is no «Ver todos»", () => {
  const shelf = renderExamsShelf({ done: started(0, 1, 2, 3) });

  assert.equal(shelf.titles.length, 4);
  assert.equal(shelf.seeAllHref, null);
});

test("an exam result without a numeric best score counts as not taken and never shows undefined", () => {
  const position = 6;
  const results = { [courseSlug(position)]: { passed: false, attempts: 2 } };
  const shelf = renderExamsShelf({ done: started(position), results });

  assert.deepEqual(shelf.titles, ["Curso 7"]);
  assert.doesNotMatch(shelf.html, /undefined/);
  assert.match(shelf.html, /Examen sin hacer/);
});
