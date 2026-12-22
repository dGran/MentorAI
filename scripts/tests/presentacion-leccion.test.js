"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");

const {
  MAX_CODE_LINES,
  sourceFingerprint,
  buildSlides,
  renderSlidesFile,
  renderRegistryFile,
  readRegistryFile,
  staleLessons,
} = require("../presentacion-leccion.js");

const COURSE = "BDD y Gherkin · Automatizar con Behat";

function lessonWith(overrides = {}) {
  return {
    title: "Primeros pasos",
    sections: [
      { id: "instalar", title: "Instalar" },
      { id: "resumen", title: "Resumen" },
    ],
    blocks: {
      code: [
        { label: "bash · instalar", lang: "bash", lines: ["composer require --dev behat/behat"] },
        { label: "salida", lang: "", lines: ["- Installing behat/behat"] },
      ],
      table: [],
      compare: [],
      keypoints: [{ heading: "Lo que te llevas", items: ["Behat se instala con Composer."] }],
    },
    unsupported: [],
    ...overrides,
  };
}

const deckWith = (slides) => ({ lesson: "gk-leccion", slides });

const COMPLETE_DECK = deckWith([
  { section: "instalar", points: ["Behat va en require-dev."] },
  { section: "instalar", title: "Instalar con Composer", code: [0, 1] },
  { section: "resumen", keypoints: 0 },
]);

test("the deck opens with the lesson title and its course, then walks the lesson in order", () => {
  const slides = buildSlides(COMPLETE_DECK, lessonWith(), COURSE);

  assert.deepEqual(slides.map((slide) => slide.kind), ["cover", "points", "code", "keypoints"]);
  assert.deepEqual(slides[0], { kind: "cover", section: null, title: "Primeros pasos", subtitle: COURSE });
  assert.equal(slides[1].title, "Instalar");
  assert.equal(slides[2].title, "Instalar con Composer");
});

test("a command and its output share a slide with the lesson's own text", () => {
  const [, , codeSlide] = buildSlides(COMPLETE_DECK, lessonWith(), COURSE);

  assert.deepEqual(codeSlide.blocks, [
    { label: "bash · instalar", lang: "bash", lines: ["composer require --dev behat/behat"] },
    { label: "salida", lang: "", lines: ["- Installing behat/behat"] },
  ]);
  assert.equal(codeSlide.part, null);
});

test("a block longer than a slide continues on the next ones, numbered", () => {
  const longBlock = { label: "php · contexto", lang: "php", lines: Array.from({ length: MAX_CODE_LINES * 2 + 1 }, (_, line) => `línea ${line}`) };
  const lesson = lessonWith({ blocks: { ...lessonWith().blocks, code: [longBlock, ...lessonWith().blocks.code] } });
  const deck = deckWith([
    { section: "instalar", code: 0 },
    { section: "instalar", code: [1, 2] },
    { section: "resumen", keypoints: 0 },
  ]);

  const parts = buildSlides(deck, lesson, COURSE).filter((slide) => slide.blocks?.[0].label === "php · contexto");

  assert.deepEqual(parts.map((slide) => slide.part), [
    { index: 1, total: 3 },
    { index: 2, total: 3 },
    { index: 3, total: 3 },
  ]);
  assert.deepEqual(parts.flatMap((slide) => slide.blocks[0].lines), longBlock.lines);
});

test("it refuses a lesson with a block it cannot convert instead of leaving it out", () => {
  const lesson = lessonWith({ unsupported: [".diagram en #instalar"] });

  assert.throws(() => buildSlides(COMPLETE_DECK, lesson, COURSE), /no se sabe convertir: \.diagram en #instalar/);
});

test("it refuses a deck that leaves out a section, a block, or repeats one", () => {
  const withoutSummary = deckWith([{ section: "instalar", code: [0, 1] }]);
  const repeated = deckWith([
    { section: "instalar", code: [0, 1] },
    { section: "instalar", code: 1 },
    { section: "resumen", keypoints: 0 },
  ]);

  assert.throws(() => buildSlides(withoutSummary, lessonWith(), COURSE), /la sección #resumen no tiene diapositiva[\s\S]*keypoints 0 aparece 0 veces/);
  assert.throws(() => buildSlides(repeated, lessonWith(), COURSE), /code 1 aparece 2 veces/);
});

test("it refuses slides out of the lesson's order or pointing at what is not there", () => {
  const outOfOrder = deckWith([
    { section: "resumen", keypoints: 0 },
    { section: "instalar", code: [0, 1] },
  ]);
  const missing = deckWith([
    { section: "instalar", code: [0, 1, 7] },
    { section: "resumen", keypoints: 0 },
  ]);

  assert.throws(() => buildSlides(outOfOrder, lessonWith(), COURSE), /diapositiva 2: #instalar va fuera del orden/);
  assert.throws(() => buildSlides(missing, lessonWith(), COURSE), /no hay code 7 en la lección/);
});

test("only code slides take several blocks; a table, comparison or summary takes one", () => {
  const lesson = lessonWith({ blocks: { ...lessonWith().blocks, keypoints: [lessonWith().blocks.keypoints[0], { heading: "Otro", items: ["Más."] }] } });
  const twoSummaries = deckWith([
    { section: "instalar", code: [0, 1] },
    { section: "resumen", keypoints: [0, 1] },
  ]);

  assert.throws(() => buildSlides(twoSummaries, lesson, COURSE), /diapositiva 2: keypoints lleva un solo índice/);
});

test("it refuses a slide crowded with points", () => {
  const crowded = deckWith([
    { section: "instalar", points: Array.from({ length: 7 }, (_, point) => `Punto ${point}`) },
    { section: "instalar", code: [0, 1] },
    { section: "resumen", keypoints: 0 },
  ]);

  assert.throws(() => buildSlides(crowded, lessonWith(), COURSE), /7 puntos \(máximo 6\)/);
});

test("the fingerprint follows the lesson's prose and the deck, not the rest of the page", () => {
  const page = (prose, footer) => `<html><body><article class="prose"><p>${prose}</p></article><footer>${footer}</footer></body></html>`;
  const deckText = JSON.stringify(COMPLETE_DECK);
  const original = sourceFingerprint(page("Behat", "2026"), deckText);

  assert.equal(sourceFingerprint(page("Behat", "2027"), deckText), original);
  assert.notEqual(sourceFingerprint(page("Behat 4", "2026"), deckText), original);
  assert.notEqual(sourceFingerprint(page("Behat", "2026"), JSON.stringify(deckWith([]))), original);
});

test("a lesson whose fingerprint changed is listed as stale", () => {
  const registry = { lessons: { "gk-a": { sourceSha256: "aaa" }, "gk-b": { sourceSha256: "bbb" } } };

  assert.deepEqual(staleLessons(registry, { "gk-a": "aaa", "gk-b": "otra" }), ["gk-b"]);
});

test("the slides file and the registry are scripts the page and the generator read back", () => {
  const sandbox = { window: {} };
  const slides = buildSlides(COMPLETE_DECK, lessonWith(), COURSE);
  const registry = { lessons: { "gk-leccion": { data: "tutorials/presentaciones/gk-leccion.js", slides: slides.length, sourceSha256: "abc" } } };
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "presentaciones-")), "presentaciones.js");

  vm.runInNewContext(renderSlidesFile("gk-leccion", slides), sandbox);
  fs.writeFileSync(file, renderRegistryFile(registry));

  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.window.MENTORAI_SLIDES["gk-leccion"])), slides);
  assert.deepEqual(readRegistryFile(file), registry);
  fs.rmSync(path.dirname(file), { recursive: true, force: true });
});
