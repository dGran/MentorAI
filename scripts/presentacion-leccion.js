"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const vm = require("node:vm");

const REGISTRY_GLOBAL = "MENTORAI_LESSON_SLIDES";
const SLIDES_GLOBAL = "MENTORAI_SLIDES";
const FINGERPRINT_ALGORITHM = "sha256";
const JSON_INDENT = 2;
const MAX_CODE_LINES = 24;
const MAX_POINTS = 6;
const MAX_POINT_CHARACTERS = 200;
const PROSE_START = '<article class="prose"';
const PROSE_END = "</article>";
const BLOCK_KINDS = Object.freeze(["code", "table", "compare", "keypoints"]);
const CONTENT_KEYS = Object.freeze(["points", ...BLOCK_KINDS]);
const MULTI_BLOCK_KIND = "code";

function proseOf(lessonHtml) {
  const normalized = lessonHtml.replace(/\r\n/g, "\n");
  const start = normalized.indexOf(PROSE_START);
  const end = normalized.indexOf(PROSE_END, start);

  if (start === -1 || end === -1) throw new Error("la lección no tiene <article class=\"prose\">");

  return normalized.slice(start, end + PROSE_END.length);
}

function sourceFingerprint(lessonHtml, deckText) {
  const source = JSON.stringify({ prose: proseOf(lessonHtml), deck: JSON.parse(deckText) });

  return crypto.createHash(FINGERPRINT_ALGORITHM).update(source).digest("hex");
}

function contentKeyOf(slide) {
  const keys = CONTENT_KEYS.filter((key) => slide[key] !== undefined);

  return keys.length === 1 ? keys[0] : null;
}

function indexesOf(slide, kind) {
  return [slide[kind]].flat();
}

function deckProblems(deck, lesson) {
  const problems = lesson.unsupported.map((block) => `no se sabe convertir: ${block}`);
  const sectionOrder = lesson.sections.map((section) => section.id);
  const uses = Object.fromEntries(BLOCK_KINDS.map((kind) => [kind, lesson.blocks[kind].map(() => 0)]));
  let lastSection = -1;

  deck.slides.forEach((slide, position) => {
    const where = `diapositiva ${position + 1}`;
    const sectionIndex = sectionOrder.indexOf(slide.section);
    const key = contentKeyOf(slide);

    if (sectionIndex === -1) problems.push(`${where}: la sección #${slide.section} no existe`);

    if (sectionIndex !== -1 && sectionIndex < lastSection) problems.push(`${where}: #${slide.section} va fuera del orden de la lección`);

    lastSection = Math.max(lastSection, sectionIndex);

    if (!key) {
      problems.push(`${where}: necesita uno solo de ${CONTENT_KEYS.join(", ")}`);
      return;
    }

    if (key === "points") {
      problems.push(...pointProblems(slide.points, where));
      return;
    }

    if (key !== MULTI_BLOCK_KIND && Array.isArray(slide[key])) {
      problems.push(`${where}: ${key} lleva un solo índice; solo ${MULTI_BLOCK_KIND} admite varios`);
      return;
    }

    indexesOf(slide, key).forEach((index) => {
      if (uses[key][index] === undefined) {
        problems.push(`${where}: no hay ${key} ${index} en la lección`);
        return;
      }

      uses[key][index] += 1;
    });
  });

  sectionOrder
    .filter((id) => !deck.slides.some((slide) => slide.section === id))
    .forEach((id) => problems.push(`la sección #${id} no tiene diapositiva`));

  BLOCK_KINDS.forEach((kind) =>
    uses[kind].forEach((count, index) => {
      if (count !== 1) problems.push(`${kind} ${index} aparece ${count} veces (tiene que aparecer una)`);
    })
  );

  return problems;
}

function pointProblems(points, where) {
  const problems = [];

  if (!Array.isArray(points) || points.length === 0) return [`${where}: sin puntos`];

  if (points.length > MAX_POINTS) problems.push(`${where}: ${points.length} puntos (máximo ${MAX_POINTS})`);

  points
    .filter((point) => point.length > MAX_POINT_CHARACTERS)
    .forEach((point) => problems.push(`${where}: punto de ${point.length} caracteres (máximo ${MAX_POINT_CHARACTERS}): «${point.slice(0, 40)}…»`));

  return problems;
}

function chunk(lines, size) {
  const chunks = [];

  for (let start = 0; start < lines.length; start += size) chunks.push(lines.slice(start, start + size));

  return chunks;
}

function codeSlides(slide, base, lesson) {
  const blocks = indexesOf(slide, "code").map((index) => lesson.blocks.code[index]);
  const toBlock = (block, lines) => ({ label: block.label, lang: block.lang, lines });

  if (blocks.length === 1 && blocks[0].lines.length > MAX_CODE_LINES) {
    const parts = chunk(blocks[0].lines, MAX_CODE_LINES);

    return parts.map((lines, index) => ({ ...base, kind: "code", blocks: [toBlock(blocks[0], lines)], part: { index: index + 1, total: parts.length } }));
  }

  const totalLines = blocks.reduce((sum, block) => sum + block.lines.length + 1, 0);

  if (totalLines > MAX_CODE_LINES + 1) throw new Error(`${base.title}: ${totalLines} líneas juntas no caben (máximo ${MAX_CODE_LINES}); sepáralas`);

  return [{ ...base, kind: "code", blocks: blocks.map((block) => toBlock(block, block.lines)), part: null }];
}

function expandSlide(slide, lesson) {
  const sectionTitle = lesson.sections.find((section) => section.id === slide.section).title;
  const base = { section: slide.section, title: slide.title ?? sectionTitle };
  const key = contentKeyOf(slide);

  if (key === "points") return [{ ...base, kind: "points", points: slide.points }];

  if (key === "code") return codeSlides(slide, base, lesson);

  return [{ ...base, kind: key, ...lesson.blocks[key][slide[key]] }];
}

function buildSlides(deck, lesson, course) {
  const problems = deckProblems(deck, lesson);

  if (problems.length > 0) throw new Error(`la presentación no cuadra con la lección:\n${problems.join("\n")}`);

  const cover = { kind: "cover", section: null, title: lesson.title, subtitle: course };

  return [cover, ...deck.slides.flatMap((slide) => expandSlide(slide, lesson))];
}

function renderSlidesFile(slug, slides) {
  return `window.${SLIDES_GLOBAL} = window.${SLIDES_GLOBAL} || {};\nwindow.${SLIDES_GLOBAL}[${JSON.stringify(slug)}] = ${JSON.stringify(slides, null, JSON_INDENT)};\n`;
}

function renderRegistryFile(registry) {
  return `window.${REGISTRY_GLOBAL} = ${JSON.stringify(registry, null, JSON_INDENT)};\n`;
}

function readRegistryFile(file) {
  if (!fs.existsSync(file)) return { lessons: {} };

  const sandbox = { window: {} };

  vm.runInNewContext(fs.readFileSync(file, "utf8"), sandbox);

  return JSON.parse(JSON.stringify(sandbox.window[REGISTRY_GLOBAL]));
}

function staleLessons(registry, fingerprintsBySlug) {
  return Object.entries(registry.lessons)
    .filter(([slug, entry]) => fingerprintsBySlug[slug] !== entry.sourceSha256)
    .map(([slug]) => slug);
}

module.exports = {
  MAX_CODE_LINES,
  proseOf,
  sourceFingerprint,
  deckProblems,
  buildSlides,
  renderSlidesFile,
  renderRegistryFile,
  readRegistryFile,
  staleLessons,
};
