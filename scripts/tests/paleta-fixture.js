"use strict";

const { loadSearchWith } = require("./buscador-sitio.js");

const LESSONS_IN_THE_COURSE = 8;
const MATCHING_ARTICLES = 7;
const MATCHING_COURSES = 7;
const FROM_ROOT = "./";
const FROM_A_TUTORIAL = "../";

const tutorial = (slug, fields = {}) => ({
  slug,
  title: `Pieza ${slug}`,
  description: "Sin relación",
  topic: "Varios",
  categories: [],
  tags: [],
  href: `tutorials/${slug}.html`,
  level: "Intermedio",
  minutes: 14,
  icon: "code",
  status: "published",
  ...fields,
});

const lessonSlugs = Array.from({ length: LESSONS_IN_THE_COURSE }, (_, position) => `docker-leccion-${position + 1}`);
const articleSlugs = Array.from({ length: MATCHING_ARTICLES }, (_, position) => `docker-articulo-${position + 1}`);

const TUTORIALS = [
  ...lessonSlugs.map((slug, position) =>
    tutorial(slug, {
      title: position % 2 === 0 ? `Lección ${position + 1}` : `Docker, lección ${position + 1}`,
      tags: ["Docker"],
      minutes: 10 + position,
    })
  ),
  ...articleSlugs.map((slug, position) => tutorial(slug, { title: `Docker suelto ${position + 1}` })),
  tutorial("en-descripcion", { description: "Habla de redes en la descripción" }),
  tutorial("en-cuerpo"),
  tutorial("sin-relacion"),
  tutorial("proximo", { title: "Docker que vendrá", status: "soon" }),
];

const COURSES = [
  { slug: "docker", title: "Docker de verdad", summary: "Contenedores", icon: "code", lessons: lessonSlugs },
  ...Array.from({ length: MATCHING_COURSES - 1 }, (_, position) => ({
    slug: `docker-curso-${position + 1}`,
    title: `Docker extra ${position + 1}`,
    summary: "",
    modules: [{ title: "Único", summary: "", lessons: [] }],
  })),
];

const PATHS = [
  {
    slug: "con-docker",
    title: "Ruta con Docker",
    summary: "",
    icon: "bolt",
    steps: [
      { type: "course", ref: "docker" },
      { type: "article", ref: "docker-articulo-1" },
      { type: "article", ref: "en-cuerpo" },
    ],
  },
];

const CONTENT_INDEX = { "en-cuerpo": "aquí se levanta la red de contenedores con docker y se explica todo" };

function loadPalette({ withContentIndex = true } = {}) {
  const sandbox = loadSearchWith({
    tutorials: TUTORIALS,
    courses: COURSES,
    paths: PATHS,
    index: withContentIndex ? CONTENT_INDEX : null,
  });

  return sandbox.MentorAI;
}

const nothingDone = () => false;

function groupsFor(query, { base = FROM_ROOT, expandedGroups = [], isDone = nothingDone, withContentIndex = true } = {}) {
  const { PaletteResults } = loadPalette({ withContentIndex });
  const found = PaletteResults.search(query);

  return PaletteResults.groupsOf(found, { query, base, expandedGroups: new Set(expandedGroups), isDone });
}

const groupById = (groups, id) => groups.find((group) => group.id === id);
const plain = (value) => JSON.parse(JSON.stringify(value));

module.exports = {
  LESSONS_IN_THE_COURSE,
  lessonSlugs,
  MATCHING_COURSES,
  FROM_ROOT,
  FROM_A_TUTORIAL,
  TUTORIALS,
  COURSES,
  PATHS,
  CONTENT_INDEX,
  loadPalette,
  nothingDone,
  groupsFor,
  groupById,
  plain,
};
