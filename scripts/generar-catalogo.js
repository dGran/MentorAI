#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const DESTINO = path.join(ROOT, "tutorials", "catalog.json");
const FICHEROS_DE_DATOS = ["manifest", "courses", "paths", "quizzes"];
const MODO_COMPROBAR = "--comprobar";
const VERSION_DEL_ESQUEMA = 1;
const SANGRIA = 2;

function datosDelSitio() {
  const contexto = { window: {} };

  for (const fichero of FICHEROS_DE_DATOS) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, "tutorials", `${fichero}.js`), "utf8"), contexto);
  }

  return {
    tutoriales: contexto.window.ACADEMIA_TUTORIALS ?? [],
    cursos: contexto.window.MENTORAI_COURSES ?? [],
    rutas: contexto.window.MENTORAI_PATHS ?? [],
    examenes: contexto.window.MENTORAI_QUIZZES ?? {},
  };
}

function tutorial(pieza) {
  return {
    slug: pieza.slug,
    title: pieza.title,
    description: pieza.description,
    href: pieza.href,
    topic: pieza.topic,
    categories: pieza.categories,
    level: pieza.level,
    minutes: pieza.minutes,
    status: pieza.status,
    date: pieza.date,
  };
}

function modulosDe(curso) {
  if (Array.isArray(curso.lessons)) return [{ title: null, summary: null, lessons: curso.lessons }];

  return (curso.modules ?? []).map((modulo) => ({
    title: modulo.title,
    summary: modulo.summary ?? null,
    lessons: modulo.lessons ?? [],
  }));
}

function examenDe(examen) {
  if (!examen?.questions?.length) return null;

  return { questions: examen.questions.length, passingScore: examen.passingScore ?? null };
}

function curso(entrada, examenes) {
  return {
    slug: entrada.slug,
    title: entrada.title,
    summary: entrada.summary,
    level: entrada.level,
    media: entrada.media ?? [],
    modules: modulosDe(entrada),
    exam: examenDe(examenes[entrada.slug]),
  };
}

function ruta(entrada) {
  return {
    slug: entrada.slug,
    title: entrada.title,
    summary: entrada.summary,
    steps: (entrada.steps ?? []).map((paso) => ({ type: paso.type, ref: paso.ref })),
  };
}

function construir(datos) {
  const catalogo = {
    version: VERSION_DEL_ESQUEMA,
    tutorials: datos.tutoriales.map(tutorial),
    courses: datos.cursos.map((entrada) => curso(entrada, datos.examenes)),
    paths: datos.rutas.map(ruta),
  };

  return `${JSON.stringify(catalogo, null, SANGRIA)}\n`;
}

function ejecutar() {
  const contenido = construir(datosDelSitio());
  const actual = fs.existsSync(DESTINO) ? fs.readFileSync(DESTINO, "utf8") : "";

  if (process.argv.includes(MODO_COMPROBAR)) {
    process.exit(actual === contenido ? 0 : 1);
  }

  fs.writeFileSync(DESTINO, contenido);

  const catalogo = JSON.parse(contenido);

  console.log(
    `Catálogo: ${catalogo.tutorials.length} tutoriales, ${catalogo.courses.length} cursos y ` +
      `${catalogo.paths.length} rutas → ${path.relative(ROOT, DESTINO)}`
  );
}

module.exports = { construir, VERSION_DEL_ESQUEMA };

if (require.main === module) ejecutar();
