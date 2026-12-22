#!/usr/bin/env node
/* ============================================================
   MentorAI — Validador del catálogo
   ------------------------------------------------------------
   Formaliza los chequeos que se hacían a mano en cada sesión. Node puro,
   sin dependencias, solo lectura.

     node scripts/validar.js

   Sale con código 1 si hay errores, para poder usarlo como paso previo a
   un commit o como GitHub Action sobre los PR.
   ============================================================ */

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");
const reglas = require("./reglas-del-catalogo");
const { mediaProblems } = require("./validar-medios");
const { narrationSources, fingerprintOfLesson } = require("./huella-de-leccion");
const { sourceFingerprint } = require("./presentacion-leccion");

const ROOT = path.join(__dirname, "..");
const errores = [];
const avisos = [];

const error = (mensaje) => errores.push(mensaje);
const aviso = (mensaje) => avisos.push(mensaje);

function leer(relativo) {
  return fs.readFileSync(path.join(ROOT, relativo), "utf8");
}

function existe(relativo) {
  return fs.existsSync(path.join(ROOT, relativo));
}

function htmlDelCatalogo() {
  const raiz = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html"));
  const tutoriales = fs
    .readdirSync(path.join(ROOT, "tutorials"))
    .filter((f) => f.endsWith(".html"))
    .map((f) => path.join("tutorials", f));

  return [...raiz, ...tutoriales];
}

/* ---------- Carga de los datos ---------- */

const datos = { window: {} };

for (const fichero of ["manifest", "courses", "paths", "quizzes", "checks", "practica"]) {
  try {
    vm.runInNewContext(leer(`tutorials/${fichero}.js`), datos);
  } catch (fallo) {
    error(`tutorials/${fichero}.js no se puede evaluar: ${fallo.message}`);
  }
}

const manifest = datos.window.ACADEMIA_TUTORIALS ?? [];
const cursos = datos.window.MENTORAI_COURSES ?? [];
const rutas = datos.window.MENTORAI_PATHS ?? [];
const examenes = datos.window.MENTORAI_QUIZZES ?? {};
const checks = datos.window.MENTORAI_CHECKS ?? {};
const practica = datos.window.MENTORAI_PRACTICE ?? {};

const slugs = new Set(manifest.map((t) => t.slug));
const slugsDeCurso = new Set(cursos.map((c) => c.slug));

function leccionesDe(curso) {
  if (Array.isArray(curso.lessons)) return curso.lessons;

  return (curso.modules ?? []).flatMap((modulo) => modulo.lessons ?? []);
}

/* ---------- 1. Sintaxis de todo el JS ---------- */

function validarSintaxis() {
  const ficheros = [
    ...fs.readdirSync(path.join(ROOT, "assets/js/modules")).map((f) => `assets/js/modules/${f}`),
    ...fs.readdirSync(path.join(ROOT, "tutorials")).filter((f) => f.endsWith(".js")).map((f) => `tutorials/${f}`),
    "sw.js",
  ];

  for (const fichero of ficheros) {
    try {
      execFileSync("node", ["--check", path.join(ROOT, fichero)], { stdio: "pipe" });
    } catch (fallo) {
      error(`${fichero}: error de sintaxis`);
    }
  }
}

/* ---------- 2. Manifiesto ---------- */

function validarRevision(tutorial) {
  reglas.problemasDeRevision(tutorial, reglas.diaLocal()).forEach(error);
}

