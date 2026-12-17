"use strict";

const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

const LAYOUT = Object.freeze({ name: "LAYOUT_WIDE", width: 13.333, height: 7.5 });
const MARGIN = 0.6;
const CONTENT_TOP = 1.45;
const CONTENT_WIDTH = LAYOUT.width - 2 * MARGIN;
const CONTENT_HEIGHT = LAYOUT.height - CONTENT_TOP - 0.7;
const FONTS = Object.freeze({ body: "Arial", code: "Courier New" });
const COLORS = Object.freeze({
  background: "FFFFFF",
  text: "1A1F2E",
  soft: "4A5268",
  brand: "4B3FD6",
  codeBackground: "1B1E2B",
  codeText: "E6E8F0",
  codeMuted: "9AA3BD",
  rule: "E4E8F2",
  headerFill: "F4F6FB",
});
const SIZES = Object.freeze({ cover: 40, subtitle: 20, title: 28, points: 20, columns: 17, table: 16, maxCode: 20, minCode: 9, slideNumber: 10 });
const CODE_MARK = "`";
const POINTS_PER_INCH = 72;
const MONOSPACE_WIDTH_EM = 0.6;
const LINE_HEIGHT = 1.2;
const CONTENT_MASTER = "CONTENIDO";
const CODE_PADDING = 12 / POINTS_PER_INCH;
const CODE_SLACK = 0.2;

function runsOf(text, options = {}) {
  return text
    .split(CODE_MARK)
    .map((part, index) => ({ text: part, options: index % 2 === 0 ? { ...options } : { ...options, fontFace: FONTS.code, color: COLORS.brand } }))
    .filter((run) => run.text !== "");
}

function paragraphs(items, options) {
  return items.flatMap((item, index) => {
    const runs = runsOf(item, options);

    runs[0].options.bullet = true;

    if (index < items.length - 1) runs[runs.length - 1].options.breakLine = true;

    return runs;
  });
}

function codeFontSize(lineCount, columnCount) {
  const byHeight = (CONTENT_HEIGHT * POINTS_PER_INCH) / (lineCount * LINE_HEIGHT);
  const byWidth = ((CONTENT_WIDTH - 0.4) * POINTS_PER_INCH) / (columnCount * MONOSPACE_WIDTH_EM);

  return Math.max(SIZES.minCode, Math.min(SIZES.maxCode, Math.floor(Math.min(byHeight, byWidth))));
}

function codePanelHeight(lineCount, fontSize) {
  const textHeight = (lineCount * fontSize * LINE_HEIGHT) / POINTS_PER_INCH;

  return Math.min(CONTENT_HEIGHT, textHeight + 2 * CODE_PADDING + CODE_SLACK);
}

function codeRuns(blocks) {
  const lines = blocks.flatMap((block, index) => [
    ...(index > 0 ? [{ text: " ", color: COLORS.codeText }] : []),
    { text: block.label.toUpperCase(), color: COLORS.codeMuted },
    ...block.lines.map((line) => ({ text: line === "" ? " " : line, color: COLORS.codeText })),
  ]);

  return lines.map((line, index) => ({ text: line.text, options: { color: line.color, breakLine: index < lines.length - 1 } }));
}

function addCode(presentation, slide, data) {
  const runs = codeRuns(data.blocks);
  const columns = Math.max(...runs.map((run) => run.text.length));
  const fontSize = codeFontSize(runs.length, columns);
  const area = { x: MARGIN, y: CONTENT_TOP, w: CONTENT_WIDTH, h: codePanelHeight(runs.length, fontSize) };

  slide.addShape(presentation.ShapeType.rect, { ...area, fill: { color: COLORS.codeBackground }, line: { color: COLORS.codeBackground } });
  slide.addText(runs, { ...area, fontFace: FONTS.code, fontSize, valign: "top", margin: CODE_PADDING * POINTS_PER_INCH, lineSpacingMultiple: 1 });
}

function addColumns(slide, columns) {
  const gap = 0.4;
  const width = (CONTENT_WIDTH - gap * (columns.length - 1)) / columns.length;

  columns.forEach((column, index) => {
    const x = MARGIN + index * (width + gap);

    slide.addText(runsOf(column.heading, { bold: true }), { x, y: CONTENT_TOP, w: width, h: 0.5, fontSize: SIZES.columns + 2, color: COLORS.text });
    slide.addText(paragraphs(column.items, {}), { x, y: CONTENT_TOP + 0.6, w: width, h: CONTENT_HEIGHT - 0.6, fontSize: SIZES.columns, color: COLORS.text, valign: "top", paraSpaceAfter: 8 });
  });
}

