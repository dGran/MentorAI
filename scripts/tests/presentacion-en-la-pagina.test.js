"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { FakeElement, loadModules } = require("./presentacion-dom-fixture.js");

const SLUG = "gk-leccion";
const ENTRY = { data: `tutorials/presentaciones/${SLUG}.js`, slides: 3, pptx: `https://example.test/slides/${SLUG}.pptx`, bytes: 1153434, sourceSha256: "abc" };
const SLIDES = [
  { kind: "cover", section: null, title: "Primeros pasos", subtitle: "BDD · Behat" },
  { kind: "points", section: "instalar", title: "Instalar", points: ["Va en `<require-dev>`."] },
  { kind: "code", section: "instalar", title: "Contexto", part: { index: 1, total: 2 }, blocks: [{ label: "php", lang: "php", lines: ["<?php", "return 1;"] }] },
];

const flush = () => new Promise((resolve) => setImmediate(resolve));

function pageWith({ registry = { lessons: { [SLUG]: ENTRY } }, isOnline = true, canLoadSlides = true } = {}) {
  const page = loadModules(["slide-render", "slides-viewer", "lesson-slides"], { isOnline });
  const { window, MentorAI } = page;

  MentorAI.loadData = () => {
    window.MENTORAI_LESSON_SLIDES = registry;
    return Promise.resolve();
  };
  MentorAI.loadModules = () => Promise.resolve();
  MentorAI.loadScript = () => {
    if (!canLoadSlides) return Promise.reject(new Error("sin red"));

    window.MENTORAI_SLIDES = { [SLUG]: SLIDES };
    return Promise.resolve();
  };

  const actions = new FakeElement(page.document, "div");

  MentorAI.LessonSlides.build(actions, SLUG);

  return { ...page, actions };
}

const labelOf = (element) => element.find((child) => child.tagName === "SPAN")?.textContent;

test("a lesson with a presentation offers to view it and to download the .pptx with its size", async () => {
  const { actions } = pageWith();

  await flush();

  const [open, download] = actions.children;

  assert.equal(labelOf(open), "Ver presentación");
  assert.equal(open.getAttribute("aria-haspopup"), "dialog");
  assert.equal(labelOf(download), "Descargar .pptx · 1,1 MB");
  assert.equal(download.href, ENTRY.pptx);
});

test("a lesson without a presentation stays as it was", async () => {
  const { actions } = pageWith({ registry: { lessons: {} } });

  await flush();

  assert.equal(actions.children.length, 0);
});

test("without a connection the download says it is not available instead of failing, and comes back online", async () => {
  const { actions, window } = pageWith({ isOnline: false });

  await flush();

  const download = actions.children[1];

  assert.equal(labelOf(download), "Descargar .pptx · sin conexión");
  assert.equal(download.href, undefined);
  assert.equal(download.getAttribute("aria-disabled"), "true");

  window.navigator.onLine = true;
  window.emit("online");

  assert.equal(download.getAttribute("aria-disabled"), null);
  assert.equal(download.href, ENTRY.pptx);
});

test("the viewer opens as a named dialog on the first slide, with its position and an announcement", async () => {
  const { actions, document } = pageWith();

  await flush();
  actions.children[0].click();
  await flush();

  const dialog = document.body.byClass("slides-viewer");
  const stage = dialog.byClass("slides-viewer__stage");
  const status = dialog.find((element) => element.getAttribute("role") === "status");

  assert.equal(dialog.open, true);
  assert.equal(dialog.byClass("slides-viewer__title").textContent, "Presentación: Primeros pasos");
  assert.equal(dialog.byClass("slides-viewer__position").textContent, "1 de 3");
  assert.equal(stage.getAttribute("aria-roledescription"), "diapositiva");
  assert.equal(stage.getAttribute("aria-label"), "1 de 3");
  assert.equal(status.textContent, "Diapositiva 1 de 3: Primeros pasos");
});