function validarManifest() {
  const vistos = new Set();

  for (const tutorial of manifest) {
    if (vistos.has(tutorial.slug)) error(`manifest: slug duplicado «${tutorial.slug}»`);
    vistos.add(tutorial.slug);

    if (tutorial.status !== "soon" && !existe(tutorial.href)) {
      error(`manifest: «${tutorial.slug}» apunta a ${tutorial.href}, que no existe`);
    }

    for (const campo of ["title", "description", "href", "categories"]) {
      if (!tutorial[campo]) error(`manifest: «${tutorial.slug}» sin ${campo}`);
    }

    validarRevision(tutorial);
  }

  /* El badge "Nuevo" solo se pinta en el catálogo, y el catálogo deja fuera
     lo que ya es lección de un curso: ahí el flag no se ve nunca. */
  const enCurso = new Set(cursos.flatMap(leccionesDe));
  const destacados = manifest.filter((t) => t.featured);

  for (const tutorial of destacados) {
    if (enCurso.has(tutorial.slug)) {
      aviso(`manifest: «${tutorial.slug}» está marcado featured, pero es lección de un curso y ese badge no llega a verse`);
    }
  }

  const sueltosDestacados = destacados.filter((t) => !enCurso.has(t.slug)).length;

  if (sueltosDestacados > 1) {
    aviso(`manifest: ${sueltosDestacados} artículos sueltos marcados featured (el badge "Nuevo" pierde sentido si son varios)`);
  }

  /* Una categoría con un solo tutorial casi siempre es una errata o un
     sinónimo de otra que ya existe («bases-de-datos» frente a «bbdd»).
     Hoy no salta ninguna: está para que salte el día que se cuele. */
  const porCategoria = {};

  for (const tutorial of manifest) {
    for (const categoria of tutorial.categories ?? []) {
      porCategoria[categoria] = (porCategoria[categoria] ?? 0) + 1;
    }
  }

  for (const [categoria, cuantos] of Object.entries(porCategoria)) {
    if (cuantos > 1) continue;

    aviso(
      `manifest: la categoría «${categoria}» solo la usa un tutorial. ` +
        `¿Es una errata o un sinónimo de alguna de: ${Object.keys(porCategoria)
          .filter((otra) => otra !== categoria)
          .join(", ")}?`
    );
  }

  const huerfanos = fs
    .readdirSync(path.join(ROOT, "tutorials"))
    .filter((f) => f.endsWith(".html") && !f.startsWith("_"))
    .map((f) => f.replace(/\.html$/, ""))
    .filter((slug) => !slugs.has(slug));

  for (const slug of huerfanos) {
    error(`tutorials/${slug}.html existe pero no está en el manifiesto`);
  }
}

/* ---------- 3. Cursos y rutas ---------- */

function validarNivelDeCurso(curso, lecciones) {
  if (!slugs.has(lecciones[0])) return;

  const nivelesDeLecciones = lecciones.map((slug) => manifest.find((tutorial) => tutorial.slug === slug)?.level);
  const esperado = reglas.nivelDeCurso(nivelesDeLecciones);

  if (curso.level === esperado) return;

  aviso(`courses: «${curso.slug}» es «${curso.level}», pero empieza en una lección «${esperado}»: el nivel de un curso es desde dónde se puede empezar`);
}

function validarCursosYRutas() {
  for (const curso of cursos) {
    const lecciones = leccionesDe(curso);

    if (lecciones.length === 0) error(`courses: «${curso.slug}» no tiene lecciones`);

    for (const slug of lecciones) {
      if (slugs.has(slug)) continue;

      aviso(`courses: «${curso.slug}» tiene «${slug}» planificada (sin escribir todavía)`);
    }

    validarNivelDeCurso(curso, lecciones);
  }

  for (const ruta of rutas) {
    for (const paso of ruta.steps ?? []) {
      const conocido = paso.type === "course" ? slugsDeCurso.has(paso.ref) : slugs.has(paso.ref);

      if (!conocido) error(`paths: la ruta «${ruta.slug}» referencia ${paso.type} «${paso.ref}», que no existe`);
    }
  }
}

/* ---------- 4. Exámenes y comprobaciones ----------
   El sesgo de posición es el fallo que ya se coló tres veces: la IA tiende
   a poner la correcta siempre en el mismo sitio al generar. */

const MAXIMO_MISMA_POSICION = 45;
const MINIMO_PARA_MEDIR_GRUPO = 12;
const MAXIMO_CORRECTA_MAS_LARGA = 40;
const MINIMO_PARA_MEDIR_LONGITUD = 5;
const MAXIMO_MISMO_PUESTO_DE_LONGITUD = 45;
const MAXIMO_CON_PISTA_DE_FORMA = 10;
const resumenDeLongitud = [];

function laCorrectaEsLaMasLarga(pregunta) {
  const longitudes = (pregunta.o ?? []).map((opcion) => String(opcion).length);
  const correcta = longitudes[pregunta.a];

  return longitudes.filter((longitud) => longitud >= correcta).length === 1;
}

function exigirLongitudesSinSesgo(nombre, masLargas, total) {
  const porcentaje = Math.round((masLargas / total) * 100);

  if (porcentaje <= MAXIMO_CORRECTA_MAS_LARGA) return;

  error(
    `${nombre}: la respuesta correcta es la opción más larga en un ${porcentaje}% de ${total} preguntas ` +
      `(umbral ${MAXIMO_CORRECTA_MAS_LARGA}%). Se aprueba eligiendo la más larga: iguala los distractores.`
  );
}

