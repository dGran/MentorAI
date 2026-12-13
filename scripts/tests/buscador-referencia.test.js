"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { loadSearchWith, searchIn } = require("./buscador-sitio.js");

const TUTORIALS = [
  {
    slug: "sb-rls",
    title: "Row Level Security en Supabase",
    description: "Políticas por fila",
    href: "tutorials/sb-rls.html",
    topic: "Supabase",
    categories: ["supabase", "seguridad"],
    tags: ["RLS", "Postgres"],
    level: "Intermedio",
    minutes: 19,
    icon: "shield",
    status: "published",
  },
  {
    slug: "sec-autorizacion",
    title: "Autorización: quién puede hacer qué",
    description: "Filtrar en la consulta y denegar por defecto",
    href: "tutorials/sec-autorizacion.html",
    topic: "Seguridad",
    categories: ["seguridad"],
    tags: ["IDOR"],
    level: "Intermedio",
    minutes: 14,
    icon: "shield",
    status: "published",
  },
  {
    slug: "docker-compose",
    title: "Docker Compose para desarrollo",
    description: "Varios contenedores con un fichero",
    href: "tutorials/docker-compose.html",
    topic: "Docker",
    categories: ["devops"],
    tags: ["Compose"],
    level: "Principiante",
    minutes: 12,
    icon: "code",
    status: "published",
  },
  {
    slug: "planes-de-ejecucion",
    title: "Planes de ejecución",
    description: "Cuándo el planificador usa un índice",
    href: "tutorials/planes-de-ejecucion.html",
    topic: "Bases de datos",
    categories: ["bbdd"],
    tags: ["Planificador"],
    level: "Avanzado",
    minutes: 11,
    icon: "database",
    status: "published",
  },
  {
    slug: "indices-btree",
    title: "Índices B-tree",
    description: "Por qué tu consulta es lenta",
    href: "tutorials/indices-btree.html",
    topic: "Bases de datos",
    categories: ["bbdd"],
    tags: ["Índices"],
    level: "Intermedio",
    minutes: 15,
    icon: "database",
    status: "published",
  },
  {
    slug: "consultas-lentas",
    title: "Encontrar la consulta culpable",
    description: "EXPLAIN y el índice que falta",
    href: "tutorials/consultas-lentas.html",
    topic: "Bases de datos",
    categories: ["bbdd"],
    tags: ["EXPLAIN"],
    level: "Avanzado",
    minutes: 13,
    icon: "database",
    status: "published",
  },
  {
    slug: "proximo-supabase",
    title: "Supabase y la próxima versión",
    description: "Aún no publicado",
    href: "tutorials/proximo-supabase.html",
    topic: "Supabase",
    categories: ["supabase"],
    tags: [],
    level: "Intermedio",
    minutes: 10,
    icon: "database",
    status: "soon",
  },
];

const COURSES = [
  {
    slug: "supabase",
    title: "Supabase a fondo",
    summary: "Postgres con todo lo de alrededor: RLS, Auth y Storage",
    icon: "database",
    modules: [{ title: "Base", lessons: ["sb-rls"] }],
  },
  {
    slug: "docker",
    title: "Docker",
    summary: "Contenedores de principio a fin",
    icon: "code",
    lessons: ["docker-compose"],
  },
];

const PATHS = [
  {
    slug: "construir-un-servicio",
    title: "Construir un servicio",
    summary: "Con Docker, índices y Supabase",
    icon: "bolt",
    steps: [
      { type: "course", ref: "docker" },
      { type: "course", ref: "supabase" },
    ],
  },
];

const CONTENT_INDEX = {
  "sb-rls": "las politicas rls filtran cada fila con auth uid y un indice en user id",
  "sec-autorizacion": "postgres puede bajar la idea a la base de datos con row level security de supabase",
  "docker-compose": "un fichero compose levanta postgres y la app juntos",
  "indices-btree": "un arbol b equilibrado ordena las claves del indice",
  "consultas-lentas": "explain analyze ensena el plan y el indice que falta",
  "proximo-supabase": "contenido de supabase que aun no se publica",
};

const DATA = { tutorials: TUTORIALS, courses: COURSES, paths: PATHS };

const loadSite = ({ withContentIndex = true } = {}) => loadSearchWith({ ...DATA, index: withContentIndex ? CONTENT_INDEX : null });

const search = (query, options) => searchIn(loadSite(options), query);

const NOTHING = { paths: [], courses: [], tutorials: [] };
const REFERENCE_QUERIES = [
  {
    query: "supabase",
    expected: { paths: ["construir-un-servicio"], courses: ["supabase"], tutorials: ["sb-rls", "sec-autorizacion"] },
  },
  { query: "rls", expected: { ...NOTHING, courses: ["supabase"], tutorials: ["sb-rls"] } },
  {
    query: "indice",
    expected: { ...NOTHING, paths: ["construir-un-servicio"], tutorials: ["indices-btree", "consultas-lentas", "planes-de-ejecucion", "sb-rls"] },
  },
  { query: "compose docker", expected: { ...NOTHING, courses: ["docker"], tutorials: ["docker-compose"] } },
  {
    query: "ÍNDICES",
    expected: { ...NOTHING, paths: ["construir-un-servicio"], tutorials: ["indices-btree", "consultas-lentas", "planes-de-ejecucion", "sb-rls"] },
  },
  { query: "postgres", expected: { ...NOTHING, courses: ["supabase"], tutorials: ["sb-rls", "sec-autorizacion", "docker-compose"] } },
  { query: "arbol equilibrado", expected: { ...NOTHING, tutorials: ["indices-btree"] } },
  { query: "kubernetes", expected: NOTHING },
];

const piecesOf = ({ paths, courses, tutorials }) => ({ paths, courses, tutorials });

for (const { query, expected } of REFERENCE_QUERIES) {
  test(`the engine keeps its results and order for «${query}»`, () => {
    assert.deepEqual(piecesOf(search(query)), expected);
  });
}

test("metadata matches come before content matches", () => {
  assert.deepEqual(search("postgres").tutorials.slice(1), ["sec-autorizacion", "docker-compose"]);
});

test("a title match comes before a description match even when it is later in the manifest", () => {
  const tutorials = search("indice").tutorials;

  assert.ok(tutorials.indexOf("indices-btree") < tutorials.indexOf("planes-de-ejecucion"));
});

test("unpublished tutorials never appear, not even through their content", () => {
  assert.deepEqual(piecesOf(search("proxima version")), NOTHING);
});

test("before the content index loads, only metadata matches show", () => {
  assert.deepEqual(piecesOf(search("postgres", { withContentIndex: false })), { ...NOTHING, courses: ["supabase"], tutorials: ["sb-rls"] });
  assert.deepEqual(piecesOf(search("arbol equilibrado", { withContentIndex: false })), NOTHING);
});

test("content matches show the excerpt with the term highlighted", () => {
  const { MentorAI } = loadSite();

  assert.match(MentorAI.Search.fragmento("indices-btree", MentorAI.SearchEngine.search("arbol equilibrado")), /<mark>arbol<\/mark>/);
});
