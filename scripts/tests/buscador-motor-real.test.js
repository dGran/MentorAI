"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { loadRealSite, searchIn } = require("./buscador-sitio.js");

const site = loadRealSite();
const MentorAI = site.MentorAI;
const run = (query) => searchIn(site, query);

const MAXIMUM_MILLISECONDS_PER_QUERY = 50;
const RUNS_PER_QUERY = 3;
const TOP_RESULTS = 10;
const MEASURED_QUERIES = [
  "docker",
  "cómo funciona un índice",
  "sql",
  "contenedores",
  "C#",
  "postgr",
  "docker kubernetes",
  "x",
  "c",
  "s",
  "sql c",
  "CI/C/D",
  "CI/C",
  "contenedor c",
  "X-Acce",
];

const published = Array.from(site.ACADEMIA_TUTORIALS).filter((item) => item.status !== "soon");
const metadataOf = (item) =>
  MentorAI.normalize([item.title, item.description, item.topic, ...(item.categories ?? []), ...(item.tags ?? [])].join(" "));
const bodyOf = (item) => MentorAI.normalize(site.MENTORAI_SEARCH[item.slug] ?? "");
const wholeWord = (word) => new RegExp(`(^|[^a-z0-9ñ])${word}([^a-z0-9ñ]|$)`);
const slugsWhere = (isWanted) => published.filter(isWanted).map((item) => item.slug);
const missingFrom = (found, expected) => expected.filter((slug) => !found.includes(slug));

test("plural queries find the lessons that use the singular", () => {
  assert.ok(run("contenedores").tutorials.includes("contenedor-di"));
  assert.ok(run("patrones").tutorials.includes("sd-outbox"));
  assert.ok(run("índices").tutorials.includes("cr-consultas-lentas"));
});

test("cola finds every lesson that talks about colas and leaves the longer words behind", () => {
  const ranked = run("cola").tutorials;
  const aboutQueues = slugsWhere((item) => wholeWord("colas?").test(`${metadataOf(item)} ${bodyOf(item)}`));
  const onlyLongerWords = slugsWhere(
    (item) => /(^|[^a-z0-9ñ])cola[a-zñ]+/.test(`${metadataOf(item)} ${bodyOf(item)}`) && !aboutQueues.includes(item.slug)
  );
  const lastAboutQueues = Math.max(...aboutQueues.map((slug) => ranked.indexOf(slug)));
  const behind = onlyLongerWords.filter((slug) => ranked.includes(slug) && ranked.indexOf(slug) < lastAboutQueues);

  assert.deepEqual(missingFrom(ranked, aboutQueues), []);
  assert.deepEqual(behind, []);
});

test("a word typed halfway keeps finding the titles that start with it, even when it is also a whole word", () => {
  assert.deepEqual(missingFrom(run("serv").tutorials, ["pr-sse", "inf-servidor-por-dentro"]), []);
  assert.deepEqual(missingFrom(run("sent").tutorials, ["sentry-a-fondo"]), []);
  assert.deepEqual(missingFrom(run("resp").tutorials, ["pr-streaming-http"]), []);
});

test("abajo does not find the lessons that only say trabajo", () => {
  const onlyTrabajo = slugsWhere((item) => {
    const text = `${metadataOf(item)} ${bodyOf(item)}`;

    return wholeWord("trabajos?").test(text) && !wholeWord("abajo").test(text);
  });
  const found = run("abajo").tutorials;

  assert.ok(onlyTrabajo.length > 0);
  assert.deepEqual(onlyTrabajo.filter((slug) => found.includes(slug)), []);
});

test("when every term is frequent, the lessons with every term come first", () => {
  for (const query of ["errores en produccion", "api rest", "base de datos", "tipos en php"]) {
    const withEveryTerm = Array.from(MentorAI.searchTerms(query))
      .map((term) => run(term).tutorials)
      .reduce((common, found) => common.filter((slug) => found.includes(slug)));
    const topResults = run(query).tutorials.slice(0, TOP_RESULTS);
    const withoutEveryTerm = topResults.filter((slug) => !withEveryTerm.includes(slug));

    assert.ok(withEveryTerm.length >= TOP_RESULTS, query);
    assert.deepEqual(withoutEveryTerm, [], query);
  }
});

test("sql finds the lessons that only say MySQL or PostgreSQL", () => {
  const onlyCompounds = slugsWhere((item) => {
    const text = `${metadataOf(item)} ${bodyOf(item)}`;

    return wholeWord("(mysql|postgresql)").test(text) && !wholeWord("sql").test(text);
  });

  assert.ok(onlyCompounds.length > 0);
  assert.deepEqual(missingFrom(run("sql").tutorials, onlyCompounds), []);
});