function exigirPuestosDeLongitudRepartidos(nombre, preguntas) {
  const { puesto, porcentaje } = reglas.puestoDominanteTrasLaMasLarga(preguntas);

  if (porcentaje <= MAXIMO_MISMO_PUESTO_DE_LONGITUD) return;

  error(
    `${nombre}: la correcta es la ${puesto}.ª opción más larga en un ${Math.round(porcentaje)}% de ${preguntas.length} preguntas ` +
      `(umbral ${MAXIMO_MISMO_PUESTO_DE_LONGITUD}%). Se aprueba eligiendo por longitud: reparte qué opción es la larga.`
  );
}

function exigirFormaQueNoDelate(nombre, preguntas) {
  if (preguntas.length === 0) return;

  const conPista = preguntas.filter((pregunta) => reglas.pistasDeForma(pregunta).length > 0);
  const porcentaje = (conPista.length / preguntas.length) * 100;

  if (porcentaje <= MAXIMO_CON_PISTA_DE_FORMA) return;

  error(
    `${nombre}: en ${conPista.length} de ${preguntas.length} preguntas la forma delata la correcta ` +
      `(umbral ${MAXIMO_CON_PISTA_DE_FORMA}%; p. ej. ${conPista.slice(0, 3).map((pregunta) => pregunta.id).join(", ")}). Iguala el arranque y el estilo de las opciones.`
  );
}

function avisarSiHaySesgo(nombre, posiciones, total, comoError) {
  if (total === 0) return;

  const maximo = Math.max(...Object.values(posiciones));
  const porcentaje = Math.round((maximo / total) * 100);

  if (porcentaje <= MAXIMO_MISMA_POSICION) return;

  const mensaje =
    `${nombre}: la respuesta correcta cae en la misma posición un ${porcentaje}% de las veces ` +
    `sobre ${total} preguntas (${JSON.stringify(posiciones)}). ` +
    `Se aprueba sin leer: reparte las posiciones en los datos.`;

  comoError ? error(mensaje) : aviso(mensaje);
}

function validarPreguntas(nombre, entradas, contexto) {
  const posiciones = {};
  const porGrupo = {};
  let total = 0;
  let masLargas = 0;

  for (const [clave, preguntas] of Object.entries(entradas)) {
    if (!contexto.existe(clave)) error(`${nombre}: «${clave}» no corresponde a ${contexto.que}`);

    if (!Array.isArray(preguntas) || preguntas.length === 0) {
      error(`${nombre}: «${clave}» sin preguntas`);
      continue;
    }

    const grupo = contexto.agrupaEn(clave);
    const idsDelGrupo = new Set();

    porGrupo[grupo] ??= { posiciones: {}, total: 0, masLargas: 0, preguntas: [] };

    preguntas.forEach((pregunta, indice) => {
      const donde = `${nombre} «${clave}» #${indice}`;
      total += 1;

      if (!pregunta.q) error(`${donde}: sin enunciado`);
      if (!Array.isArray(pregunta.o) || pregunta.o.length < 2) error(`${donde}: necesita al menos 2 opciones`);
      if (!(pregunta.a >= 0 && pregunta.a < (pregunta.o ?? []).length)) error(`${donde}: índice de respuesta fuera de rango`);
      if (!pregunta.w) aviso(`${donde}: sin explicación (campo w)`);
      if (pregunta.lesson && !slugs.has(pregunta.lesson)) error(`${donde}: lesson «${pregunta.lesson}» no existe`);
      if (new Set(pregunta.o ?? []).size !== (pregunta.o ?? []).length) error(`${donde}: opciones repetidas`);
      if (!pregunta.id) error(`${donde}: sin id (el repaso guarda el historial por id)`);
      if (pregunta.id && idsDelGrupo.has(pregunta.id)) error(`${donde}: id «${pregunta.id}» repetido en «${clave}»`);

      idsDelGrupo.add(pregunta.id);

      posiciones[pregunta.a] = (posiciones[pregunta.a] ?? 0) + 1;
      porGrupo[grupo].posiciones[pregunta.a] = (porGrupo[grupo].posiciones[pregunta.a] ?? 0) + 1;
      porGrupo[grupo].total += 1;

      if (Array.isArray(pregunta.o) && pregunta.o.length >= 2) porGrupo[grupo].preguntas.push(pregunta);

      if (laCorrectaEsLaMasLarga(pregunta)) {
        masLargas += 1;
        porGrupo[grupo].masLargas += 1;
      }
    });
  }

  /* El sesgo de un curso concreto se diluye en el total: con 400 preguntas bien
     repartidas, un curso nuevo entero mal repartido no mueve la aguja. Y en los
     checks las preguntas van por lección, así que hay que agruparlas por curso
     para que la muestra signifique algo. */
  for (const [grupo, datosDelGrupo] of Object.entries(porGrupo)) {
    if (datosDelGrupo.total < MINIMO_PARA_MEDIR_GRUPO) continue;

    avisarSiHaySesgo(`${nombre} «${grupo}»`, datosDelGrupo.posiciones, datosDelGrupo.total, true);
  }

  for (const [grupo, datosDelGrupo] of Object.entries(porGrupo)) {
    if (datosDelGrupo.total < MINIMO_PARA_MEDIR_LONGITUD) continue;

    exigirLongitudesSinSesgo(`${nombre} «${grupo}»`, datosDelGrupo.masLargas, datosDelGrupo.total);
  }

  for (const [grupo, datosDelGrupo] of Object.entries(porGrupo)) {
    if (datosDelGrupo.total < MINIMO_PARA_MEDIR_GRUPO) continue;

    exigirPuestosDeLongitudRepartidos(`${nombre} «${grupo}»`, datosDelGrupo.preguntas);
    exigirFormaQueNoDelate(`${nombre} «${grupo}»`, datosDelGrupo.preguntas);
  }

  avisarSiHaySesgo(nombre, posiciones, total, true);

  if (total > 0) {
    resumenDeLongitud.push(`${nombre}: la correcta es la más larga en ${masLargas}/${total} (${Math.round((masLargas / total) * 100)}%)`);
  }
}

