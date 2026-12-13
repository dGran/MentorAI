"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { loadSearchWith, searchIn } = require("./buscador-sitio.js");

const tutorial = (slug, fields = {}) => ({
  slug,
  title: `Pieza ${slug}`,
  description: "Sin relación",
  topic: "Varios",
  categories: [],
  tags: [],
  href: `tutorials/${slug}.html`,
  status: "published",
  ...fields,
});

const search = (data, query) => searchIn(loadSearchWith(data), query);

const RANKING_TUTORIALS = [
  tutorial("en-cuerpo"),
  tutorial("en-descripcion", { description: "La replicación explicada" }),
  tutorial("en-categoria", { categories: ["replicacion"] }),
  tutorial("en-tema", { topic: "Replicación" }),
  tutorial("en-etiquetas", { tags: ["Replicación"] }),
  tutorial("en-titulo", { title: "Replicación de datos" }),
];

const RANKING_INDEX = { "en-cuerpo": "aquí se habla de replicación entre nodos" };

test("a match in the title ranks first, then tags, topic or categories, then the description, then the body", () => {
  const ranked = search({ tutorials: RANKING_TUTORIALS, index: RANKING_INDEX }, "replicacion").tutorials;
  const keysTier = ranked.slice(1, 4);

  assert.equal(ranked[0], "en-titulo");
  assert.deepEqual([...keysTier].sort(), ["en-categoria", "en-etiquetas", "en-tema"]);
  assert.deepEqual(ranked.slice(4), ["en-descripcion", "en-cuerpo"]);
});

test("a whole word ranks before a word that only starts with the term", () => {
  const tutorials = [tutorial("prefijo", { title: "Replicación de datos" }), tutorial("entera", { title: "Una réplica de datos" })];

  assert.deepEqual(search({ tutorials }, "replica").tutorials, ["entera", "prefijo"]);
});

test("the words of a query can be split between the metadata and the body", () => {
  const fillerSoNeitherTermIsFrequent = ["redes", "tests", "colas", "cache"].map((slug) => tutorial(slug));
  const tutorials = [
    tutorial("desplegar", { topic: "Kubernetes" }),
    tutorial("solo-docker", { title: "Docker" }),
    ...fillerSoNeitherTermIsFrequent,
  ];
  const index = { desplegar: "construyes la imagen con docker y la subes" };

  assert.deepEqual(search({ tutorials, index }, "docker kubernetes").tutorials, ["desplegar"]);
});

test("plural and singular find each other", () => {
  const tutorials = [
    tutorial("singulares", { title: "El patrón outbox y el contenedor de DI" }),
    tutorial("plurales", { title: "Patrones y contenedores" }),
    tutorial("indices", { description: "Por qué falta el índice" }),
  ];

  for (const query of ["patron", "patrones", "contenedor", "contenedores"]) {
    assert.deepEqual([...search({ tutorials }, query).tutorials].sort(), ["plurales", "singulares"], query);
  }

  assert.deepEqual(search({ tutorials }, "índices").tutorials, ["indices"]);
});

test("the light plural reduction has no dictionary: irregular plurals do not meet", () => {
  const tutorials = [tutorial("lapices", { title: "Lápices de colores" }), tutorial("consultas", { title: "Queries lentas" })];

  assert.deepEqual(search({ tutorials }, "lapiz").tutorials, []);
  assert.deepEqual(search({ tutorials }, "query").tutorials, []);
});

test("terms written together find the hyphenated word and the end of a compound", () => {
  const tutorials = [tutorial("arbol", { title: "Índices B-tree" }), tutorial("texto", { title: "Búsqueda full-text" })];
  const index = { texto: "un campo tsvector con su índice GIN y MySQL o PostgreSQL" };

  assert.deepEqual(search({ tutorials, index }, "btree").tutorials, ["arbol"]);
  assert.deepEqual(search({ tutorials, index }, "vector").tutorials, ["texto"]);
  assert.deepEqual(search({ tutorials, index }, "sql").tutorials, ["texto"]);
});

const COURSE_TUTORIALS = [
  tutorial("go-channels", { title: "Channels y select" }),
  tutorial("sd-consenso", { title: "Consenso entre nodos" }),
];

const COURSES = [
  { slug: "go", title: "Go", summary: "El lenguaje", modules: [{ title: "Concurrencia", summary: "", lessons: ["go-channels"] }] },
  {
    slug: "sistemas-distribuidos",
    title: "Sistemas distribuidos",
    summary: "Servicios que se hablan",
    modules: [{ title: "Sobrevivir al fallo", summary: "", lessons: ["sd-consenso"] }],
  },
  { slug: "k8s-para-devs", title: "Kubernetes para desarrolladores", summary: "Desplegar", lessons: [] },
];

const PATHS = [{ slug: "mas-alla-de-php", title: "Otro lenguaje", summary: "Salir", steps: [{ type: "course", ref: "go" }] }];

