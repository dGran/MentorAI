"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { loadRealSite, searchIn } = require("./buscador-sitio.js");

const withIndex = loadRealSite();
const withoutIndex = loadRealSite({ withContentIndex: false });
const MentorAI = withIndex.MentorAI;

const SHORTEST_PREFIX = 3;
const SHORTEST_SAMPLED_WORD = 5;
const SAMPLED_WORDS = 150;
const MINIMUM_SHARE_KEPT_BY_A_SHORTER_PREFIX = 0.5;
const COLLAPSED_PAIRS = [
  ["serv", "servi"],
  ["prod", "produ"],
  ["mem", "memo"],
  ["dat", "dato"],
];
const LOST_ON_LOADING = ["com", "pro", "serv", "php testing"];

const published = Array.from(withIndex.ACADEMIA_TUTORIALS).filter((item) => item.status !== "soon");
const metadataWords = [
  ...new Set(published.flatMap((item) => MentorAI.normalize(`${item.title} ${item.description}`).split(/[^a-zñ]+/))),
]
  .filter((word) => word.length >= SHORTEST_SAMPLED_WORD)
  .sort();
const sampleStep = Math.max(1, Math.floor(metadataWords.length / SAMPLED_WORDS));
const sampledWords = metadataWords.filter((word, position) => position % sampleStep === 0);
const prefixesOf = (word) =>
  Array.from({ length: word.length - SHORTEST_PREFIX + 1 }, (unused, extra) => word.slice(0, SHORTEST_PREFIX + extra));

const count = (query) => searchIn(withIndex, query).tutorials.length;

test("loading the content index only adds results, it never removes what metadata already found", () => {
  const twoWordQueries = sampledWords.slice(1).map((word, position) => `${sampledWords[position]} ${word}`);
  const queries = [...new Set([...LOST_ON_LOADING, ...sampledWords.flatMap(prefixesOf), ...twoWordQueries])];
  const lost = queries.flatMap((query) => {
    const after = searchIn(withIndex, query).tutorials;
    const missing = searchIn(withoutIndex, query).tutorials.filter((slug) => !after.includes(slug));

    return missing.length > 0 ? [`${query}: ${missing.length}`] : [];
  });

  assert.deepEqual(lost, []);
});

test("typing one more letter towards an existing word never makes the shorter prefix find much less", () => {
  const isEmptyWord = (prefix) => MentorAI.searchTerms(prefix).length === 0;
  const pairs = [
    ...COLLAPSED_PAIRS,
    ...sampledWords.flatMap((word) => prefixesOf(word).slice(1).map((longer) => [longer.slice(0, -1), longer])),
  ].filter(([shorter]) => !isEmptyWord(shorter));
  const collapsed = pairs.flatMap(([shorter, longer]) => {
    const shorterCount = count(shorter);
    const longerCount = count(longer);
    const hasCollapsed = shorterCount < longerCount * MINIMUM_SHARE_KEPT_BY_A_SHORTER_PREFIX;

    return hasCollapsed ? [`${shorter} ${shorterCount} < ${longer} ${longerCount}`] : [];
  });

  assert.deepEqual(collapsed, []);
});

test("with every term required, as Artículos filters, each result has every term", () => {
  for (const query of ["ejemplo kubernetes", "codigo docker"]) {
    const [first, second] = query.split(" ").map((word) => searchIn(withIndex, word).tutorials);
    const strict = searchIn(withIndex, query, { isEveryTermRequired: true }).tutorials;
    const withoutEveryTerm = strict.filter((slug) => !first.includes(slug) || !second.includes(slug));

    assert.ok(strict.length > 0, query);
    assert.deepEqual(withoutEveryTerm, [], query);
  }
});