/* ---------- 4b. Ponlo en práctica ----------
   El lang de un bloque no se restringe: syntax.js escapa sin colorear los
   lenguajes que no conoce, así que sql o go son etiquetas válidas. */

function validarPractica() {
  for (const [cursoSlug, retos] of Object.entries(practica)) {
    if (!slugsDeCurso.has(cursoSlug)) error(`practica: «${cursoSlug}» no corresponde a un curso`);

    if (!Array.isArray(retos) || retos.length === 0) {
      error(`practica: «${cursoSlug}» sin retos`);
      continue;
    }

    const idsDelCurso = new Set();

    retos.forEach((reto, indice) => {
      const donde = `practica «${cursoSlug}» #${indice}`;

      if (!reto.id) error(`${donde}: sin id (el progreso de práctica se guarda por id)`);
      if (reto.id && idsDelCurso.has(reto.id)) error(`${donde}: id «${reto.id}» repetido`);

      idsDelCurso.add(reto.id);

      for (const campo of ["title", "statement", "solution"]) {
        if (!reto[campo]) error(`${donde}: sin ${campo}`);
      }

      for (const campo of ["code", "solutionCode"]) {
        const bloque = reto[campo];

        if (!bloque) continue;
        if (!bloque.source) error(`${donde}: ${campo} sin source`);
        if (!bloque.lang) error(`${donde}: ${campo} sin lang`);
      }
    });
  }

  for (const curso of cursos) {
    if (practica[curso.slug]) continue;

    aviso(`practica: el curso «${curso.slug}» aún no tiene retos de «Ponlo en práctica»`);
  }
}

/* ---------- 5. TOC, anclas y escapado en los tutoriales ---------- */

const NIVELES = ["Principiante", "Intermedio", "Avanzado"];

function validarHeroContraManifest() {
  for (const tutorial of manifest.filter((entrada) => entrada.status !== "soon")) {
    const fichero = `tutorials/${tutorial.slug}.html`;
    const html = leer(fichero);
    const meta = html.match(/<div class="tutorial-meta">([\s\S]*?)<\/div>/)?.[1] ?? "";
    const minutos = Number(meta.match(/(\d+)\s*min\b/)?.[1]);
    const nivel = meta.match(new RegExp(`\\b(${NIVELES.join("|")})\\b`, "i"))?.[1];

    if (minutos !== tutorial.minutes) {
      error(`${fichero}: el hero dice ${minutos} min y el manifest ${tutorial.minutes}`);
    }

    if (nivel !== tutorial.level) {
      error(`${fichero}: el hero dice nivel «${nivel}» y el manifest «${tutorial.level}»`);
    }

    if (!/<h2[^>]*\sid="cuando"/.test(html)) error(`${fichero}: falta la sección «Cuándo aplicarlo» (<h2 id="cuando">)`);
  }
}

