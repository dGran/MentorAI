"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { lessonSourceFingerprint } = require("../huella-de-leccion.js");

const HERO = '<h1 class="tutorial-hero__title">Título</h1>\n<p class="tutorial-hero__lead">Entradilla sobre BDD</p>';
const lesson = (prose, { hero = HERO, outside = "" } = {}) =>
  `<html><body>${outside}${hero}<article class="prose"><p>${prose}</p></article></body></html>`;
const PRONUNCIATION = { BDD: "be de de" };
const CHECKS = [{ q: "¿Qué es BDD?" }];
const BASE = lessonSourceFingerprint(lesson("Texto"), PRONUNCIATION, CHECKS);

test("cambia si cambia el texto de la lección", () => {
  assert.notEqual(lessonSourceFingerprint(lesson("Texto nuevo"), PRONUNCIATION, CHECKS), BASE);
});

test("cambia si cambia el título o la entradilla, que también se narran", () => {
  const otherLead = HERO.replace("Entradilla sobre BDD", "Otra entradilla sobre BDD");

  assert.notEqual(lessonSourceFingerprint(lesson("Texto", { hero: otherLead }), PRONUNCIATION, CHECKS), BASE);
});

test("cambia si cambia la pronunciación de un término que la lección usa, o sus preguntas de repaso", () => {
  assert.notEqual(lessonSourceFingerprint(lesson("Texto"), { BDD: "bedede" }, CHECKS), BASE);
  assert.notEqual(lessonSourceFingerprint(lesson("Texto"), PRONUNCIATION, [{ q: "Otra" }]), BASE);
});

test("no cambia por un término de pronunciación que la lección no usa", () => {
  assert.equal(lessonSourceFingerprint(lesson("Texto"), { ...PRONUNCIATION, Zzyzx: "sisics" }, CHECKS), BASE);
});

test("cuenta un término de varias palabras aunque lo partan una etiqueta o un salto de línea", () => {
  const split = lesson("Usa <code>GROUP</code>\n  BY aquí");
  const withTerm = (pronunciation) => lessonSourceFingerprint(split, { ...PRONUNCIATION, "GROUP BY": pronunciation }, CHECKS);

  assert.notEqual(withTerm("grup bai"), withTerm("grup bái"));
});

test("no cambia por lo que hay fuera del hero y del artículo", () => {
  assert.equal(lessonSourceFingerprint(lesson("Texto", { outside: "<nav>Menú</nav>" }), PRONUNCIATION, CHECKS), BASE);
});

test("no cambia con saltos de línea CRLF", () => {
  assert.equal(lessonSourceFingerprint(lesson("Texto").replace(/\n/g, "\r\n"), PRONUNCIATION, CHECKS), BASE);
});

test("una lección sin preguntas de repaso da la misma huella que con una lista vacía", () => {
  assert.equal(lessonSourceFingerprint(lesson("Texto"), PRONUNCIATION, undefined), lessonSourceFingerprint(lesson("Texto"), PRONUNCIATION, []));
});
