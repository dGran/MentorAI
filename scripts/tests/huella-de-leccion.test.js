"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { lessonSourceFingerprint } = require("../huella-de-leccion.js");

const lesson = (prose, outside = "") => `<html><body>${outside}<article class="prose"><p>${prose}</p></article></body></html>`;
const PRONUNCIATION = { BDD: "be de de" };
const CHECKS = [{ q: "¿Qué es BDD?" }];
const BASE = lessonSourceFingerprint(lesson("Texto"), PRONUNCIATION, CHECKS);

test("cambia si cambia el texto de la lección", () => {
  assert.notEqual(lessonSourceFingerprint(lesson("Texto nuevo"), PRONUNCIATION, CHECKS), BASE);
});

test("cambia si cambia la pronunciación o las preguntas de repaso", () => {
  assert.notEqual(lessonSourceFingerprint(lesson("Texto"), { BDD: "bedede" }, CHECKS), BASE);
  assert.notEqual(lessonSourceFingerprint(lesson("Texto"), PRONUNCIATION, [{ q: "Otra" }]), BASE);
});

test("no cambia por lo que hay fuera del artículo", () => {
  assert.equal(lessonSourceFingerprint(lesson("Texto", "<nav>Menú</nav>"), PRONUNCIATION, CHECKS), BASE);
});

test("una lección sin preguntas de repaso da la misma huella que con una lista vacía", () => {
  assert.equal(lessonSourceFingerprint(lesson("Texto"), PRONUNCIATION, undefined), lessonSourceFingerprint(lesson("Texto"), PRONUNCIATION, []));
});
