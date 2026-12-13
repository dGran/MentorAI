"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const ROOT = process.argv[2];
const { construir } = require(path.join(ROOT, "scripts/generar-indice.js"));
const sandbox = { window: {} };
vm.createContext(sandbox);
for (const file of ["tutorials/manifest.js", "tutorials/courses.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), sandbox);
const manifest = sandbox.window.ACADEMIA_TUTORIALS;
const courses = sandbox.window.MENTORAI_COURSES;
const lessons = new Set(courses.flatMap((course) => (course.modules ? course.modules.flatMap((module) => module.lessons ?? []) : course.lessons ?? [])));
const articles = manifest.filter((tutorial) => !lessons.has(tutorial.slug) && tutorial.status !== "soon");
const indexSandbox = { window: {} }; vm.createContext(indexSandbox); vm.runInContext(construir(), indexSandbox); const index = indexSandbox.window.MENTORAI_SEARCH || indexSandbox.window[Object.keys(indexSandbox.window)[0]];
const norm = (text) => String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const meta = (tutorial) => norm([tutorial.title, tutorial.summary, tutorial.description, ...(tutorial.tags ?? []), ...(tutorial.categories ?? [])].join(" "));
const body = (slug) => norm(typeof index[slug] === "string" ? index[slug] : JSON.stringify(index[slug] ?? ""));
const out = { articleCount: articles.length, indexKeys: Object.keys(index).length, queries: {} };
for (const query of process.argv.slice(3)) {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  const all = articles.filter((tutorial) => terms.every((term) => meta(tutorial).includes(term) || body(tutorial.slug).includes(term)));
  const metaOnly = articles.filter((tutorial) => terms.every((term) => meta(tutorial).includes(term)));
  out.queries[query] = { naiveAll: all.map((tutorial) => tutorial.slug), metaOnly: metaOnly.map((tutorial) => tutorial.slug) };
}
console.log(JSON.stringify(out, null, 1));
