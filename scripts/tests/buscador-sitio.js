"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const { construir } = require("../generar-indice.js");

const ROOT = path.join(__dirname, "..", "..");
const SITE_DATA = ["tutorials/manifest.js", "tutorials/courses.js", "tutorials/paths.js"];
const SEARCH_MODULES = [
  "ui-text.js",
  "catalog-card.js",
  "catalog-filters.js",
  "search.js",
  "search-engine.js",
  "search-palette-rows.js",
  "search-palette-results.js",
].map((file) => `assets/js/modules/${file}`);

function runModules(sandbox) {
  for (const file of SEARCH_MODULES) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), sandbox, { filename: file });
  }
}

function emptySandbox() {
  const sandbox = { console, location: { pathname: "/index.html" }, document: {} };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  return sandbox;
}

function loadSearchWith({ tutorials, courses = [], paths = [], index = null }) {
  const sandbox = emptySandbox();

  sandbox.ACADEMIA_TUTORIALS = tutorials;
  sandbox.MENTORAI_COURSES = courses;
  sandbox.MENTORAI_PATHS = paths;

  if (index) sandbox.MENTORAI_SEARCH = index;

  runModules(sandbox);

  return sandbox;
}

function loadRealSite({ withContentIndex = true } = {}) {
  const sandbox = emptySandbox();

  for (const file of SITE_DATA) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), sandbox, { filename: file });
  }

  if (withContentIndex) vm.runInContext(construir(), sandbox, { filename: "tutorials/search-index.js" });

  runModules(sandbox);

  return sandbox;
}

const slugsOf = (results) => Array.from(results, (result) => result.item.slug);

function searchIn(sandbox, query, options) {
  const { SearchEngine } = sandbox.MentorAI;
  const found = SearchEngine.search(query, options);
  const groups = SearchEngine.groupByKind(found.results);

  return {
    terms: Array.from(found.terms),
    paths: slugsOf(groups[SearchEngine.KINDS.PATH]),
    courses: slugsOf(groups[SearchEngine.KINDS.COURSE]),
    tutorials: slugsOf(groups[SearchEngine.KINDS.TUTORIAL]),
  };
}

module.exports = { loadSearchWith, loadRealSite, searchIn };
