"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createReader, paragraphs } = require("./narrador-fixture.js");

const MODULES_DIRECTORY = path.join(__dirname, "..", "..", "assets", "js", "modules");
const NARRATOR_SOURCE = fs.readFileSync(path.join(MODULES_DIRECTORY, "tutorial-audio.js"), "utf8");
const PANEL_SOURCE = fs.readFileSync(path.join(MODULES_DIRECTORY, "audio-panel.js"), "utf8");

function browserWithSpeech() {
  const sandbox = { speechSynthesis: {}, document: {} };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  return sandbox;
}

test("the narrator is offered whenever the browser can speak, even before the panel module arrives", () => {
  const browser = browserWithSpeech();

  vm.runInContext(NARRATOR_SOURCE, browser);

  assert.equal(browser.MentorAI.TutorialAudio.isSupported(), true);
});

test("a lesson with the audio panel module offers the narrator when the browser can speak", () => {
  const browser = browserWithSpeech();

  vm.runInContext(PANEL_SOURCE, browser);
  vm.runInContext(NARRATOR_SOURCE, browser);

  assert.equal(browser.MentorAI.TutorialAudio.isSupported(), true);
});

test("a lesson saved with the HTML before the audio modules asks the site for them and still reads aloud", async () => {
  const reader = createReader({ hero: { title: "Titulo" }, nodes: paragraphs("Parrafo"), isSavedWithOlderHtml: true });

  await reader.start();

  assert.ok(reader.loadModulesCalls.some((names) => names.includes("audio-panel")));
  assert.notEqual(reader.findPanel(), null);
  assert.equal(reader.spoken[0].text, "Titulo");
});

