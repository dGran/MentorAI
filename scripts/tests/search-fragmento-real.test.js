"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { loadRealSite } = require("./buscador-sitio.js");
const { casesFor } = require("./buscador-consultas.js");

const site = loadRealSite();
const { SearchEngine, Search } = site.MentorAI;
const ELLIPSIS = "…";
const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const OVERLAPPING = [
  { query: "X-Accel-Buffering", slugs: ["ia-streaming", "pr-sse"], word: "X-Accel-Buffering" },
  { query: "hash_equals", slugs: ["pr-firmas-y-replay", "sec-csrf-moderno"], word: "hash_equals" },
];
const EXTRA_QUERIES = ["docker compose", "kubernetes", "índice btree", "php-fpm", "opcache", "jwt", "redis cache", "c++", "async await", "n+1"];

const withoutMarks = (html) => html.replace(/<\/?mark>/g, "").replace(/&(amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]);
const withoutEllipses = (text) => text.replace(new RegExp(`^${ELLIPSIS}`), "").replace(new RegExp(`${ELLIPSIS}$`), "");

function fragmentsOf(query) {
  const found = SearchEngine.search(query);

  return found.results
    .filter((result) => result.kind === SearchEngine.KINDS.TUTORIAL && result.isContentMatch)
    .map((result) => ({ slug: result.item.slug, fragment: Search.fragmento(result.item.slug, found) }))
    .filter(({ fragment }) => fragment !== "");
}

const bodyOf = (slug) => [site.MENTORAI_SEARCH[slug], site.MentorAI.normalize(site.MENTORAI_SEARCH[slug])];

for (const { query, slugs, word } of OVERLAPPING) {
  test(`«${query}» is marked once when its parts also match, without repeating text`, () => {
    const bySlug = new Map(fragmentsOf(query).map(({ slug, fragment }) => [slug, fragment]));

    for (const slug of slugs) {
      const fragment = bySlug.get(slug);

      assert.ok(fragment, `${slug} has a fragment`);
      assert.ok(fragment.includes(`<mark>${word}</mark>`), `${slug}: ${fragment}`);
      assert.ok(!withoutMarks(fragment).includes(`${word}${word.slice(word.search(/[-_]/) + 1)}`), `${slug}: ${fragment}`);
    }
  });
}

test("the text of every fragment, without its marks, is a stretch of the body", () => {
  const queries = [...OVERLAPPING.map(({ query }) => query), ...EXTRA_QUERIES, ...casesFor(() => true).map(({ query }) => query)];
  let checked = 0;

  for (const query of queries) {
    for (const { slug, fragment } of fragmentsOf(query)) {
      const text = withoutEllipses(withoutMarks(fragment));

      assert.ok(bodyOf(slug).some((body) => body.includes(text)), `«${query}» in ${slug}: ${fragment}`);
      checked += 1;
    }
  }

  assert.ok(checked > 100, `only ${checked} fragments checked`);
});
