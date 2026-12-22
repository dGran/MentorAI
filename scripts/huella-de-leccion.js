"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { proseOf } = require("./presentacion-leccion.js");

const FINGERPRINT_ALGORITHM = "sha256";
const PRONUNCIATION_GLOBAL = "MENTORAI_PRONUNCIATION";
const CHECKS_GLOBAL = "MENTORAI_CHECKS";
const HERO_PATTERNS = Object.freeze([/<h1 class="tutorial-hero__title"[^>]*>[\s\S]*?<\/h1>/, /<p class="tutorial-hero__lead"[^>]*>[\s\S]*?<\/p>/]);

function heroOf(lessonHtml) {
  return HERO_PATTERNS.map((pattern) => lessonHtml.match(pattern)?.[0] ?? "").join("\n");
}

function pronunciationUsedIn(html, pronunciation) {
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

  return Object.fromEntries(Object.entries(pronunciation).filter(([term]) => html.includes(term) || text.includes(term)));
}

function lessonSourceFingerprint(lessonHtml, pronunciation, checks) {
  const normalized = lessonHtml.replace(/\r\n/g, "\n");
  const hero = heroOf(normalized);
  const prose = proseOf(normalized);
  const questions = checks ?? [];
  const narrated = [hero, prose, JSON.stringify(questions)].join("\n");
  const source = JSON.stringify({ hero, prose, pronunciation: pronunciationUsedIn(narrated, pronunciation), checks: questions });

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
