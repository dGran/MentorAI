"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const vm = require("node:vm");

const SELECTORS_BY_KIND = Object.freeze({
  code: ".code-block",
  p: "article.prose p",
  li: "article.prose li",
  table: "article.prose table",
  callout: ".callout",
});
const HERO_SELECTORS = Object.freeze({ "hero:title": ".tutorial-hero__title", "hero:lead": ".tutorial-hero__lead" });
const CLIP_END_MOMENT = "fin";
const HIDDEN_FROM_RECORDING_STYLE = ".vd-cursor, .lesson-video { display: none !important; }";
const SRT_TIME = /(\d+):(\d+):(\d+),(\d+)/;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_MINUTE = 60;
const MILLISECONDS_PER_SECOND = 1000;

function focusTarget(focus) {
  if (HERO_SELECTORS[focus]) return { css: HERO_SELECTORS[focus] };

  if (focus.startsWith("#") || focus.startsWith(".")) return { css: focus };

  const separator = focus.indexOf(":");
  const css = SELECTORS_BY_KIND[focus.slice(0, separator)];

  if (!css) throw new Error(`foco desconocido: ${focus}`);

  return { css, text: focus.slice(separator + 1) };
}

function numberedScenes(guion) {
  let number = 1;

  return guion.sections.map((section) => ({
    id: section.id,
    scenes: section.scenes.map((scene) => ({ ...scene, number: (number += 1), moment: `e${number}` })),
  }));
}

function buildVideoJson(guion) {
  const sections = numberedScenes(guion);
  const scenes = sections.flatMap((section) =>
    section.scenes.map((scene, sceneIndex) => ({
      clip: section.id,
      from: scene.moment,
      to: section.scenes[sceneIndex + 1]?.moment ?? CLIP_END_MOMENT,
      say: scene.say,
    })),
  );

  return {
    title: guion.cover.title,
    theme: "neutro",
    style: "tutorial",
    music: false,
    narration: { engine: "files", lang: "es-ES" },
    scenes: [{ cover: guion.cover }, ...scenes, { ending: guion.ending }],
  };
}

function buildRecordModule(guion, lessonUrl, secondsByNumber) {
  const clips = Object.fromEntries(
    numberedScenes(guion).map((section) => [
      section.id,
      section.scenes.map((scene) => [scene.moment, focusTarget(scene.focus), secondsByNumber[scene.number]]),
    ]),
  );

  return `const LESSON_URL = ${JSON.stringify(lessonUrl)};
const CLIPS = ${JSON.stringify(clips, null, 2)};
const HIDDEN_FROM_RECORDING_STYLE = ${JSON.stringify(HIDDEN_FROM_RECORDING_STYLE)};

function locate(rec, target) {
  const locator = rec.page.locator(target.css);

  return target.text === undefined ? locator : locator.filter({ hasText: target.text });
}

function clip(scenes) {
  return {
    async run(rec) {
      await rec.goto(LESSON_URL);
      await rec.page.addStyleTag({ content: HIDDEN_FROM_RECORDING_STYLE });
      rec.markStart();

      for (const [moment, target, seconds] of scenes) {
        rec.moment(moment);
        await rec.highlight(locate(rec, target), { seconds });
      }

      rec.moment(${JSON.stringify(CLIP_END_MOMENT)});
    },
  };
}

export default Object.fromEntries(Object.entries(CLIPS).map(([name, scenes]) => [name, clip(scenes)]));
`;
}

function srtSeconds(stamp) {
  const [, hours, minutes, seconds, milliseconds] = stamp.match(SRT_TIME).map(Number);

  return hours * SECONDS_PER_HOUR + minutes * SECONDS_PER_MINUTE + seconds + milliseconds / MILLISECONDS_PER_SECOND;
}

function parseSrt(text) {
  return text
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .map((block) => block.trim().split("\n"))
    .filter((lines) => lines.length >= 3 && lines[1].includes("-->"))
    .map(([, times, ...caption]) => {
      const [start, end] = times.split("-->").map((stamp) => srtSeconds(stamp.trim()));

      return [start, end, caption.join("\n")];
    });
}

function renderSubtitlesFile(slug, cues) {
  return `window.MENTORAI_SUBTITLES = window.MENTORAI_SUBTITLES || {};
window.MENTORAI_SUBTITLES[${JSON.stringify(slug)}] = ${JSON.stringify(cues, null, 2)};
`;
}

function guionFingerprint(guionText) {
  return crypto.createHash("sha256").update(guionText).digest("hex");
}

function renderVideosFile(data) {
  return `window.MENTORAI_LESSON_VIDEOS = ${JSON.stringify(data, null, 2)};\n`;
}

function readVideosFile(file) {
  if (!fs.existsSync(file)) return { lessons: {} };

  const sandbox = { window: {} };

  vm.runInNewContext(fs.readFileSync(file, "utf8"), sandbox);

  return JSON.parse(JSON.stringify(sandbox.window.MENTORAI_LESSON_VIDEOS));
}

module.exports = {
  focusTarget,
  numberedScenes,
  buildVideoJson,
  buildRecordModule,
  parseSrt,
  renderSubtitlesFile,
  guionFingerprint,
  renderVideosFile,
  readVideosFile,
};
