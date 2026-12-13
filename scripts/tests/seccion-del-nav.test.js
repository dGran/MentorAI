"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const CORE_SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "js", "modules", "core.js"), "utf8");
const ACTIVE_CLASS = "is-active";
const HEADER_LINK_CLASS = "nav__link";
const DRAWER_LINK_CLASS = "nav-drawer__link";
const SECTION_LABELS = { "index.html": "Inicio", "rutas.html": "Rutas", "cursos.html": "Cursos", "articulos.html": "Artículos", "repaso.html": "Repaso" };
const COURSE_LESSON = "tdd-ciclo";
const STANDALONE_ARTICLE = "composer";

function createLink(className, href) {
  const classes = new Set([className]);
  const attributes = new Map([["href", href]]);

  return {
    classList: {
      add: (name) => classes.add(name),
      contains: (name) => classes.has(name),
    },
    getAttribute: (name) => attributes.get(name) ?? null,
    setAttribute: (name, value) => attributes.set(name, String(value)),
    hasAttribute: (name) => attributes.has(name),
  };
}

function createLinks(className, prefix) {
  return Object.keys(SECTION_LABELS).map((file) => ({ file, link: createLink(className, `${prefix}${file}`) }));
}

function loadPage(pathname) {
  const prefix = pathname.includes("/tutorials/") ? "../" : "";
  const headerLinks = createLinks(HEADER_LINK_CLASS, prefix);
  const drawerLinks = createLinks(DRAWER_LINK_CLASS, prefix);
  const linksFor = (selector) => [
    ...(selector.includes(`.${HEADER_LINK_CLASS}`) ? headerLinks : []),
    ...(selector.includes(`.${DRAWER_LINK_CLASS}`) ? drawerLinks : []),
  ].map(({ link }) => link);

  const sandbox = {
    console,
    location: { pathname },
    document: { querySelectorAll: linksFor, querySelector: () => null },
    MentorAI: {
      TutorialNav: { courseOfSlug: (slug) => (slug === COURSE_LESSON ? { slug: "testing" } : null) },
    },
  };
  sandbox.window = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(CORE_SOURCE, sandbox);
  sandbox.MentorAI.initNavSection();

  const activeIn = (links) =>
    links.filter(({ link }) => link.classList.contains(ACTIVE_CLASS)).map(({ file, link }) => ({
      label: SECTION_LABELS[file],
      hasAriaCurrent: link.hasAttribute("aria-current"),
    }));

  return { header: activeIn(headerLinks), drawer: activeIn(drawerLinks) };
}

const sectionOnly = (label) => [{ label, hasAriaCurrent: false }];

test("the course page marks Cursos as the active section without aria-current", () => {
  const { header, drawer } = loadPage("/MentorAI/curso.html");

  assert.deepEqual(header, sectionOnly("Cursos"));
  assert.deepEqual(drawer, sectionOnly("Cursos"));
});

test("a lesson that belongs to a course marks Cursos", () => {
  const { header, drawer } = loadPage(`/MentorAI/tutorials/${COURSE_LESSON}.html`);

  assert.deepEqual(header, sectionOnly("Cursos"));
  assert.deepEqual(drawer, sectionOnly("Cursos"));
});

test("a standalone article marks Artículos", () => {
  const { header, drawer } = loadPage(`/MentorAI/tutorials/${STANDALONE_ARTICLE}.html`);

  assert.deepEqual(header, sectionOnly("Artículos"));
  assert.deepEqual(drawer, sectionOnly("Artículos"));
});

test("a root page keeps its own link and gets no extra section", () => {
  const { header, drawer } = loadPage("/MentorAI/cursos.html");

  assert.deepEqual(header, []);
  assert.deepEqual(drawer, []);
});

test("the course page opened by file:// also marks Cursos", () => {
  const { header } = loadPage("/Users/someone/MentorAI/curso.html");

  assert.deepEqual(header, sectionOnly("Cursos"));
});
