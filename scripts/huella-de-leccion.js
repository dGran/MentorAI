"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { proseOf } = require("./presentacion-leccion.js");

const FINGERPRINT_ALGORITHM = "sha256";
const PRONUNCIATION_GLOBAL = "MENTORAI_PRONUNCIATION";
const CHECKS_GLOBAL = "MENTORAI_CHECKS";

function lessonSourceFingerprint(lessonHtml, pronunciation, checks) {
  const source = JSON.stringify({ prose: proseOf(lessonHtml), pronunciation, checks: checks ?? [] });

  return crypto.createHash(FINGERPRINT_ALGORITHM).update(source).digest("hex");
}

function readGlobal(file, name) {
  const sandbox = { window: {} };

  vm.runInNewContext(fs.readFileSync(file, "utf8"), sandbox);

  return JSON.parse(JSON.stringify(sandbox.window[name] ?? {}));
}

function narrationSources(tutorialsDirectory) {
  return {
    pronunciation: readGlobal(path.join(tutorialsDirectory, "pronunciacion.js"), PRONUNCIATION_GLOBAL),
    checks: readGlobal(path.join(tutorialsDirectory, "checks.js"), CHECKS_GLOBAL),
  };
}

function fingerprintOfLesson(tutorialsDirectory, slug, sources = narrationSources(tutorialsDirectory)) {
  const lessonHtml = fs.readFileSync(path.join(tutorialsDirectory, `${slug}.html`), "utf8");

  return lessonSourceFingerprint(lessonHtml, sources.pronunciation, sources.checks[slug]);
}

module.exports = { lessonSourceFingerprint, narrationSources, fingerprintOfLesson };
