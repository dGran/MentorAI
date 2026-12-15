"use strict";

const vm = require("node:vm");

class FakeAudio {
  constructor() {
    this.listeners = {};
    this.src = "";
    this.currentTime = 0;
    this.duration = NaN;
    this.paused = true;
    this.isPlayRejected = false;
  }

  addEventListener(type, listener) {
    (this.listeners[type] ??= []).push(listener);
  }

  emit(type) {
    (this.listeners[type] ?? []).forEach((listener) => listener({ type }));
  }

  play() {
    this.paused = false;

    return this.isPlayRejected ? Promise.reject(Object.assign(new Error("not allowed"), { name: "NotAllowedError" })) : Promise.resolve();
  }

  pause() {
    this.paused = true;
  }

  removeAttribute(name) {
    if (name === "src") this.src = "";
  }

  load() {}
}

const GLOBALS_BY_MODULE = Object.freeze({ "audio-panel": "AudioPanel", "narration-text": "NarrationText" });

function injectMissingModules(sandbox, names, sourcesByModule) {
  names
    .filter((name) => sourcesByModule[name] && !sandbox.MentorAI[GLOBALS_BY_MODULE[name]])
    .forEach((name) => vm.runInContext(sourcesByModule[name], sandbox));
}

module.exports = { FakeAudio, injectMissingModules };
