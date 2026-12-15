"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { textFingerprint, staleLessons, renderDataFile, readDataFile } = require("../audio-grabado.js");

const VOICE = "es_ES-sharvard-medium:F";
const LESSON_TEXT = [
  { text: "Primeros pasos", pauseAfterMs: 700 },
  { text: "Un párrafo.", pauseAfterMs: 350 },
];

test("the same text and voice always give the same fingerprint", () => {
  assert.equal(textFingerprint(LESSON_TEXT, VOICE), textFingerprint(structuredClone(LESSON_TEXT), VOICE));
});

test("editing a sentence changes the fingerprint", () => {
  const edited = [LESSON_TEXT[0], { text: "Un párrafo distinto.", pauseAfterMs: 350 }];

  assert.notEqual(textFingerprint(edited, VOICE), textFingerprint(LESSON_TEXT, VOICE));
});

test("changing a pause changes the fingerprint", () => {
  const edited = [{ text: "Primeros pasos", pauseAfterMs: 350 }, LESSON_TEXT[1]];

  assert.notEqual(textFingerprint(edited, VOICE), textFingerprint(LESSON_TEXT, VOICE));
});

test("another voice changes the fingerprint", () => {
  assert.notEqual(textFingerprint(LESSON_TEXT, "es_ES-davefx-medium"), textFingerprint(LESSON_TEXT, VOICE));
});

test("only the lessons whose text changed since their audio are stale", () => {
  const recordings = {
    "gk-intacta": { textSha256: "aaa" },
    "gk-editada": { textSha256: "bbb" },
  };

  assert.deepEqual(staleLessons(recordings, { "gk-intacta": "aaa", "gk-editada": "ccc" }), ["gk-editada"]);
});

test("an audio whose lesson no longer has text is stale", () => {
  assert.deepEqual(staleLessons({ "gk-borrada": { textSha256: "aaa" } }, {}), ["gk-borrada"]);
});

test("a lesson without audio is not stale", () => {
  assert.deepEqual(staleLessons({}, { "gk-sin-audio": "aaa" }), []);
});

test("the data file written for the pages reads back the same recordings", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "audio-grabado-"));
  const file = path.join(directory, "audios.js");
  const data = { lessons: { "gk-que-es-bdd": { url: "https://example.test/gk-que-es-bdd.mp3", textSha256: "aaa", seconds: 812.4, bytes: 4096 } } };

  try {
    fs.writeFileSync(file, renderDataFile(data));

    assert.deepEqual(readDataFile(file), data);
    assert.match(fs.readFileSync(file, "utf8"), /^window\.MENTORAI_RECORDED_AUDIO = /);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("a missing data file reads as no recordings", () => {
  assert.deepEqual(readDataFile(path.join(os.tmpdir(), "no-existe-audios.js")), { lessons: {} });
});
