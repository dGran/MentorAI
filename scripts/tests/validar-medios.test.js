"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { mediaProblems } = require("../validar-medios.js");

const FRESH = "huella-al-dia";
const SUBTITLES_FILE = "tutorials/subtitulos/leccion-a.js";
const SUBTITLES_TEXT = 'window.MENTORAI_SUBTITLES = window.MENTORAI_SUBTITLES || {};\nwindow.MENTORAI_SUBTITLES["leccion-a"] = [[0, 1, "Hola"]];\n';
const MANIFEST = [
  { slug: "leccion-a", status: "published" },
  { slug: "leccion-b", status: "published" },
  { slug: "leccion-c", status: "soon" },
];

function context(overrides = {}) {
  return {
    courses: [{ slug: "curso", lessons: ["leccion-a", "leccion-b", "leccion-c", "planificada"] }],
    manifest: MANIFEST,
    registries: { audio: {}, video: {}, slides: {} },
    subtitleFiles: {},
    exists: () => true,
    lessonFingerprint: () => FRESH,
    slidesFingerprint: () => FRESH,
    ...overrides,
  };
}

function withCourse(course) {
  return context({ courses: [{ slug: "curso", lessons: ["leccion-a", "leccion-b", "leccion-c", "planificada"], ...course }] });
}

test("un curso sin media no declara nada y no da avisos", () => {
  assert.deepEqual(mediaProblems(context()), { errors: [], warnings: [] });
});

test("un valor de media desconocido es un error", () => {
  const { errors } = mediaProblems(withCourse({ media: ["audio", "podcast"] }));

  assert.deepEqual(errors, ["courses: «curso» declara media «podcast», que no es audio, video ni slides"]);
});

test("un media que no es una lista es un error", () => {
  const { errors } = mediaProblems(withCourse({ media: "audio" }));

  assert.deepEqual(errors, ["courses: «curso» tiene media que no es una lista"]);
});

test("avisa de cada lección publicada sin su formato declarado, y no de las próximas ni las planificadas", () => {
  const report = mediaProblems({
    ...withCourse({ media: ["audio", "slides"] }),
    registries: { audio: { "leccion-a": { sourceSha256: FRESH } }, video: {}, slides: {} },
  });

  assert.deepEqual(report.warnings, [
    "courses: «curso» declara audio y «leccion-b» no lo tiene en tutorials/audios.js",
    "courses: «curso» declara presentación y «leccion-a» no lo tiene en tutorials/presentaciones.js",
    "courses: «curso» declara presentación y «leccion-b» no lo tiene en tutorials/presentaciones.js",
  ]);
});

test("una entrada de un registro que no es una lección publicada es un error", () => {
  const { errors } = mediaProblems(context({ registries: { audio: { "leccion-c": { sourceSha256: FRESH } }, video: {}, slides: {} } }));

  assert.deepEqual(errors, ["tutorials/audios.js: «leccion-c» no es una lección publicada del manifest"]);
});

test("unos subtítulos que no existen son un error", () => {
  const report = mediaProblems(
    context({
      registries: { audio: {}, video: { "leccion-a": { sourceSha256: FRESH, subtitles: SUBTITLES_FILE } }, slides: {} },
      exists: () => false,
    })
  );

  assert.deepEqual(report.errors, [`tutorials/videos.js: los subtítulos de «leccion-a» apuntan a ${SUBTITLES_FILE}, que no existe`]);
});

test("un fichero de subtítulos que no se evalúa o no tiene subtítulos es un error", () => {
  const broken = mediaProblems(context({ subtitleFiles: { [SUBTITLES_FILE]: "window.MENTORAI_SUBTITLES = [" } }));
  const empty = mediaProblems(context({ subtitleFiles: { [SUBTITLES_FILE]: 'window.MENTORAI_SUBTITLES = { "leccion-a": [] };' } }));

  assert.match(broken.errors[0], /^tutorials\/subtitulos\/leccion-a\.js: no se puede evaluar/);
  assert.deepEqual(empty.errors, [`${SUBTITLES_FILE}: no asigna ningún subtítulo a MENTORAI_SUBTITLES["leccion-a"]`]);
});

test("unos subtítulos que ningún vídeo usa dan aviso", () => {
  const { errors, warnings } = mediaProblems(context({ subtitleFiles: { [SUBTITLES_FILE]: SUBTITLES_TEXT } }));

  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, [`${SUBTITLES_FILE}: ningún vídeo de tutorials/videos.js usa estos subtítulos`]);
});

test("unos subtítulos en uso no dan aviso", () => {
  const report = mediaProblems(
    context({
      registries: { audio: {}, video: { "leccion-a": { sourceSha256: FRESH, subtitles: SUBTITLES_FILE } }, slides: {} },
      subtitleFiles: { [SUBTITLES_FILE]: SUBTITLES_TEXT },
    })
  );

  assert.deepEqual(report, { errors: [], warnings: [] });
});

test("los datos de una presentación que no existen son un error", () => {
  const report = mediaProblems(
    context({
      registries: { audio: {}, video: {}, slides: { "leccion-a": { sourceSha256: FRESH, data: "tutorials/presentaciones/leccion-a.js" } } },
      exists: () => false,
    })
  );

  assert.deepEqual(report.errors, ["tutorials/presentaciones.js: los datos de «leccion-a» apuntan a tutorials/presentaciones/leccion-a.js, que no existe"]);
});

test("avisa del audio, el vídeo o la presentación de una lección que cambió después de generarlos", () => {
  const stale = { sourceSha256: "huella-vieja" };
  const report = mediaProblems(
    context({ registries: { audio: { "leccion-a": stale }, video: { "leccion-a": stale }, slides: { "leccion-b": { ...stale, data: "x.js" } } } })
  );

  assert.deepEqual(report.warnings, [
    "tutorials/audios.js: «leccion-a» cambió después de generar su audio; regenéralo",
    "tutorials/videos.js: «leccion-a» cambió después de generar su vídeo; regenéralo",
    "tutorials/presentaciones.js: «leccion-b» cambió después de generar su presentación; regenéralo",
  ]);
});

test("una entrada sin huella da aviso, y una lección que no se puede leer cuenta como cambiada", () => {
  const report = mediaProblems(
    context({
      registries: { audio: { "leccion-a": {}, "leccion-b": { sourceSha256: FRESH } }, video: {}, slides: {} },
      lessonFingerprint: (slug) => {
        if (slug === "leccion-b") throw new Error("no existe");

        return FRESH;
      },
    })
  );

  assert.deepEqual(report.warnings, [
    "tutorials/audios.js: «leccion-a» no guarda la huella de su lección (sourceSha256)",
    "tutorials/audios.js: «leccion-b» cambió después de generar su audio; regenéralo",
  ]);
});

test("unos subtítulos o unos datos de presentación que no son una ruta son un error, sin romper el validador", () => {
  const report = mediaProblems(
    context({
      registries: {
        audio: {},
        video: { "leccion-a": { sourceSha256: FRESH, subtitles: null } },
        slides: { "leccion-b": { sourceSha256: FRESH } },
      },
    })
  );

  assert.deepEqual(report.errors, [
    "tutorials/videos.js: los subtítulos de «leccion-a» no son una ruta",
    "tutorials/presentaciones.js: «leccion-b» no dice dónde están sus datos (data)",
  ]);
});
