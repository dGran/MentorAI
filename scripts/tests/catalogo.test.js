"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { construir, VERSION_DEL_ESQUEMA } = require("../generar-catalogo.js");

const TUTORIAL = {
  slug: "php-fpm",
  title: "PHP-FPM",
  description: "Cómo reparte PHP-FPM las peticiones.",
  href: "tutorials/php-fpm.html",
  categories: ["php"],
  topic: "PHP",
  tags: ["fpm"],
  level: "Intermedio",
  minutes: 12,
  icon: "code",
  status: "published",
  date: "2026-10-01",
  reviewed: "2026-11-01",
  featured: true,
};

const CURSO_CON_MODULOS = {
  slug: "php-a-fondo",
  title: "PHP a fondo",
  summary: "El motor por dentro.",
  level: "Intermedio",
  icon: "code",
  modules: [{ title: "El motor", summary: "Cómo ejecuta.", lessons: ["php-fpm", "opcache"] }],
};

const CURSO_CON_LECCIONES = {
  slug: "git-basico",
  title: "Git básico",
  summary: "Lo justo para empezar.",
  level: "Principiante",
  icon: "git",
  lessons: ["git-commits", "git-ramas"],
};

const RUTA = {
  slug: "backend",
  title: "Backend",
  summary: "De cero a producción.",
  icon: "route",
  steps: [
    { type: "course", ref: "php-a-fondo" },
    { type: "article", ref: "php-fpm" },
  ],
};

const EXAMENES = {
  "php-a-fondo": { passingScore: 70, questions: [{ id: "q1" }, { id: "q2" }] },
  "git-basico": { questions: [] },
};

function catalogo() {
  return JSON.parse(
    construir({ tutoriales: [TUTORIAL], cursos: [CURSO_CON_MODULOS, CURSO_CON_LECCIONES], rutas: [RUTA], examenes: EXAMENES })
  );
}

test("el catálogo lleva la versión del esquema y las tres capas", () => {
  const resultado = catalogo();

  assert.equal(resultado.version, VERSION_DEL_ESQUEMA);
  assert.deepEqual(Object.keys(resultado), ["version", "tutorials", "courses", "paths"]);
});

test("cada tutorial lleva solo los campos que necesita quien lo lee fuera", () => {
  assert.deepEqual(catalogo().tutorials, [
    {
      slug: "php-fpm",
      title: "PHP-FPM",
      description: "Cómo reparte PHP-FPM las peticiones.",
      href: "tutorials/php-fpm.html",
      topic: "PHP",
      categories: ["php"],
      level: "Intermedio",
      minutes: 12,
      status: "published",
      date: "2026-10-01",
    },
  ]);
});

test("un curso con módulos conserva sus módulos y resume su examen", () => {
  const [conModulos] = catalogo().courses;

  assert.deepEqual(conModulos, {
    slug: "php-a-fondo",
    title: "PHP a fondo",
    summary: "El motor por dentro.",
    level: "Intermedio",
    media: [],
    modules: [{ title: "El motor", summary: "Cómo ejecuta.", lessons: ["php-fpm", "opcache"] }],
    exam: { questions: 2, passingScore: 70 },
  });
});

test("un curso con lecciones directas sale como un módulo sin título y sin examen si no hay preguntas", () => {
  const [, conLecciones] = catalogo().courses;

  assert.deepEqual(conLecciones.modules, [{ title: null, summary: null, lessons: ["git-commits", "git-ramas"] }]);
  assert.equal(conLecciones.exam, null);
});

test("un curso lleva los formatos que declara, y una lista vacía si no declara ninguno", () => {
  const conMedios = { ...CURSO_CON_LECCIONES, media: ["audio", "slides"] };
  const { courses } = JSON.parse(construir({ tutoriales: [TUTORIAL], cursos: [CURSO_CON_MODULOS, conMedios], rutas: [RUTA], examenes: EXAMENES }));

  assert.deepEqual(courses.map((curso) => curso.media), [[], ["audio", "slides"]]);
});

test("una ruta conserva el orden y el tipo de sus pasos", () => {
  assert.deepEqual(catalogo().paths, [
    {
      slug: "backend",
      title: "Backend",
      summary: "De cero a producción.",
      steps: [
        { type: "course", ref: "php-a-fondo" },
        { type: "article", ref: "php-fpm" },
      ],
    },
  ]);
});

test("la salida es determinista para poder comprobar si está al día", () => {
  const datos = { tutoriales: [TUTORIAL], cursos: [CURSO_CON_MODULOS], rutas: [RUTA], examenes: EXAMENES };

  assert.equal(construir(datos), construir(datos));
});
