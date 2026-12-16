#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const vm = require("node:vm");
const { loadPlaywright } = require("./voz-local.js");
const { sourceFingerprint, buildSlides, renderSlidesFile, renderRegistryFile, readRegistryFile, staleLessons } = require("./presentacion-leccion.js");

const ROOT = process.cwd();
const TUTORIALS_DIRECTORY = path.join(ROOT, "tutorials");
const DECKS_DIRECTORY = path.join(ROOT, "scripts", "presentaciones");
const REGISTRY_FILE = path.join(TUTORIALS_DIRECTORY, "presentaciones.js");
const SLIDES_DIRECTORY = "tutorials/presentaciones";
const DEFAULT_OUTPUT_DIRECTORY = path.join(os.homedir(), ".cache", "mentorai-presentaciones");
const RELEASES_URL = "https://github.com/dGran/MentorAI/releases/download";
const FLAGS = Object.freeze({ lesson: "--leccion", outline: "--indice", check: "--comprobar", build: "--generar", release: "--release", output: "--salida", stale: "--desfasados" });
const STALE_EXIT_CODE = 1;
const FAILURE_EXIT_CODE = 2;
const USAGE = `Uso:
  node scripts/generar-presentacion.js ${FLAGS.lesson} <slug> ${FLAGS.outline}
  node scripts/generar-presentacion.js ${FLAGS.lesson} <slug> ${FLAGS.check}
  node scripts/generar-presentacion.js ${FLAGS.lesson} <slug> ${FLAGS.build} ${FLAGS.release} <etiqueta> [${FLAGS.output} <carpeta>]
  node scripts/generar-presentacion.js ${FLAGS.stale}

La presentación vive en scripts/presentaciones/<slug>.json. Necesita Playwright y pptxgenjs (globales).`;

function option(name) {
  const index = process.argv.indexOf(name);

  return index === -1 ? null : process.argv[index + 1];
}

const lessonFile = (slug) => path.join(TUTORIALS_DIRECTORY, `${slug}.html`);
const deckFile = (slug) => path.join(DECKS_DIRECTORY, `${slug}.json`);

