"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isDeepStrictEqual } = require("node:util");

const { loadRealSite, searchIn } = require("./buscador-sitio.js");
const { casesFor } = require("./buscador-consultas.js");

const site = loadRealSite();
const { PaletteResults, PaletteRows, normalize, searchTerms } = site.MentorAI;
const EVERY_GROUP = new Set(Object.values(PaletteRows.GROUP_IDS));
const SHORT_QUERIES_THAT_ONLY_SEARCH_TITLES = new Map([
  ["Q10", { query: "C#", leftOut: ["go-que-es", "sb-que-es-supabase"] }],
  ["Q30", { query: "go", leftOut: ["go-channels"] }],
]);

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
  const titles = groups.flatMap((group) => Array.from(group.rows, (row) => row.title));

  return { paths: slugsIn("paths"), courses: slugsIn("courses"), articles: slugsIn("articles"), lessons: slugsIn("lessons"), titles };
}

const ARTICLES_FOLLOW_THEIR_PAGE = { isEveryTermRequired: true };

function engineResults(query) {
  const { paths, courses, tutorials } = searchIn(site, query);
  const articles = searchIn(site, query, ARTICLES_FOLLOW_THEIR_PAGE).tutorials;

  return {
    paths,
    courses,
    articles: articles.filter((slug) => !LESSONS.has(slug)),
    lessons: tutorials.filter((slug) => LESSONS.has(slug)),
  };
}

const unused = () => true;
const CASES = casesFor(unused);
const withoutTitles = ({ titles, ...results }) => results;
const hasWordStartingWith = (title, term) => normalize(title).split(/\s+/).some((word) => word.replace(/^[^\p{L}\p{N}#]+/u, "").startsWith(term));

for (const { id, query } of CASES.filter((testCase) => PaletteResults.isContentQuery(testCase.query))) {
  test(`${id} «${query}» gives the same results in the palette as the engine's default search, except Artículos, which requires every term like articulos.html (MEN-100)`, () => {
    const palette = withoutTitles(paletteResults(query));
    const engine = engineResults(query);

    assert.ok(isDeepStrictEqual(palette, engine), `${id}: ${JSON.stringify({ palette, engine })}`);
  });
}

test("the only short queries in the battery are the ones listed as searching titles only", () => {
  const shortCases = CASES.filter((testCase) => !PaletteResults.isContentQuery(testCase.query));

  assert.deepEqual(
    shortCases.map((testCase) => [testCase.id, testCase.query]),
    [...SHORT_QUERIES_THAT_ONLY_SEARCH_TITLES].map(([id, { query }]) => [id, query])
  );
});

const UNPUBLISHED_STATUS = "soon";
const CATALOG_TITLES = [
  ...site.ACADEMIA_TUTORIALS.filter((tutorial) => tutorial.status !== UNPUBLISHED_STATUS),
  ...site.MENTORAI_COURSES,
  ...site.MENTORAI_PATHS,
].map((piece) => piece.title);

const titlesWithEveryTerm = (terms) => CATALOG_TITLES.filter((title) => terms.every((term) => hasWordStartingWith(title, term)));

for (const [id, { query, leftOut }] of SHORT_QUERIES_THAT_ONLY_SEARCH_TITLES) {
  test(`${id} «${query}» only brings pieces whose title has the term, and leaves out what only the rest says`, () => {
    const terms = Array.from(searchTerms(query));
    const palette = paletteResults(query);
    const everywhere = searchIn(site, query).tutorials;
    const inPalette = [...palette.articles, ...palette.lessons];

    assert.deepEqual(Array.from(palette.titles).sort(), titlesWithEveryTerm(terms).sort(), `${id}: titles in the palette vs the catalog`);

    for (const slug of leftOut) {
      assert.ok(everywhere.includes(slug), `${id}: the engine should find ${slug}`);
      assert.ok(!inPalette.includes(slug), `${id}: the palette should leave out ${slug}`);
    }
  });
}