function addTable(slide, data) {
  const header = data.head.map((cell) => ({ text: runsOf(cell, { bold: true }), options: { fill: { color: COLORS.headerFill } } }));
  const rows = data.rows.map((row) => row.map((cell) => ({ text: runsOf(cell) })));

  slide.addTable([header, ...rows], { x: MARGIN, y: CONTENT_TOP, w: CONTENT_WIDTH, fontFace: FONTS.body, fontSize: SIZES.table, color: COLORS.text, border: { type: "solid", pt: 1, color: COLORS.rule }, valign: "middle" });
}

const BODIES = {
  points: (presentation, slide, data) =>
    slide.addText(paragraphs(data.points, {}), { x: MARGIN, y: CONTENT_TOP, w: CONTENT_WIDTH, h: CONTENT_HEIGHT, fontSize: SIZES.points, color: COLORS.text, valign: "top", paraSpaceAfter: 12 }),
  code: addCode,
  table: (presentation, slide, data) => addTable(slide, data),
  compare: (presentation, slide, data) => addColumns(slide, data.columns),
  keypoints: (presentation, slide, data) => addColumns(slide, [{ heading: data.heading, items: data.items }]),
};

function titleOf(data) {
  return data.part ? `${data.title} (${data.part.index} de ${data.part.total})` : data.title;
}

function addCover(presentation, data) {
  const slide = presentation.addSlide();

  slide.background = { color: COLORS.background };
  slide.addText(data.title, { x: MARGIN, y: 2.4, w: CONTENT_WIDTH, h: 1.4, fontSize: SIZES.cover, bold: true, color: COLORS.text, align: "center" });
  slide.addText(data.subtitle, { x: MARGIN, y: 3.9, w: CONTENT_WIDTH, h: 0.8, fontSize: SIZES.subtitle, color: COLORS.soft, align: "center" });
}

function buildDeck(PptxGenJS, slides) {
  const presentation = new PptxGenJS();

  presentation.layout = LAYOUT.name;
  presentation.title = slides[0].title;
  presentation.author = "MentorAI";
  presentation.theme = { headFontFace: FONTS.body, bodyFontFace: FONTS.body };
  presentation.defineSlideMaster({
    title: CONTENT_MASTER,
    background: { color: COLORS.background },
    objects: [{ placeholder: { options: { name: "title", type: "title", x: MARGIN, y: 0.4, w: CONTENT_WIDTH, h: 0.9, fontFace: FONTS.body, fontSize: SIZES.title, bold: true, color: COLORS.text, valign: "middle" }, text: "" } }],
    slideNumber: { x: LAYOUT.width - 1.1, y: LAYOUT.height - 0.55, w: 0.6, h: 0.3, fontSize: SIZES.slideNumber, color: COLORS.soft },
  });

  slides.forEach((data) => {
    if (data.kind === "cover") return addCover(presentation, data);

    const slide = presentation.addSlide({ masterName: CONTENT_MASTER });

    slide.addText(runsOf(titleOf(data)), { placeholder: "title" });
    BODIES[data.kind](presentation, slide, data);
  });

  return presentation;
}

function pptxGenJSPath() {
  const globalModules = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();

  return require.resolve("pptxgenjs", { paths: [globalModules] });
}

async function withoutFolderEntries(JSZip, buffer) {
  const archive = await JSZip.loadAsync(buffer);
  const folders = Object.keys(archive.files).filter((name) => archive.files[name].dir);
  folders.forEach((name) => delete archive.files[name]);

  return archive.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

async function writeDeck(slides, file) {
  const libraryPath = pptxGenJSPath();
  const JSZip = require(require.resolve("jszip", { paths: [libraryPath] }));
  const buffer = await buildDeck(require(libraryPath), slides).write({ outputType: "nodebuffer" });
  fs.writeFileSync(file, await withoutFolderEntries(JSZip, buffer));
}

module.exports = { buildDeck, codeFontSize, withoutFolderEntries, writeDeck };