const LECCIONES_SIN_ENTRADA_JUSTIFICADA = new Set();

function validarEnlacesDeEntrada() {
  const publicadas = manifest.filter((entrada) => entrada.status !== "soon");
  const htmlPorSlug = Object.fromEntries(publicadas.map((tutorial) => [tutorial.slug, leer(`tutorials/${tutorial.slug}.html`)]));
  const { huerfanas, excepcionesSobrantes } = reglas.leccionesSinEnlacesDeEntrada(htmlPorSlug, LECCIONES_SIN_ENTRADA_JUSTIFICADA);

  for (const slug of huerfanas) aviso(`tutorials/${slug}.html: ninguna otra lección la enlaza desde el cuerpo (el pie no cuenta); añade 1-2 enlaces de entrada`);

  for (const slug of excepcionesSobrantes) aviso(`validar.js: «${slug}» sobra en LECCIONES_SIN_ENTRADA_JUSTIFICADA (ya recibe enlaces, no está publicada o no existe)`);
}

const LECCIONES_SIN_PREGUNTA_DE_EXAMEN_JUSTIFICADA = new Set();

function validarCoberturaDeExamenes() {
  const publicadas = new Set(manifest.filter((entrada) => entrada.status !== "soon").map((entrada) => entrada.slug));
  const leccionesPorCurso = Object.fromEntries(cursos.map((curso) => [curso.slug, leccionesDe(curso).filter((slug) => publicadas.has(slug))]));
  const { sinPregunta, excepcionesSobrantes } = reglas.leccionesSinPreguntaDeExamen(leccionesPorCurso, examenesPlanos, LECCIONES_SIN_PREGUNTA_DE_EXAMEN_JUSTIFICADA);

  for (const slug of sinPregunta) aviso(`quizzes: ninguna pregunta del examen de su curso tiene lesson «${slug}»; añade 1-2`);

  for (const slug of excepcionesSobrantes) aviso(`validar.js: «${slug}» sobra en LECCIONES_SIN_PREGUNTA_DE_EXAMEN_JUSTIFICADA (ya tiene pregunta, no está publicada o no es lección de un curso)`);
}