test("courses are found by their slug, their module titles and the titles of their lessons", () => {
  const data = { tutorials: COURSE_TUTORIALS, courses: COURSES, paths: PATHS };

  assert.deepEqual(search(data, "k8s").courses, ["k8s-para-devs"]);
  assert.deepEqual(search(data, "sobrevivir al fallo").courses, ["sistemas-distribuidos"]);
  assert.deepEqual(search(data, "select").courses, ["go"]);
});

test("paths are found by their slug and the titles of their steps", () => {
  const data = { tutorials: COURSE_TUTORIALS, courses: COURSES, paths: PATHS };

  assert.deepEqual(search(data, "mas alla").paths, ["mas-alla-de-php"]);
  assert.deepEqual(search(data, "go").paths, ["mas-alla-de-php"]);
});

test("a lesson is found by its slug", () => {
  assert.deepEqual(search({ tutorials: COURSE_TUTORIALS }, "sd-consenso").tutorials, ["sd-consenso"]);
});

test("two-character terms search the body as whole words", () => {
  const tutorials = [tutorial("lenguajes"), tutorial("buscadores")];
  const index = { lenguajes: "escrito en go, java/c# y con algo de ia", buscadores: "busca en google y en iam" };

  assert.deepEqual(search({ tutorials, index }, "go").tutorials, ["lenguajes"]);
  assert.deepEqual(search({ tutorials, index }, "C#").tutorials, ["lenguajes"]);
  assert.deepEqual(search({ tutorials, index }, "ia").tutorials, ["lenguajes"]);
});

test("question words are empty words", () => {
  const { MentorAI } = loadSearchWith({ tutorials: [] });

  assert.deepEqual(Array.from(MentorAI.searchTerms("¿Cómo es? ¿Qué? ¿Cuál?")), []);
  assert.deepEqual(Array.from(MentorAI.searchTerms("¿Cuál es el mejor índice?")), ["mejor", "indice"]);
});

test("one-letter conjunctions and prepositions are empty words", () => {
  const { MentorAI } = loadSearchWith({ tutorials: [] });

  assert.deepEqual(Array.from(MentorAI.searchTerms("a e o u y")), []);
});

test("the search says whether the body of the lessons was searched", () => {
  const tutorials = [tutorial("pieza")];

  assert.equal(loadSearchWith({ tutorials }).MentorAI.SearchEngine.search("pieza").isBodySearched, false);
  assert.equal(loadSearchWith({ tutorials, index: { pieza: "texto" } }).MentorAI.SearchEngine.search("pieza").isBodySearched, true);
});

test("the fragment highlights every term present, not only the first", () => {
  const { MentorAI } = loadSearchWith({ tutorials: [], index: { pieza: "levanta Docker y después Compose con un fichero" } });

  assert.equal(
    MentorAI.Search.fragmento("pieza", MentorAI.SearchEngine.search("docker compose kubernetes")),
    "levanta <mark>Docker</mark> y después <mark>Compose</mark> con un fichero"
  );
});

test("the fragment highlights a hyphenated word found by its terms written together", () => {
  const { MentorAI } = loadSearchWith({ tutorials: [], index: { arbol: "un índice B-tree ordena las claves" } });

  assert.equal(MentorAI.Search.fragmento("arbol", MentorAI.SearchEngine.search("btree")), "un índice <mark>B-tree</mark> ordena las claves");
});

test("a query with ñ only finds ñ, and one without ñ finds both n and ñ", () => {
  const tutorials = [
    tutorial("anos", { title: "Diez años de PHP" }),
    tutorial("anomalias", { title: "Anomalías en dos terminales" }),
    tutorial("diseno", { title: "Diseño de URLs en español" }),
  ];

  assert.deepEqual(search({ tutorials }, "año").tutorials, ["anos"]);
  assert.deepEqual(search({ tutorials }, "diseno").tutorials, ["diseno"]);
  assert.deepEqual(search({ tutorials }, "espanol").tutorials, ["diseno"]);
});

test("a search limited to titles ignores the keys, the description, the contents and the body", () => {
  const tutorials = [
    tutorial("en-titulo", { title: "Replicación de datos" }),
    tutorial("en-descripcion", { description: "La replicación explicada" }),
    tutorial("en-etiquetas", { tags: ["Replicación"] }),
    tutorial("en-cuerpo"),
  ];
  const courses = [
    { slug: "con-leccion", title: "Datos", summary: "Replicación", modules: [{ title: "Replicación", summary: "", lessons: ["en-titulo"] }] },
    { slug: "replicacion", title: "Replicación a fondo", summary: "", lessons: [] },
  ];
  const index = { "en-cuerpo": "aquí se habla de replicación entre nodos" };
  const sandbox = loadSearchWith({ tutorials, courses, index });

  const limited = searchIn(sandbox, "replicacion", { isLimitedToTitles: true });

  assert.deepEqual(limited.tutorials, ["en-titulo"]);
  assert.deepEqual(limited.courses, ["replicacion"]);
  assert.equal(sandbox.MentorAI.SearchEngine.search("replicacion", { isLimitedToTitles: true }).isBodySearched, false);
});
