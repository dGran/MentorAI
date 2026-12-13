"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const { construir } = require("../generar-indice.js");

const ROOT = path.join(__dirname, "..", "..");
const SITE_DATA = ["tutorials/manifest.js", "tutorials/courses.js", "tutorials/paths.js"];
const SEARCH_MODULES = ["ui-text.js", "search.js", "search-engine.js"].map((file) => `assets/js/modules/${file}`);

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

function loadRealSite() {
  const sandbox = emptySandbox();

  for (const file of SITE_DATA) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), sandbox, { filename: file });
  }

  vm.runInContext(construir(), sandbox, { filename: "tutorials/search-index.js" });
  runModules(sandbox);

  return sandbox;
}

const slugsOf = (items) => Array.from(items, (item) => item.slug);

function searchIn(sandbox, query) {
  const MentorAI = sandbox.MentorAI;
  const terms = Array.from(MentorAI.searchTerms(query.trim()));

  if (terms.length === 0) return { terms, paths: [], courses: [], tutorials: [] };

  const found = MentorAI.SearchEngine.find(terms);

  return {
    terms,
    paths: slugsOf(found.paths),
    courses: slugsOf(found.courses),
    tutorials: slugsOf([...found.inMetadata, ...found.inContent]),
  };
}

module.exports = { loadSearchWith, loadRealSite, searchIn };