function validarTutoriales() {
  for (const fichero of htmlDelCatalogo().filter((f) => f.startsWith("tutorials/"))) {
    const html = leer(fichero);

    const ids = [...html.matchAll(/<h2[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
    const enlaces = [...html.matchAll(/class="toc__list"[\s\S]*?<\/ul>/g)]
      .flatMap((bloque) => [...bloque[0].matchAll(/href="#([^"]+)"/g)].map((m) => m[1]));

    for (const ancla of enlaces) {
      if (!ids.includes(ancla)) error(`${fichero}: el índice enlaza a #${ancla}, que no tiene <h2 id>`);
    }

    for (const enlace of html.matchAll(/<a\s[^>]*href="([a-z0-9-]+\.html)(?:#[^"]*)?"/g)) {
      if (!existe(`tutorials/${enlace[1]}`)) {
        error(`${fichero}: enlaza a ${enlace[1]}, que no existe en tutorials/`);
      }
    }

    /* Solo el < rompe el renderizado (abre una etiqueta). El > literal es
       válido en HTML y aparece constantemente en ->, >> y =>, así que
       marcarlo sería ruido que acabaría haciendo ignorar al validador. */
    for (const bloque of html.matchAll(/<code[^>]*data-lang="[^"]*"[^>]*>([\s\S]*?)<\/code>/g)) {
      const crudo = bloque[1].replace(/&[a-z]+;|&#\d+;/g, "");

      if (crudo.includes("<")) {
        error(`${fichero}: hay un < sin escapar dentro de un <code data-lang>`);
        break;
      }
    }
  }
}

function validarIdsDuplicados() {
  for (const fichero of htmlDelCatalogo()) {
    for (const id of reglas.idsRepetidos(leer(fichero))) error(`${fichero}: el id «${id}» está repetido`);
  }
}

const PLANTILLA_DE_TUTORIAL = "tutorials/_PLANTILLA.html";
const BLOQUES_COMUNES = ["header", "footer"];

function bloqueNormalizado(html, etiqueta) {
  const bloque = html.match(new RegExp(`<${etiqueta}\\b[\\s\\S]*?</${etiqueta}>`));

  return bloque ? bloque[0].replace(/\s+/g, " ").trim() : null;
}

function htmlDeTutoriales() {
  return fs
    .readdirSync(path.join(ROOT, "tutorials"))
    .filter((fichero) => fichero.endsWith(".html"))
    .map((fichero) => `tutorials/${fichero}`);
}

function validarCabecerasDeTutoriales() {
  const plantilla = leer(PLANTILLA_DE_TUTORIAL);
  const tutoriales = htmlDeTutoriales();

  for (const etiqueta of BLOQUES_COMUNES) {
    const canonico = bloqueNormalizado(plantilla, etiqueta);
    const divergentes = tutoriales.filter((fichero) => bloqueNormalizado(leer(fichero), etiqueta) !== canonico);

    if (divergentes.length === 0) continue;

    error(
      `${divergentes.length} tutoriales con un <${etiqueta}> distinto del de ${PLANTILLA_DE_TUTORIAL}: ${divergentes.join(", ")}`
    );
  }
}

function validarDrawerSoloDinamico() {
  const conDrawerEscrito = htmlDeTutoriales().filter((fichero) => reglas.tieneDrawerEscrito(leer(fichero)));

  if (conDrawerEscrito.length === 0) return;

  error(
    `${conDrawerEscrito.length} tutoriales traen un .nav-drawer escrito en el HTML (lo crea initMobileNav): ${conDrawerEscrito.join(", ")}`
  );
}

function validarMainDeTutoriales() {
  const sinMain = htmlDeTutoriales().filter((fichero) => !reglas.tieneUnSoloMain(leer(fichero)));

  if (sinMain.length === 0) return;

  error(`${sinMain.length} tutoriales sin un único <main> que envuelva el contenido: ${sinMain.join(", ")}`);
}

function validarEstructuraDeTutoriales() {
  for (const fichero of htmlDeTutoriales()) {
    for (const problema of reglas.problemasDeEstructura(leer(fichero))) error(`${fichero}: ${problema} (plantilla actual en _PLANTILLA.html)`);
  }
}

function validarTablasEnvueltas() {
  for (const fichero of htmlDeTutoriales()) {
    const sinEnvolver = reglas.tablasSinEnvolver(leer(fichero));

    if (sinEnvolver > 0) error(`${fichero}: ${sinEnvolver} <table> sin <div class="table-wrap"> (desborda en móvil)`);
  }
}

/* ---------- 6. Coherencia de los <script> entre páginas ---------- */

const PAGINAS_CON_DATOS_COMPLETOS = ["curso.html", "repaso.html", "perfil.html", "offline.html"];

function validarScripts() {
  const modulos = (html) => [...html.matchAll(/modules\/([a-z-]+)\.js/g)].map((m) => m[1]);
  const referencia = new Set(modulos(leer("index.html")));
  const soloTutorial = new Set(["tutorial", "audio-panel", "lesson-video", "narration-text", "pronunciation", "recorded-audio", "tutorial-audio", "tutorial-nav", "tutorial-feedback", "checks", "quiz"]);

  for (const fichero of htmlDelCatalogo()) {
    const presentes = new Set(modulos(leer(fichero)));

    if (!presentes.has("init")) error(`${fichero}: no carga init.js`);

    reglas.problemasDeCargaDeDatos(fichero, leer(fichero), PAGINAS_CON_DATOS_COMPLETOS).forEach(error);

    for (const modulo of referencia) {
      if (soloTutorial.has(modulo)) continue;
      if (!presentes.has(modulo)) error(`${fichero}: le falta el módulo ${modulo}.js`);
    }
  }
}

/* ---------- 7. Shell del service worker ---------- */

function validarShell() {
  const sw = leer("sw.js");
  const rutas = [...sw.matchAll(/^\s*"([^"]+\.(?:js|css|html|png|woff2|webmanifest))",/gm)].map((m) => m[1]);

  for (const ruta of rutas) {
    if (!existe(ruta)) error(`sw.js: el shell incluye ${ruta}, que no existe`);
  }

  const modulos = fs.readdirSync(path.join(ROOT, "assets/js/modules"));

  for (const modulo of modulos) {
    if (!rutas.includes(`assets/js/modules/${modulo}`)) {
      error(`sw.js: el módulo ${modulo} no está en el shell (no funcionaría sin conexión)`);
    }
  }

  const paginasRaiz = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html"));

  for (const pagina of paginasRaiz) {
    if (!rutas.includes(pagina)) {
      error(`sw.js: la página ${pagina} no está en el shell (no funcionaría sin conexión)`);
    }
  }
}

const PAGINAS_FUERA_DEL_MENU = ["curso.html"];

function paginasDeLista(fichero, patronDeLista, patronDeEntrada) {
  const lista = leer(fichero).match(patronDeLista);

  if (!lista) {
    error(`${fichero}: no se encuentra la lista de páginas`);
    return [];
  }

  return [...lista[0].matchAll(patronDeEntrada)].map((entrada) => entrada[1]);
}

function exigirPaginas(fichero, presentes, esperadas) {
  for (const pagina of esperadas) {
    if (!presentes.includes(pagina)) error(`${fichero}: falta la página ${pagina} en su lista de páginas`);
  }

  for (const pagina of presentes) {
    if (!existe(pagina)) error(`${fichero}: su lista de páginas incluye ${pagina}, que no existe`);
  }
}

function validarListasDePaginas() {
  const paginasRaiz = fs.readdirSync(ROOT).filter((fichero) => fichero.endsWith(".html"));
  const delMenu = paginasRaiz.filter((pagina) => !PAGINAS_FUERA_DEL_MENU.includes(pagina));

  const enOffline = paginasDeLista("assets/js/modules/offline.js", /SHELL_PAGES = \[[^\]]*\]/, /"([^"]+\.html)"/g);
  const enVerificador = paginasDeLista("scripts/verificar-offline.js", /PAGINAS = \[[^\]]*\]/, /"([^"]+\.html)"/g);
  const enMenu = paginasDeLista("assets/js/modules/core.js", /PAGES = \[[^\]]*\]/, /id: "([^"]+)"/g).map(
    (id) => `${id}.html`
  );

  exigirPaginas("assets/js/modules/offline.js", enOffline, paginasRaiz);
  exigirPaginas("scripts/verificar-offline.js", enVerificador, paginasRaiz);
  exigirPaginas("assets/js/modules/core.js", enMenu, delMenu);
}

