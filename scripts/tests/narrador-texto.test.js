"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { CODE_BLOCK_NOTICE, REVIEW_QUESTIONS_NOTICE, COURSE_EXAM_NOTICE, createReader, readTexts, paragraphs, proseNode } = require("./narrador-fixture.js");

test("the pronunciation dictionary is requested when the button is built", () => {
  const reader = createReader({ nodes: paragraphs("Hola"), dictionary: { SQL: "ese cu ele" } });

  assert.ok(reader.loadDataCalls.some((names) => names.includes("pronunciacion")));
});

test("a dictionary term is replaced by its pronunciation", async () => {
  const texts = await readTexts({ nodes: paragraphs("Aprende SQL hoy"), dictionary: { SQL: "ese cu ele" } });

  assert.deepEqual(texts, ["Aprende ese cu ele hoy"]);
});

test("a term inside a longer word is not replaced", async () => {
  const texts = await readTexts({ nodes: paragraphs("Usa MySQL hoy"), dictionary: { SQL: "ese cu ele" } });

  assert.deepEqual(texts, ["Usa MySQL hoy"]);
});

test("the dictionary distinguishes uppercase from lowercase", async () => {
  const texts = await readTexts({ nodes: paragraphs("Usa sql hoy"), dictionary: { SQL: "ese cu ele" } });

  assert.deepEqual(texts, ["Usa sql hoy"]);
});

test("a term followed by punctuation is replaced", async () => {
  const texts = await readTexts({ nodes: paragraphs("Aprende SQL."), dictionary: { SQL: "ese cu ele" } });

  assert.deepEqual(texts, ["Aprende ese cu ele."]);
});

test("replaced text is not replaced again in the same pass", async () => {
  const texts = await readTexts({ nodes: paragraphs("A y B"), dictionary: { A: "B", B: "C" } });

  assert.deepEqual(texts, ["B y C"]);
});

test("the longest term wins when two terms overlap", async () => {
  const texts = await readTexts({ nodes: paragraphs("Usa Node.js hoy"), dictionary: { Node: "noud", "Node.js": "noud yei es" } });

  assert.deepEqual(texts, ["Usa noud yei es hoy"]);
});

test("the lesson is read unchanged when the dictionary fails to load", async () => {
  const texts = await readTexts({ nodes: paragraphs("Aprende SQL hoy"), isLoadFailing: true });

  assert.deepEqual(texts, ["Aprende SQL hoy"]);
});

test("the lesson is read unchanged when the dictionary global does not exist", async () => {
  const texts = await readTexts({ nodes: paragraphs("Aprende SQL hoy") });

  assert.deepEqual(texts, ["Aprende SQL hoy"]);
});

test("a lesson saved before the pronunciation module existed is read unchanged", async () => {
  const texts = await readTexts({ nodes: paragraphs("Aprende SQL hoy"), dictionary: { SQL: "ese cu ele" }, isPronunciationModuleMissing: true });

  assert.deepEqual(texts, ["Aprende SQL hoy"]);
});

test("the title and the lead come first and the body follows in document order with subheadings", async () => {
  const nodes = [proseNode("h2", "Seccion"), proseNode("p", "Parrafo"), proseNode("h3", "Subseccion"), proseNode("li", "Elemento")];

  const texts = await readTexts({ nodes, hero: { title: "Titulo", lead: "Entradilla" } });

  assert.deepEqual(texts, ["Titulo", "Entradilla", "Seccion", "Parrafo", "Subseccion", "Elemento"]);
});

test("text hidden from assistive technology, like the heading anchor, is not read", async () => {
  const nodes = [proseNode("h2", "Instalar", ["#"]), proseNode("h3", "Configurar", ["#"]), proseNode("p", "Parrafo")];

  const texts = await readTexts({ nodes });

  assert.deepEqual(texts, ["Instalar", "Configurar", "Parrafo"]);
});

test("a code block is announced instead of read", async () => {
  const nodes = [proseNode("p", "Antes"), proseNode("code", "const secret = 1;"), proseNode("p", "Despues")];

  const texts = await readTexts({ nodes });

  assert.deepEqual(texts, ["Antes", CODE_BLOCK_NOTICE, "Despues"]);
});

test("a term that is part of a command, a path or a variable is not replaced", async () => {
  const texts = await readTexts({
    nodes: paragraphs("Ejecuta cache:clear", "Edita config/cache.php", "Lee $request->input()", "Instala build-essential"),
    dictionary: { cache: "caché", request: "ricuést", build: "bild" },
  });

  assert.deepEqual(texts, ["Ejecuta cache:clear", "Edita config/cache.php", "Lee $request->input()", "Instala build-essential"]);
});

test("a file extension in the dictionary is replaced after any file name", async () => {
  const texts = await readTexts({
    nodes: paragraphs("Abre cupones.feature y envio.feature:7", "Guarda los .feature", "Edita config/cache.php"),
    dictionary: { ".feature": "punto fícher", cache: "caché" },
  });

  assert.deepEqual(texts, ["Abre cupones punto fícher y envio punto fícher:7", "Guarda los punto fícher", "Edita config/cache.php"]);
});

test("a term at the end of a sentence is still replaced", async () => {
  const texts = await readTexts({ nodes: paragraphs("Vacía la cache. Y sigue."), dictionary: { cache: "caché" } });

  assert.deepEqual(texts, ["Vacía la caché. Y sigue."]);
});

test("consecutive code blocks are announced once", async () => {
  const nodes = [proseNode("p", "Antes"), proseNode("code", "composer install"), proseNode("code", "vendor/bin/behat"), proseNode("p", "Despues")];

  const texts = await readTexts({ nodes });

  assert.deepEqual(texts, ["Antes", CODE_BLOCK_NOTICE, "Despues"]);
});

test("the audio generator gets the same sentences and pauses the narrator reads", async () => {
  const options = { hero: { title: "Titulo" }, nodes: [proseNode("h2", "Seccion"), proseNode("p", "Aprende SQL hoy")], dictionary: { SQL: "ese cu ele" } };
  const reader = createReader(options);

  await reader.start();

  const narration = reader.narrationText();

  assert.deepEqual(narration.map((chunk) => chunk.text), reader.readEverything());
  assert.deepEqual(narration.map((chunk) => chunk.pauseAfterMs), [700, 700, 350]);
});

test("the review questions are announced instead of read", async () => {
  const nodes = [
    proseNode("p", "Antes"),
    proseNode("check", "Comprueba lo que te llevas Pregunta Opcion a Opcion b"),
    proseNode("h2", "Comprueba lo que te llevas", [], "check"),
    proseNode("p", "Pregunta", [], "check"),
    proseNode("li", "Opcion a", [], "check"),
  ];

  assert.deepEqual(await readTexts({ nodes }), ["Antes", REVIEW_QUESTIONS_NOTICE]);
});

test("the course exam is announced instead of read", async () => {
  const nodes = [
    proseNode("p", "Resumen"),
    proseNode("quiz", "Examen Pregunta Opcion a"),
    proseNode("h3", "Pregunta", [], "quiz"),
    proseNode("li", "Opcion a", [], "quiz"),
  ];

  assert.deepEqual(await readTexts({ nodes }), ["Resumen", COURSE_EXAM_NOTICE]);
});

