"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { loadSearchWith } = require("./buscador-sitio.js");

const {
  LESSONS_IN_THE_COURSE,
  MATCHING_COURSES,
  lessonSlugs,
  FROM_ROOT,
  FROM_A_TUTORIAL,
  TUTORIALS,
  COURSES,
  PATHS,
  loadPalette,
  nothingDone,
  groupsFor,
  groupById,
  plain,
} = require("./paleta-fixture.js");

const MANY_PATHS = 7;


test("results are grouped in Rutas, Cursos, Artículos and Lecciones, in that order", () => {
  const groups = groupsFor("docker");

  assert.deepEqual(plain(groups.map((group) => group.label)), ["Rutas", "Cursos", "Artículos", "Lecciones"]);
});

test("an empty group is left out", () => {
  const groups = groupsFor("suelto");

  assert.deepEqual(plain(groups.map((group) => group.label)), ["Rutas", "Artículos"]);
});

test("a tutorial that belongs to a course is a lesson and the rest are articles", () => {
  const groups = groupsFor("docker", { expandedGroups: ["lessons"] });
  const lessonIds = groupById(groups, "lessons").rows.map((row) => row.id);
  const articleIds = groupById(groups, "articles").rows.map((row) => row.id);

  assert.ok(lessonIds.every((id) => lessonSlugs.some((slug) => id.endsWith(`:${slug}`))));
  assert.ok(articleIds.every((id) => !lessonSlugs.some((slug) => id.endsWith(`:${slug}`))));
});

test("each group keeps the order of the engine's score", () => {
  const MentorAI = loadPalette();
  const found = MentorAI.PaletteResults.search("docker");
  const engineTutorials = found.results.filter((result) => result.kind === "tutorial").map((result) => result.item.slug);
  const groups = MentorAI.PaletteResults.groupsOf(found, {
    query: "docker",
    base: FROM_ROOT,
    expandedGroups: new Set(["lessons"]),
    isDone: nothingDone,
  });
  const lessonOrder = groupById(groups, "lessons").rows.map((row) => row.id.split(":")[1]);

  assert.deepEqual(
    plain(lessonOrder),
    plain(engineTutorials.filter((slug) => lessonSlugs.includes(slug)))
  );
  assert.notDeepEqual(plain(lessonOrder), lessonSlugs);
});

test("a group shows at most 6 rows and says how many there are in total", () => {
  const lessons = groupById(groupsFor("docker"), "lessons");

  assert.equal(lessons.rows.length, 6);
  assert.equal(lessons.total, LESSONS_IN_THE_COURSE);
});

test("«Ver todos» of Artículos leads to its page with the query", () => {
  const groups = groupsFor("docker");

  assert.equal(groupById(groups, "articles").more.href, "./articulos.html?q=docker");
  assert.equal(groupById(groups, "articles").more.isExpander, false);
  assert.equal(groupById(groupsFor("Docker suelto&"), "articles").more.href, "./articulos.html?q=Docker%20suelto%26");
  assert.equal(groupById(groups, "courses").more.label, "Ver todos (7)");
});

test("«Ver todos» of Cursos expands the group inside the palette, like Lecciones", () => {
  const collapsed = groupById(groupsFor("docker"), "courses");
  const expanded = groupById(groupsFor("docker", { expandedGroups: ["courses"] }), "courses");

  assert.equal(collapsed.more.isExpander, true);
  assert.equal(collapsed.more.href, null);
  assert.equal(expanded.rows.length, MATCHING_COURSES);
  assert.equal(expanded.more, null);
});

test("«Ver todos» of Rutas expands the group inside the palette, like Lecciones", () => {
  const manyPaths = Array.from({ length: MANY_PATHS }, (_, position) => ({
    slug: `docker-ruta-${position + 1}`,
    title: `Ruta Docker ${position + 1}`,
    summary: "",
    icon: "bolt",
    steps: [],
  }));
  const { PaletteResults } = loadSearchWith({ tutorials: TUTORIALS, courses: COURSES, paths: manyPaths }).MentorAI;
  const groupsWith = (expandedGroups) =>
    PaletteResults.groupsOf(PaletteResults.search("docker"), { query: "docker", base: FROM_ROOT, expandedGroups: new Set(expandedGroups), isDone: nothingDone });
  const collapsed = groupById(groupsWith([]), "paths");
  const expanded = groupById(groupsWith(["paths"]), "paths");

  assert.equal(collapsed.rows.length, 6);
  assert.equal(collapsed.more.isExpander, true);
  assert.equal(collapsed.more.href, null);
  assert.equal(expanded.rows.length, MANY_PATHS);
  assert.equal(expanded.more, null);
});

test("a group with 6 results or fewer has no «Ver todos»", () => {
  assert.equal(groupById(groupsFor("docker"), "paths").more, null);
});