test("buttons and keys move between slides without going past either end, and focus never gets lost", async () => {
  const { actions, document } = pageWith();

  await flush();
  actions.children[0].click();
  await flush();

  const dialog = document.body.byClass("slides-viewer");
  const position = () => dialog.byClass("slides-viewer__position").textContent;
  const [previous, next] = dialog.findAll((element) => element.classes.has("slides-viewer__step"));

  assert.equal(previous.disabled, true);
  next.click();
  assert.equal(position(), "2 de 3");
  assert.equal(dialog.dispatch("keydown", { key: "ArrowRight" }).defaultPrevented, true);
  assert.equal(position(), "3 de 3");
  next.focus();
  dialog.dispatch("keydown", { key: "ArrowRight" });
  assert.equal(position(), "3 de 3");
  assert.equal(next.disabled, true);
  assert.equal(document.activeElement, previous);
  dialog.dispatch("keydown", { key: "Home" });
  assert.equal(position(), "1 de 3");
  dialog.dispatch("keydown", { key: "End" });
  assert.equal(position(), "3 de 3");
  assert.equal(dialog.find((element) => element.getAttribute("role") === "status").textContent, "Diapositiva 3 de 3: Contexto (1 de 2)");
});

test("closing the viewer removes it and gives focus back to the button that opened it", async () => {
  const { actions, document } = pageWith();

  await flush();

  const open = actions.children[0];

  open.click();
  await flush();
  document.body.byClass("slides-viewer").byClass("slides-viewer__close").click();

  assert.equal(document.body.byClass("slides-viewer"), null);
  assert.equal(document.activeElement, open);
});

test("if the slides cannot be loaded offline the button says so, and works again when the connection is back", async () => {
  const page = pageWith({ canLoadSlides: false, isOnline: false });
  const { actions, window, MentorAI, document } = page;

  await flush();

  const open = actions.children[0];

  open.click();
  await flush();

  assert.equal(open.disabled, true);
  assert.equal(labelOf(open), "Presentación no disponible sin conexión");

  MentorAI.loadScript = () => {
    window.MENTORAI_SLIDES = { [SLUG]: SLIDES };
    return Promise.resolve();
  };
  window.navigator.onLine = true;
  window.emit("online");

  assert.equal(open.disabled, false);
  assert.equal(labelOf(open), "Ver presentación");

  open.click();
  await flush();

  assert.equal(document.body.byClass("slides-viewer").open, true);
});

test("a failure with a connection does not blame the connection", async () => {
  const { actions } = pageWith({ canLoadSlides: false, isOnline: true });

  await flush();
  actions.children[0].click();
  await flush();

  assert.equal(labelOf(actions.children[0]), "Presentación no disponible");
});

test("clicking again while the slides are still loading opens a single viewer", async () => {
  const { actions, window, MentorAI, document } = pageWith();
  let finishLoading;
  const loading = new Promise((resolve) => {
    finishLoading = () => {
      window.MENTORAI_SLIDES = { [SLUG]: SLIDES };
      resolve();
    };
  });

  MentorAI.loadScript = () => loading;
  await flush();

  const open = actions.children[0];

  open.click();
  open.click();
  finishLoading();
  await flush();

  assert.equal(document.body.findAll((element) => element.classes.has("slides-viewer")).length, 1);
});

test("slide text is set as text, so markup in the lesson's words is never parsed", () => {
  const { MentorAI } = loadModules(["slide-render"]);
  const slide = MentorAI.SlideRender.render(SLIDES[1]);
  const item = slide.find((element) => element.tagName === "LI");

  assert.deepEqual(item.children.map((child) => child.tagName ?? "#text"), ["#text", "CODE", "#text"]);
  assert.equal(item.children[1].textContent, "<require-dev>");
  assert.equal(slide.find((element) => element.tagName === "H3").textContent, "Instalar");
});

test("code on a slide keeps its lines and uses the site's highlighter when it is there", () => {
  const { MentorAI } = loadModules(["slide-render"]);

  MentorAI.SyntaxHighlighter = { highlight: (source, language) => `[${language}]${source.replace(/</g, "&lt;")}` };

  const code = MentorAI.SlideRender.render(SLIDES[2]).find((element) => element.tagName === "CODE");

  assert.equal(code.innerHTML, "[php]&lt;?php\nreturn 1;");
});