/* ---------- 8. CSS: llaves y tokens ---------- */

function validarCss() {
  const css = leer("assets/css/styles.css");
  const abre = (css.match(/{/g) ?? []).length;
  const cierra = (css.match(/}/g) ?? []).length;

  if (abre !== cierra) error(`styles.css: llaves descuadradas (${abre} abren, ${cierra} cierran)`);

  const usados = new Set([...css.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]));
  const definidos = new Set([...css.matchAll(/^\s+(--[a-z0-9-]+):/gm)].map((m) => m[1]));

  for (const token of usados) {
    if (!definidos.has(token)) error(`styles.css: usa el token ${token}, que no está definido`);
  }
}

/* ---------- Ejecución ---------- */

/* ---------- 8. Índice de búsqueda ----------
   Se genera a partir de los .html, así que se desincroniza en cuanto se
   edita un tutorial y nadie lo regenera. Es el riesgo que anotaba el plan. */

function validarIndiceDeBusqueda() {
  if (!existe("tutorials/search-index.js")) {
    error("falta tutorials/search-index.js. Ejecuta: node scripts/generar-indice.js");
    return;
  }

  try {
    execFileSync("node", [path.join(ROOT, "scripts/generar-indice.js"), "--comprobar"], {
      stdio: "pipe",
    });
  } catch {
    error(
      "el índice de búsqueda está desfasado respecto a los tutoriales. " +
        "Ejecuta: node scripts/generar-indice.js"
    );
  }
}

function validarResumenDeExamenes() {
  try {
    execFileSync("node", [path.join(ROOT, "scripts/generar-resumen-examenes.js"), "--comprobar"], { stdio: "pipe" });
  } catch {
    error("el resumen de exámenes está desfasado respecto a quizzes.js. Ejecuta: node scripts/generar-resumen-examenes.js");
  }
}

function validarCatalogoPublico() {
  try {
    execFileSync("node", [path.join(ROOT, "scripts/generar-catalogo.js"), "--comprobar"], { stdio: "pipe" });
  } catch {
    error("tutorials/catalog.json está desfasado respecto al catálogo. Ejecuta: node scripts/generar-catalogo.js");
  }
}

