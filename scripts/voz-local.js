"use strict";

const { spawnSync, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");

const VOICE = Object.freeze({ id: "es_ES-sharvard-medium:F", model: "es_ES-sharvard-medium", speaker: "1" });
const PIPER_VOICES_DIRECTORY = path.join(os.homedir(), ".local", "share", "agent-flow", "piper-voices");
const PIPER_SENTENCE_SILENCE_SECONDS = "0.25";
const ERROR_TAIL_CHARACTERS = 800;
const ROOT = process.cwd();

function run(command, args, input) {
  const result = spawnSync(command, args, { input, encoding: "utf8" });

  if (result.status === 0) return;

  throw new Error(`${command} falló:\n${(result.stderr || result.error?.message || "").slice(-ERROR_TAIL_CHARACTERS)}`);
}

function synthesizeSentence(text, wavFile) {
  run("piper", [
    "--model", VOICE.model, "--data-dir", PIPER_VOICES_DIRECTORY, "--speaker", VOICE.speaker,
    "--sentence-silence", PIPER_SENTENCE_SILENCE_SECONDS, "--output-file", wavFile,
  ], `${text}\n`);
}

function durationSeconds(file) {
  const result = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
  const seconds = Number(result.stdout);

  if (result.status !== 0 || !(seconds > 0)) throw new Error(`ffprobe no pudo medir ${file}:\n${result.stderr ?? ""}`);

  return Number(seconds.toFixed(1));
}

function loadPlaywright() {
  const globalModules = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();

  return require(require.resolve("playwright", { paths: [globalModules] }));
}

function sitePronouncer() {
  const sandbox = { window: {} };
  sandbox.window.window = sandbox.window;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "tutorials", "pronunciacion.js"), "utf8"), sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "assets", "js", "modules", "pronunciation.js"), "utf8"), sandbox.window);

  return sandbox.window.MentorAI.Pronunciation.pronouncer(sandbox.window.MENTORAI_PRONUNCIATION);
}

module.exports = { VOICE, run, synthesizeSentence, durationSeconds, loadPlaywright, sitePronouncer };
