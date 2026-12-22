"use strict";

const path = require("node:path");
const vm = require("node:vm");

const MEDIA_KINDS = Object.freeze({ audio: "tutorials/audios.js", video: "tutorials/videos.js", slides: "tutorials/presentaciones.js" });
const MEDIA_NAMES = Object.freeze({ audio: "audio", video: "vídeo", slides: "presentación" });
const UNPUBLISHED_STATUS = "soon";
const SUBTITLES_GLOBAL = "MENTORAI_SUBTITLES";
const SUBTITLES_EXTENSION = ".js";

function lessonsOf(course) {
  if (Array.isArray(course.lessons)) return course.lessons;

  return (course.modules ?? []).flatMap((courseModule) => courseModule.lessons ?? []);
}

function publishedSlugs(manifest) {
  return new Set(manifest.filter((tutorial) => tutorial.status !== UNPUBLISHED_STATUS).map((tutorial) => tutorial.slug));
}

function declaredMediaProblems(course, report) {
  if (course.media === undefined) return [];

  if (!Array.isArray(course.media)) {
    report.errors.push(`courses: «${course.slug}» tiene media que no es una lista`);
    return [];
  }

  const unknown = course.media.filter((kind) => !Object.hasOwn(MEDIA_KINDS, kind));

  for (const kind of unknown) report.errors.push(`courses: «${course.slug}» declara media «${kind}», que no es audio, video ni slides`);

  return course.media.filter((kind) => Object.hasOwn(MEDIA_KINDS, kind));
}

function checkDeclaredMedia({ courses, manifest, registries }, report) {
  const published = publishedSlugs(manifest);

  for (const course of courses) {
    const kinds = declaredMediaProblems(course, report);
    const lessons = lessonsOf(course).filter((slug) => published.has(slug));

    for (const kind of kinds) {
      const missing = lessons.filter((slug) => registries[kind][slug] === undefined);

      for (const slug of missing) report.warnings.push(`courses: «${course.slug}» declara ${MEDIA_NAMES[kind]} y «${slug}» no lo tiene en ${MEDIA_KINDS[kind]}`);
    }
  }
}

function checkRegistryLessons({ manifest, registries }, report) {
  const published = publishedSlugs(manifest);

  for (const [kind, lessons] of Object.entries(registries)) {
    const orphans = Object.keys(lessons).filter((slug) => !published.has(slug));

    for (const slug of orphans) report.errors.push(`${MEDIA_KINDS[kind]}: «${slug}» no es una lección publicada del manifest`);
  }
}

function cuesOf(text, slug) {
  const sandbox = { window: {} };

  vm.runInNewContext(text, sandbox);

  return sandbox.window[SUBTITLES_GLOBAL]?.[slug];
}

function checkSubtitles({ registries, subtitleFiles, exists }, report) {
  const used = new Set();

  for (const [slug, video] of Object.entries(registries.video)) {
    if (video.subtitles === undefined) continue;

    if (typeof video.subtitles !== "string") {
      report.errors.push(`${MEDIA_KINDS.video}: los subtítulos de «${slug}» no son una ruta`);
      continue;
    }

    used.add(video.subtitles);

    if (!exists(video.subtitles)) report.errors.push(`${MEDIA_KINDS.video}: los subtítulos de «${slug}» apuntan a ${video.subtitles}, que no existe`);
  }

  for (const [file, text] of Object.entries(subtitleFiles)) {
    const slug = path.basename(file, SUBTITLES_EXTENSION);

    try {
      const cues = cuesOf(text, slug);

      if (!Array.isArray(cues) || cues.length === 0) report.errors.push(`${file}: no asigna ningún subtítulo a ${SUBTITLES_GLOBAL}["${slug}"]`);
    } catch (failure) {
      report.errors.push(`${file}: no se puede evaluar: ${failure.message}`);
    }

    if (!used.has(file)) report.warnings.push(`${file}: ningún vídeo de ${MEDIA_KINDS.video} usa estos subtítulos`);
  }
}

function checkSlidesData({ registries, exists }, report) {
  for (const [slug, slides] of Object.entries(registries.slides)) {
    if (typeof slides.data !== "string") {
      report.errors.push(`${MEDIA_KINDS.slides}: «${slug}» no dice dónde están sus datos (data)`);
      continue;
    }

    if (!exists(slides.data)) report.errors.push(`${MEDIA_KINDS.slides}: los datos de «${slug}» apuntan a ${slides.data}, que no existe`);
  }
}

function fingerprintOrNull(compute, slug) {
  try {
    return compute(slug);
  } catch {
    return null;
  }
}

function checkFreshness({ registries, lessonFingerprint, slidesFingerprint }, report) {
  const fingerprints = { audio: lessonFingerprint, video: lessonFingerprint, slides: slidesFingerprint };

  for (const [kind, lessons] of Object.entries(registries)) {
    for (const [slug, entry] of Object.entries(lessons)) {
      if (entry.sourceSha256 === undefined) {
        report.warnings.push(`${MEDIA_KINDS[kind]}: «${slug}» no guarda la huella de su lección (sourceSha256)`);
        continue;
      }

      const current = fingerprintOrNull(fingerprints[kind], slug);

      if (current === entry.sourceSha256) continue;

      report.warnings.push(`${MEDIA_KINDS[kind]}: «${slug}» cambió después de generar su ${MEDIA_NAMES[kind]}; regenéralo`);
    }
  }
}

function mediaProblems(context) {
  const report = { errors: [], warnings: [] };

  checkDeclaredMedia(context, report);
  checkRegistryLessons(context, report);
  checkSubtitles(context, report);
  checkSlidesData(context, report);
  checkFreshness(context, report);

  return report;
}

module.exports = { MEDIA_KINDS, mediaProblems };