function registroDe(fichero, global) {
  const sandbox = { window: {} };

  try {
    vm.runInNewContext(leer(fichero), sandbox);
  } catch (fallo) {
    error(`${fichero} no se puede evaluar: ${fallo.message}`);
  }

  return sandbox.window[global]?.lessons ?? {};
}

function validarMedios() {
  const carpetaDeSubtitulos = "tutorials/subtitulos";
  const subtitulos = existe(carpetaDeSubtitulos)
    ? fs.readdirSync(path.join(ROOT, carpetaDeSubtitulos)).filter((f) => f.endsWith(".js")).map((f) => `${carpetaDeSubtitulos}/${f}`)
    : [];
  let fuentes;

  try {
    fuentes = narrationSources(path.join(ROOT, "tutorials"));
  } catch (fallo) {
    error(`tutorials/pronunciacion.js o tutorials/checks.js no se pueden evaluar para la huella de los medios: ${fallo.message}`);
    return;
  }

  const resultado = mediaProblems({
    courses: cursos,
    manifest,
    registries: {
      audio: registroDe("tutorials/audios.js", "MENTORAI_RECORDED_AUDIO"),
      video: registroDe("tutorials/videos.js", "MENTORAI_LESSON_VIDEOS"),
      slides: registroDe("tutorials/presentaciones.js", "MENTORAI_LESSON_SLIDES"),
    },
    subtitleFiles: Object.fromEntries(subtitulos.map((fichero) => [fichero, leer(fichero)])),
    exists: existe,
    lessonFingerprint: (slug) => fingerprintOfLesson(path.join(ROOT, "tutorials"), slug, fuentes),
    slidesFingerprint: (slug) => sourceFingerprint(leer(`tutorials/${slug}.html`), leer(`scripts/presentaciones/${slug}.json`)),
  });

  resultado.errors.forEach(error);
  resultado.warnings.forEach(aviso);
}

validarSintaxis();
validarManifest();
validarCursosYRutas();
const examenesPlanos = Object.fromEntries(
  Object.entries(examenes).map(([curso, quiz]) => [curso, quiz.questions ?? []])
);

const cursoDeLeccion = Object.fromEntries(
  cursos.flatMap((curso) => leccionesDe(curso).map((slug) => [slug, curso.slug]))
);

validarPreguntas("quizzes", examenesPlanos, {
  existe: (c) => slugsDeCurso.has(c),
  que: "un curso",
  agrupaEn: (c) => c,
});

validarPreguntas("checks", checks, {
  existe: (s) => slugs.has(s),
  que: "un tutorial",
  agrupaEn: (s) => cursoDeLeccion[s] ?? "artículos sueltos",
});
validarPractica();
validarTutoriales();
validarHeroContraManifest();
validarEnlacesDeEntrada();
validarCoberturaDeExamenes();
validarIdsDuplicados();
validarCabecerasDeTutoriales();
validarDrawerSoloDinamico();
validarTablasEnvueltas();
validarMainDeTutoriales();
validarEstructuraDeTutoriales();
validarScripts();
validarShell();
validarListasDePaginas();
validarCss();
validarIndiceDeBusqueda();
validarResumenDeExamenes();
validarCatalogoPublico();
validarMedios();

console.log(`\n  Catálogo: ${manifest.length} tutoriales · ${cursos.length} cursos · ${rutas.length} rutas`);
console.log(
  `  Preguntas: ${Object.values(examenes).reduce((n, q) => n + q.questions.length, 0)} de examen · ` +
    `${Object.values(checks).flat().length} de comprobación · ` +
    `${Object.values(practica).flat().length} retos\n`
);

console.log(`  Sesgo de longitud (umbral ${MAXIMO_CORRECTA_MAS_LARGA}%): ${resumenDeLongitud.join(" · ")}\n`);

for (const mensaje of avisos) console.log(`  aviso  ${mensaje}`);
for (const mensaje of errores) console.log(`  ERROR  ${mensaje}`);

if (errores.length === 0) {
  console.log(`\n  Sin errores${avisos.length ? ` (${avisos.length} avisos)` : ""}.\n`);
  process.exit(0);
}

console.log(`\n  ${errores.length} error${errores.length === 1 ? "" : "es"}.\n`);
process.exit(1);
