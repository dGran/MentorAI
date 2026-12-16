"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const vm = require("node:vm");

const DATA_GLOBAL = "MENTORAI_RECORDED_AUDIO";
const FINGERPRINT_ALGORITHM = "sha256";
const JSON_INDENT = 2;

function textFingerprint(chunks, voice) {
  const spoken = chunks.map(({ text, pauseAfterMs }) => [text, pauseAfterMs]);

  return crypto.createHash(FINGERPRINT_ALGORITHM).update(JSON.stringify({ voice, spoken })).digest("hex");
}

function staleLessons(recordings, fingerprintsBySlug) {
  return Object.entries(recordings)
    .filter(([slug, recording]) => fingerprintsBySlug[slug] !== recording.textSha256)
    .map(([slug]) => slug);
}

function renderDataFile(data) {
  return `window.${DATA_GLOBAL} = ${JSON.stringify(data, null, JSON_INDENT)};\n`;
}

function readDataFile(file) {
  if (!fs.existsSync(file)) return { lessons: {} };

  const sandbox = { window: {} };

  vm.runInNewContext(fs.readFileSync(file, "utf8"), sandbox);

  return JSON.parse(JSON.stringify(sandbox.window[DATA_GLOBAL]));
}

module.exports = { textFingerprint, staleLessons, renderDataFile, readDataFile };
