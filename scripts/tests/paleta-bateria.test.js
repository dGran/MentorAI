"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isDeepStrictEqual } = require("node:util");

const { loadRealSite, searchIn } = require("./buscador-sitio.js");
const { casesFor } = require("./buscador-consultas.js");

const site = loadRealSite();
const { PaletteResults } = site.MentorAI;
const EVERY_GROUP = new Set(Object.values(PaletteResults.GROUP_IDS));
const SHORT_QUERIES_ONLY_SEARCH_TITLES = { isLimitedToTitles: true };

const slugOf = (row) => row.id.slice(row.id.indexOf(":") + 1);
const lessonsOf = (course) => course.lessons ?? (course.modules ?? []).flatMap((module) => module.lessons ?? []);
const LESSONS = new Set(site.MENTORAI_COURSES.flatMap(lessonsOf));

function paletteResults(query) {
  const groups = PaletteResults.groupsOf(PaletteResults.search(query), {
    query,
    base: "./",
    expandedGroups: EVERY_GROUP,
    isDone: () => false,
  });
  const slugsIn = (id) => Array.from(groups.find((group) => group.id === id)?.rows ?? [], slugOf);

  return { paths: slugsIn("paths"), courses: slugsIn("courses"), articles: slugsIn("articles"), lessons: slugsIn("lessons") };
}

function engineResults(query) {
  const options = PaletteResults.isContentQuery(query) ? {} : SHORT_QUERIES_ONLY_SEARCH_TITLES;
  const { paths, courses, tutorials } = searchIn(site, query, options);
  return {
    paths,
    courses,
    articles: tutorials.filter((slug) => !LESSONS.has(slug)),
    lessons: tutorials.filter((slug) => LESSONS.has(slug)),
  };
}

const unused = () => true;

for (const { id, query } of casesFor(unused)) {
  test(`${id} «${query}» gives the same results in the palette as in the engine`, () => {
    const palette = paletteResults(query);
    const engine = engineResults(query);

    assert.ok(isDeepStrictEqual(palette, engine), `${id}: ${JSON.stringify({ palette, engine })}`);
  });
}

test("a query of 2 characters only searches titles in the palette, so «C#» leaves out what only the body says", () => {
  const { tutorials } = searchIn(site, "C#");
  const palette = paletteResults("C#");

  assert.ok(tutorials.length > 0);
  assert.deepEqual([...palette.articles, ...palette.lessons], []);
});