test("go and ia find the lessons that only mention them in the body", () => {
  for (const term of ["go", "ia"]) {
    const onlyInBody = slugsWhere((item) => wholeWord(term).test(bodyOf(item)) && !wholeWord(term).test(metadataOf(item)));

    assert.ok(onlyInBody.length > 0, term);
    assert.deepEqual(missingFrom(run(term).tutorials, onlyInBody), [], term);
  }
});

test("the fragment of «qué es docker» highlights docker", () => {
  const found = MentorAI.SearchEngine.search("qué es docker");
  const fragment = MentorAI.Search.fragmento("k8s-desplegar-tu-app", found);

  assert.deepEqual(Array.from(found.terms), ["docker"]);
  assert.match(fragment, /<mark>docker<\/mark>/i);
});

test("the fragments only highlight what the engine counts as a match: año does not mark tamaño", () => {
  const { SearchEngine, Search } = MentorAI;
  const found = SearchEngine.search("año");
  const highlighted = found.results
    .filter((result) => result.isContentMatch)
    .flatMap(({ item }) => Array.from(Search.fragmento(item.slug, found).matchAll(/<mark>(.*?)<\/mark>/g)))
    .map(([, word]) => MentorAI.normalize(word));

  assert.ok(highlighted.length > 0);
  assert.deepEqual([...highlighted.filter((word) => !word.includes("año"))], []);
});

test("every lesson fragment has a mark, even inside a long token without spaces", () => {
  const { SearchEngine, Search } = MentorAI;
  const characters = [..."abcdefghijklmnopqrstuvwxyz0123456789"];
  const twoCharacters = characters.flatMap((first) => characters.map((second) => `${first}${second}`));
  const queries = [...characters, ...twoCharacters, ".", "php"];
  const withoutMark = queries.flatMap((query) => {
    const found = SearchEngine.search(query);

    return found.results
      .filter(({ kind }) => kind === SearchEngine.KINDS.TUTORIAL)
      .filter(({ item, isContentMatch }) => {
        const fragment = Search.fragmento(item.slug, found);

        return (isContentMatch || fragment !== "") && !fragment.includes("<mark>");
      })
      .map(({ item }) => `${query} ${item.slug}`);
  });

  assert.deepEqual([...withoutMark], []);
});

test("año only finds lessons with ñ", () => {
  const withoutEnye = run("año").tutorials.filter((slug) => {
    const item = published.find((candidate) => candidate.slug === slug);

    return !`${metadataOf(item)} ${bodyOf(item)}`.includes("año");
  });

  assert.deepEqual(withoutEnye, []);
});

test("diseno and espanol, typed without ñ, find the lessons about diseño and español", () => {
  const aboutDesign = slugsWhere((item) => wholeWord("diseño").test(MentorAI.normalize(item.title)));
  const aboutSpanish = slugsWhere((item) => wholeWord("español").test(`${metadataOf(item)} ${bodyOf(item)}`));

  assert.ok(aboutDesign.length > 0 && aboutSpanish.length > 0);
  assert.deepEqual(missingFrom(run("diseno").tutorials, aboutDesign), []);
  assert.deepEqual(missingFrom(run("espanol").tutorials, aboutSpanish), []);
});

test(`a query over the whole index, with its fragments, takes less than ${MAXIMUM_MILLISECONDS_PER_QUERY} ms`, (context) => {
  const freshSite = loadRealSite();
  const preparationStart = performance.now();

  searchIn(freshSite, "preparar");

  const preparation = performance.now() - preparationStart;
  const { SearchEngine, Search } = freshSite.MentorAI;
  const timeOf = (query) => {
    const start = performance.now();
    const found = SearchEngine.search(query);

    for (const { kind, item, isContentMatch } of found.results) {
      if (kind === SearchEngine.KINDS.TUTORIAL && isContentMatch) Search.fragmento(item.slug, found);
    }

    return performance.now() - start;
  };
  const timings = MEASURED_QUERIES.map((query) => ({
    query,
    milliseconds: Math.min(...Array.from({ length: RUNS_PER_QUERY }, () => timeOf(query))),
  }));
  const slowest = timings.reduce((one, other) => (other.milliseconds > one.milliseconds ? other : one));
  const report = `«${slowest.query}» ${slowest.milliseconds.toFixed(1)} ms`;

  context.diagnostic(`first query, with the one-time preparation of the index: ${preparation.toFixed(1)} ms`);
  context.diagnostic(`slowest of ${timings.length} queries, best of ${RUNS_PER_QUERY} runs each: ${report}`);
  assert.ok(slowest.milliseconds < MAXIMUM_MILLISECONDS_PER_QUERY, report);
});