test("«Ver todos» of Lecciones expands the group inside the palette instead of leaving", () => {
  const collapsed = groupById(groupsFor("docker"), "lessons");
  const expanded = groupById(groupsFor("docker", { expandedGroups: ["lessons"] }), "lessons");

  assert.equal(collapsed.more.isExpander, true);
  assert.equal(collapsed.more.href, null);
  assert.equal(expanded.rows.length, LESSONS_IN_THE_COURSE);
  assert.equal(expanded.more, null);
});

test("links work from the root and from a tutorial", () => {
  for (const base of [FROM_ROOT, FROM_A_TUTORIAL]) {
    const groups = groupsFor("docker", { base });

    assert.equal(groupById(groups, "paths").rows[0].href, `${base}rutas.html#ruta-con-docker`);
    assert.equal(groupById(groups, "courses").rows.find((row) => row.id === "course:docker").href, `${base}curso.html?slug=docker`);
    assert.equal(groupById(groups, "articles").rows[0].href, `${base}tutorials/${groupById(groups, "articles").rows[0].id.split(":")[1]}.html`);
    assert.equal(groupById(groups, "lessons").rows[0].href, `${base}tutorials/${groupById(groups, "lessons").rows[0].id.split(":")[1]}.html`);
    assert.equal(groupById(groups, "articles").more.href, `${base}articulos.html?q=docker`);
  }
});

test("each row says what it is", () => {
  const isDone = (slug) => ["docker-leccion-1", "docker-leccion-3"].includes(slug);
  const groups = groupsFor("docker", { isDone, expandedGroups: ["lessons"] });
  const detailOf = (groupId, id) => groupById(groups, groupId).rows.find((row) => row.id === id).detail;

  assert.equal(detailOf("lessons", "lesson:docker-leccion-2"), "Docker de verdad · lección 2 de 8 · 11 min");
  assert.equal(detailOf("articles", "article:docker-articulo-1"), "Artículo · 14 min · Intermedio");
  assert.equal(detailOf("courses", "course:docker"), "Curso · 8 lecciones · 2/8 hechas");
  assert.equal(detailOf("paths", "path:con-docker"), "Ruta · 3 pasos");
});

test("a content match shows its fragment with the terms highlighted and a title match does not", () => {
  const articles = groupById(groupsFor("contenedores red"), "articles");
  const inBody = articles.rows.find((row) => row.id === "article:en-cuerpo");

  assert.match(inBody.fragment, /<mark>red<\/mark> de <mark>contenedores<\/mark>/);
  assert.equal(groupById(groupsFor("docker"), "articles").rows[0].fragment, "");
});

test("with 1 or 2 characters only the titles are searched", () => {
  const MentorAI = loadPalette();
  const short = MentorAI.PaletteResults.search("re");
  const slugs = short.results.map((result) => result.item.slug);

  assert.equal(short.isBodySearched, false);
  assert.ok(!slugs.includes("en-descripcion"));
  assert.ok(!slugs.includes("en-cuerpo"));
});

test("with 3 characters or more the description and the body are searched too", () => {
  const slugs = loadPalette().PaletteResults.search("redes").results.map((result) => result.item.slug);

  assert.ok(slugs.includes("en-descripcion"));
});

test("the search ignores accents and capital letters", () => {
  const rowsOf = (query) => plain(groupsFor(query).map((group) => group.rows));

  assert.deepEqual(rowsOf("DÓCKER"), rowsOf("docker"));
});

test("the content status says whether the body is being searched", () => {
  const { PaletteResults, Search } = loadPalette();
  const { CONTENT } = PaletteResults;
  const LOADER = Search.ESTADOS_DE_CARGA;

  assert.equal(PaletteResults.contentStatus("go", LOADER.LISTO), CONTENT.SHORT);
  assert.equal(PaletteResults.contentStatus("docker", LOADER.CARGANDO), CONTENT.LOADING);
  assert.equal(PaletteResults.contentStatus("docker", LOADER.FALLIDO), CONTENT.FAILED);
  assert.equal(PaletteResults.contentStatus("docker", LOADER.LISTO), CONTENT.READY);
  assert.equal(PaletteResults.contentStatus("de la", LOADER.SIN_PEDIR), CONTENT.READY);
});

