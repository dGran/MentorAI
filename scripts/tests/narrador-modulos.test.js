"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES_DIRECTORY = path.join(__dirname, "..", "..", "assets", "js", "modules");
const NARRATOR_SOURCE = fs.readFileSync(path.join(MODULES_DIRECTORY, "tutorial-audio.js"), "utf8");
const PANEL_SOURCE = fs.readFileSync(path.join(MODULES_DIRECTORY, "audio-panel.js"), "utf8");

function browserWithSpeech() {
  const sandbox = { speechSynthesis: {}, document: {} };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  return sandbox;
}

test("a lesson saved before the audio panel module existed does not offer the narrator", () => {
  const browser = browserWithSpeech();

  vm.runInContext(NARRATOR_SOURCE, browser);

  assert.equal(browser.MentorAI.TutorialAudio.isSupported(), false);
});

test("a lesson with the audio panel module offers the narrator when the browser can speak", () => {
  const browser = browserWithSpeech();

  vm.runInContext(PANEL_SOURCE, browser);
  vm.runInContext(NARRATOR_SOURCE, browser);

  assert.equal(browser.MentorAI.TutorialAudio.isSupported(), true);
});