function readLessonInPage() {
  const INTRODUCTION_SECTION = "inicio";
  const UNSUPPORTED = ".diagram, img, figure:not(.lesson-video), video:not(.lesson-video video), iframe, canvas";
  const prose = document.querySelector("article.prose");
  const tidy = (text) => text.replace(/\s+/g, " ").trim();

  function richText(node) {
    const copy = node.cloneNode(true);

    copy.querySelectorAll("svg, .anchor, .heading-anchor, [aria-hidden='true']").forEach((element) => element.remove());
    copy.querySelectorAll("code").forEach((code) => code.replaceWith(`\`${code.textContent}\``));

    return tidy(copy.textContent);
  }

  const itemsOf = (node) => [...node.querySelectorAll("li")].map(richText);
  const headings = [...prose.querySelectorAll("h2[id]")];
  const sectionOf = (element) => headings.filter((heading) => heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1)?.id ?? INTRODUCTION_SECTION;

  const title = tidy(document.querySelector(".tutorial-hero__title")?.textContent ?? document.title);
  const introduction = [...prose.children].slice(0, [...prose.children].indexOf(headings[0])).filter((element) => !element.matches(".lesson-video"));
  const sections = headings.map((heading) => ({ id: heading.id, title: richText(heading).replace(/\s*#$/, "") }));

  return {
    title,
    sections: introduction.length > 0 ? [{ id: INTRODUCTION_SECTION, title }, ...sections] : sections,
    blocks: {
      code: [...prose.querySelectorAll(".code-block")].map((block) => {
        const code = block.querySelector("pre code") ?? block.querySelector("pre");

        return { label: tidy(block.querySelector(".code-block__lang")?.textContent ?? ""), lang: code.dataset.lang ?? "", lines: code.textContent.replace(/\n$/, "").split("\n") };
      }),
      table: [...prose.querySelectorAll(".table-wrap table")].map((table) => ({
        head: [...table.querySelectorAll("thead th")].map(richText),
        rows: [...table.querySelectorAll("tbody tr")].map((row) => [...row.children].map(richText)),
      })),
      compare: [...prose.querySelectorAll(".compare")].map((compare) => ({
        columns: [...compare.querySelectorAll(".compare__col")].map((column) => ({ heading: richText(column.querySelector("h3, h4")), items: itemsOf(column) })),
      })),
      keypoints: [...prose.querySelectorAll(".keypoints")].map((keypoints) => ({ heading: richText(keypoints.querySelector("h3, h4")), items: itemsOf(keypoints) })),
    },
    unsupported: [...prose.querySelectorAll(UNSUPPORTED)].map((element) => `${element.tagName.toLowerCase()}.${element.className || "-"} en #${sectionOf(element)}`),
  };
}

async function readLesson(slug) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    await page.route(/^https?:/, (route) => route.abort());
    await page.goto(pathToFileURL(lessonFile(slug)).href);

    return await page.evaluate(readLessonInPage);
  } finally {
    await browser.close();
  }
}

function courseOf(slug) {
  const sandbox = { window: {} };

  vm.runInNewContext(fs.readFileSync(path.join(TUTORIALS_DIRECTORY, "courses.js"), "utf8"), sandbox);

  for (const course of sandbox.window.MENTORAI_COURSES ?? []) {
    const module = (course.modules ?? []).find((candidate) => (candidate.lessons ?? []).includes(slug));

    if (module) return `${course.title} · ${module.title}`;
  }

  return "";
}

async function printOutline(slug) {
  const lesson = await readLesson(slug);

  console.log(`${lesson.title}\nSecciones: ${lesson.sections.map((section) => section.id).join(" ")}`);
  lesson.blocks.code.forEach((block, index) => console.log(`code ${index}: ${block.label} (${block.lines.length} líneas)`));
  ["table", "compare", "keypoints"].forEach((kind) => lesson.blocks[kind].forEach((_, index) => console.log(`${kind} ${index}`)));
  lesson.unsupported.forEach((block) => console.log(`SIN CONVERSIÓN: ${block}`));
}

async function slidesOf(slug) {
  return buildSlides(JSON.parse(fs.readFileSync(deckFile(slug), "utf8")), await readLesson(slug), courseOf(slug));
}

async function check(slug) {
  const slides = await slidesOf(slug);

  console.log(`${slug}: la presentación cuadra con la lección, ${slides.length} diapositivas.`);
}

async function build(slug) {
  const release = option(FLAGS.release);

  if (!release) throw new Error(`falta ${FLAGS.release} <etiqueta>`);

  const deckText = fs.readFileSync(deckFile(slug), "utf8");
  const slides = await slidesOf(slug);
  const { writeDeck } = require("./presentacion-pptx.js");
  const pptxFile = path.join(option(FLAGS.output) ?? DEFAULT_OUTPUT_DIRECTORY, `${slug}.pptx`);
  const slidesPath = `${SLIDES_DIRECTORY}/${slug}.js`;
  const registry = readRegistryFile(REGISTRY_FILE);

  fs.mkdirSync(path.dirname(pptxFile), { recursive: true });
  await writeDeck(slides, pptxFile);
  fs.mkdirSync(path.join(ROOT, SLIDES_DIRECTORY), { recursive: true });
  fs.writeFileSync(path.join(ROOT, slidesPath), renderSlidesFile(slug, slides));
  registry.lessons[slug] = {
    data: slidesPath,
    slides: slides.length,
    pptx: `${RELEASES_URL}/${release}/${slug}.pptx`,
    bytes: fs.statSync(pptxFile).size,
    sourceSha256: sourceFingerprint(fs.readFileSync(lessonFile(slug), "utf8"), deckText),
  };
  fs.writeFileSync(REGISTRY_FILE, renderRegistryFile(registry));

  console.log(`${slug}: ${slides.length} diapositivas, ${fs.statSync(path.join(ROOT, slidesPath)).size} bytes de datos. Sube ${pptxFile} a la Release ${release}.`);
}

function listStale() {
  const registry = readRegistryFile(REGISTRY_FILE);
  const fingerprints = Object.fromEntries(
    Object.keys(registry.lessons)
      .filter((slug) => fs.existsSync(lessonFile(slug)) && fs.existsSync(deckFile(slug)))
      .map((slug) => [slug, sourceFingerprint(fs.readFileSync(lessonFile(slug), "utf8"), fs.readFileSync(deckFile(slug), "utf8"))])
  );
  const stale = staleLessons(registry, fingerprints);

  if (stale.length === 0) {
    console.log(`Las ${Object.keys(registry.lessons).length} presentaciones están al día con su lección.`);
    return;
  }

  console.log(`Presentaciones desfasadas (${stale.length}):\n${stale.map((slug) => `  ${slug}`).join("\n")}`);
  process.exitCode = STALE_EXIT_CODE;
}

async function main() {
  if (process.argv.includes(FLAGS.stale)) return listStale();

  const slug = option(FLAGS.lesson);

  if (slug && process.argv.includes(FLAGS.outline)) return printOutline(slug);

  if (slug && process.argv.includes(FLAGS.check)) return check(slug);

  if (slug && process.argv.includes(FLAGS.build)) return build(slug);

  console.log(USAGE);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = FAILURE_EXIT_CODE;
});