test("the live region announces how many results there are and of which kind", () => {
  const { PaletteResults } = loadPalette();
  const { CONTENT } = PaletteResults;

  assert.equal(PaletteResults.announcement(groupsFor("docker"), CONTENT.READY), "24 resultados: 1 ruta, 7 cursos, 8 artículos, 8 lecciones");
  assert.equal(PaletteResults.announcement(groupsFor("suelto"), CONTENT.READY), "8 resultados: 1 ruta, 7 artículos");
  assert.equal(PaletteResults.announcement(groupsFor("contenedores red"), CONTENT.READY), "1 resultado: 1 artículo");
  assert.equal(PaletteResults.announcement([], CONTENT.READY), "Sin resultados");
  assert.equal(PaletteResults.announcement([], CONTENT.LOADING), "Buscando dentro del contenido…");
  assert.equal(PaletteResults.announcement([], CONTENT.FAILED), "No se pudo buscar dentro de las lecciones");
  assert.equal(
    PaletteResults.announcement(groupsFor("suelto"), CONTENT.LOADING),
    "8 resultados: 1 ruta, 7 artículos. Buscando dentro del contenido…"
  );
});

test("«Seguir viendo» lists the last 3 pieces in progress, newest first", () => {
  const { PaletteRows } = loadPalette();
  const reading = [
    { slug: "docker-leccion-5", percent: 40, updatedAt: 9 },
    { slug: "docker-leccion-4", percent: 95, updatedAt: 8 },
    { slug: "docker-leccion-3", percent: 30, updatedAt: 7 },
    { slug: "proximo", percent: 30, updatedAt: 6 },
    { slug: "docker-articulo-2", percent: 50, updatedAt: 5 },
    { slug: "docker-leccion-2", percent: 50, updatedAt: 4 },
    { slug: "docker-leccion-1", percent: 60, updatedAt: 3 },
  ];
  const isDone = (slug) => slug === "docker-leccion-3";

  const rows = PaletteRows.recent({ base: FROM_A_TUTORIAL, reading, isDone });

  assert.deepEqual(
    plain(rows.map((row) => row.href)),
    ["../tutorials/docker-leccion-5.html", "../tutorials/docker-articulo-2.html", "../tutorials/docker-leccion-2.html"]
  );
  assert.equal(rows[0].detail, "Docker de verdad · lección 5 de 8 · 14 min");
});

test("the empty palette offers shortcuts to Rutas, Cursos and Artículos", () => {
  const rows = loadPalette().PaletteRows.shortcuts(FROM_A_TUTORIAL);

  assert.deepEqual(
    plain(rows.map((row) => [row.title, row.href])),
    [
      ["Rutas", "../rutas.html"],
      ["Cursos", "../cursos.html"],
      ["Artículos", "../articulos.html"],
    ]
  );
});

test("the shortcuts read the courses once, not once per piece", () => {
  const sandbox = loadSearchWith({ tutorials: TUTORIALS, courses: COURSES, paths: PATHS });
  let reads = 0;

  Object.defineProperty(sandbox, "MENTORAI_COURSES", {
    get: () => {
      reads += 1;

      return COURSES;
    },
  });
  sandbox.MentorAI.PaletteRows.shortcuts(FROM_ROOT);

  assert.ok(reads <= 2, `courses read ${reads} times`);
});

test("an empty query shows «Seguir viendo» and the shortcuts, with nothing preselected", () => {
  const { PaletteResults, Search } = loadPalette();
  const reading = [{ slug: "docker-leccion-2", percent: 40, updatedAt: 1 }];
  const view = PaletteResults.view({
    query: "  ",
    expandedGroups: new Set(),
    loaderState: Search.ESTADOS_DE_CARGA.SIN_PEDIR,
    base: FROM_ROOT,
    reading,
    isDone: nothingDone,
  });

  assert.deepEqual(plain(view.groups.map((group) => [group.id, group.label, group.rows.length])), [
    ["recent", "Seguir viendo", 1],
    ["pages", "Ir a", 3],
  ]);
  assert.equal(view.isPreselected, false);
  assert.equal(view.isEmpty, false);
  assert.equal(view.announcement, "");
});

test("a query shows its groups preselected, and «sin resultados» only once the search is settled", () => {
  const { PaletteResults, Search } = loadPalette();
  const { CARGANDO, LISTO } = Search.ESTADOS_DE_CARGA;
  const viewFor = (query, loaderState) =>
    PaletteResults.view({ query, expandedGroups: new Set(), loaderState, base: FROM_ROOT, reading: [], isDone: nothingDone });

  const docker = viewFor("docker", LISTO);
  assert.equal(docker.isPreselected, true);
  assert.equal(docker.isEmpty, false);
  assert.equal(docker.groups.length, 4);

  assert.equal(viewFor("zzzz", LISTO).isEmpty, true);
  assert.equal(viewFor("zzzz", CARGANDO).isEmpty, false);
  assert.equal(viewFor("zz", LISTO).isEmpty, true);
});

test("the index is only asked for when the query can search the contents", () => {
  const { PaletteResults } = loadPalette();

  assert.equal(PaletteResults.shouldLoadIndex("docker"), true);
  assert.equal(PaletteResults.shouldLoadIndex("go"), false);
  assert.equal(PaletteResults.shouldLoadIndex("de la"), false);
});
