"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { buildDeck, codeFontSize } = require("../presentacion-pptx.js");

class FakeSlide {
  constructor(options) {
    this.options = options;
    this.texts = [];
    this.shapes = [];
    this.tables = [];
  }

  addText(content, options) {
    this.texts.push({ content, options });
  }

  addShape(shape, options) {
    this.shapes.push({ shape, options });
  }

  addTable(rows, options) {
    this.tables.push({ rows, options });
  }
}

class FakePresentation {
  constructor() {
    this.slides = [];
    this.masters = [];
    this.ShapeType = { rect: "rect" };
  }

  defineSlideMaster(master) {
    this.masters.push(master);
  }

  addSlide(options) {
    const slide = new FakeSlide(options);

    this.slides.push(slide);

    return slide;
  }
}

const SLIDES = [
  { kind: "cover", section: null, title: "Primeros pasos", subtitle: "BDD y Gherkin · Automatizar con Behat" },
  { kind: "points", section: "instalar", title: "Instalar", points: ["Va en `require-dev`.", "No viaja a producción."] },
  { kind: "code", section: "instalar", title: "El contexto", part: { index: 2, total: 3 }, blocks: [{ label: "php · contexto", lang: "php", lines: ["<?php", "", "    return 1;"] }] },
  { kind: "table", section: "salida", title: "Estados", head: ["Estado", "Letra"], rows: [["`passed`", "."]] },
  { kind: "compare", section: "cuando", title: "Cuándo aplicarlo", columns: [{ heading: "Sí", items: ["Uno"] }, { heading: "No", items: ["Dos"] }] },
];

const textOf = (content) => (typeof content === "string" ? content : content.map((run) => run.text).join(""));

test("every slide of the data becomes one slide of the deck, in order and with its title", () => {
  const deck = buildDeck(FakePresentation, SLIDES);

  assert.equal(deck.slides.length, SLIDES.length);
  assert.equal(deck.title, "Primeros pasos");
  assert.equal(textOf(deck.slides[1].texts[0].content), "Instalar");
  assert.equal(textOf(deck.slides[2].texts[0].content), "El contexto (2 de 3)");
});

test("each point is a bulleted paragraph and its code spans keep a monospaced font", () => {
  const [, points] = buildDeck(FakePresentation, SLIDES).slides;
  const runs = points.texts[1].content;

  assert.deepEqual(runs.map((run) => run.text), ["Va en ", "require-dev", ".", "No viaja a producción."]);
  assert.equal(runs[0].options.bullet, true);
  assert.equal(runs[1].options.fontFace, "Courier New");
  assert.equal(runs[2].options.breakLine, true);
  assert.equal(runs[3].options.bullet, true);
});

test("code keeps its lines, its indentation and a monospaced font on a dark panel", () => {
  const [, , code] = buildDeck(FakePresentation, SLIDES).slides;
  const body = code.texts[1];

  assert.equal(body.options.fontFace, "Courier New");
  assert.deepEqual(body.content.map((run) => run.text), ["PHP · CONTEXTO", "<?php", " ", "    return 1;"]);
  assert.deepEqual(body.content.map((run) => run.options.breakLine), [true, true, true, false]);
  assert.equal(code.shapes[0].options.fill.color, "1B1E2B");
});

test("a table keeps its header and its cells, with code spans", () => {
  const [, , , table] = buildDeck(FakePresentation, SLIDES).slides;
  const [header, row] = table.tables[0].rows;

  assert.deepEqual(header.map((cell) => textOf(cell.text)), ["Estado", "Letra"]);
  assert.equal(row[0].text[0].options.fontFace, "Courier New");
});

test("the code font shrinks to fit long or wide blocks without going below a readable size", () => {
  assert.equal(codeFontSize(5, 40), 14);
  assert.ok(codeFontSize(25, 106) <= 12);
  assert.equal(codeFontSize(200, 400), 9);
});
