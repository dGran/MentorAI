"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { loadRealSite } = require("./buscador-sitio.js");
const { casesFor } = require("./buscador-consultas.js");

const QUERY_FROM_THE_MEN_95_REVIEW = "api rest";
const INPUT_EVENT = "input";
const HIDDEN_CARD = "is-hidden";

const site = loadRealSite();
const { PaletteResults, PaletteRows, CatalogFilters, CatalogCard } = site.MentorAI;

site.URLSearchParams = URLSearchParams;
site.Event = class {
  constructor(type) {
    this.type = type;
  }
};

const lessonsOf = (course) => course.lessons ?? (course.modules ?? []).flatMap((module) => module.lessons ?? []);
const LESSONS = new Set(site.MENTORAI_COURSES.flatMap(lessonsOf));
const standaloneTutorials = () => site.ACADEMIA_TUTORIALS.filter((tutorial) => !LESSONS.has(tutorial.slug));
const UNPUBLISHED_ARTICLE = {
  slug: "docker-en-produccion",
  title: "Docker en producción",
  description: "Imágenes, healthchecks y despliegues con Docker",
  categories: ["infra"],
  tags: ["docker"],
  level: "Intermedio",
  minutes: 15,
  href: "tutorials/docker-en-produccion.html",
  status: "soon",
};

function fakeCard(tutorial) {
  const classes = new Set();

  return {
    dataset: {
      slug: tutorial.slug,
      search: CatalogCard.searchText(tutorial),
      categories: (tutorial.categories ?? []).join(" "),
      level: tutorial.level ?? "",
      minutes: String(tutorial.minutes ?? ""),
      tags: (tutorial.tags ?? []).join("|"),
    },
    classList: { toggle: (name, isOn) => (isOn ? classes.add(name) : classes.delete(name)), has: (name) => classes.has(name) },
  };
}

function cardsOnTheArticlesPage(query) {
  const listeners = [];
  const input = {
    value: "",
    addEventListener: (event, listener) => {
      if (event === INPUT_EVENT) listeners.push(listener);
    },
    dispatchEvent: (event) => listeners.forEach((listener) => listener(event)),
  };
  const cards = standaloneTutorials().map(fakeCard);

  site.location.search = `?${CatalogFilters.QUERY_PARAM}=${encodeURIComponent(query)}`;
  site.document.getElementById = (id) => (id === "catalog-search" ? input : null);
  CatalogFilters.setCards(cards, null);
  CatalogFilters.wireSearch();

  return cards.filter((card) => !card.classList.has(HIDDEN_CARD)).map((card) => card.dataset.slug);
}

function articlesInThePalette(query) {
  const groups = PaletteResults.groupsOf(PaletteResults.search(query), { query, base: "./", expandedGroups: new Set(), isDone: () => false });
  const articles = groups.find((group) => group.id === PaletteRows.GROUP_IDS.ARTICLES);

  return {
    total: articles?.total ?? 0,
    shown: Array.from(articles?.rows ?? [], (row) => row.id.slice(row.id.indexOf(":") + 1)),
    seeAll: articles?.more ?? null,
  };
}

const CONTENT_QUERIES = [...casesFor(() => true).map((testCase) => testCase.query), QUERY_FROM_THE_MEN_95_REVIEW].filter(PaletteResults.isContentQuery);
const BATTERY = CONTENT_QUERIES.filter(PaletteResults.hasTerms);
const QUERIES_WITHOUT_TERMS = CONTENT_QUERIES.filter((query) => !PaletteResults.hasTerms(query));

for (const query of QUERIES_WITHOUT_TERMS) {
  test(`«${query}» has no terms, so the palette offers no Artículos group nor a link to the page`, () => {
    const palette = articlesInThePalette(query);

    assert.equal(palette.total, 0);
    assert.equal(palette.seeAll, null);
  });
}

for (const query of BATTERY) {
  test(`«${query}»: the palette counts and shows for Artículos the same cards that articulos.html?q= shows`, () => {
    const onThePage = cardsOnTheArticlesPage(query);
    const palette = articlesInThePalette(query);

    assert.equal(palette.total, onThePage.length, JSON.stringify({ palette, onThePage }));
    assert.deepEqual(palette.shown.filter((slug) => !onThePage.includes(slug)), []);

    if (palette.seeAll) {
      assert.equal(palette.seeAll.label, PaletteRows.LABELS.seeAll(onThePage.length));
      assert.match(palette.seeAll.href, new RegExp(`articulos\\.html\\?q=${encodeURIComponent(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    }
  });
}

test("«api rest» announces the cards the page shows and leaves out workers-php, which only the relaxed search finds", () => {
  const palette = articlesInThePalette(QUERY_FROM_THE_MEN_95_REVIEW);

  assert.equal(palette.total, cardsOnTheArticlesPage(QUERY_FROM_THE_MEN_95_REVIEW).length);
  assert.ok(!palette.shown.includes("workers-php"), "workers-php is not on the page, so the palette does not show it");
});

test("an unpublished article that matches the query counts the same in the palette and on the page", () => {
  const realCatalog = site.ACADEMIA_TUTORIALS;

  site.ACADEMIA_TUTORIALS = [...realCatalog, UNPUBLISHED_ARTICLE];

  try {
    const onThePage = cardsOnTheArticlesPage("docker");
    const palette = articlesInThePalette("docker");

    assert.equal(palette.total, onThePage.length, JSON.stringify({ palette, onThePage }));
    assert.ok(!palette.shown.includes(UNPUBLISHED_ARTICLE.slug), "the palette never links to a piece that has no page yet");
  } finally {
    site.ACADEMIA_TUTORIALS = realCatalog;
  }
});
