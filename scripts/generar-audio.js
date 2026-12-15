#!/usr/bin/env node
"use strict";

const { spawnSync, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const vm = require("node:vm");
const { textFingerprint, staleLessons, renderDataFile, readDataFile } = require("./audio-grabado.js");

const TUTORIALS_DIRECTORY = path.join(process.cwd(), "tutorials");
const DATA_FILE = path.join(TUTORIALS_DIRECTORY, "audios.js");
const COURSES_FILE = path.join(TUTORIALS_DIRECTORY, "courses.js");
const FLAGS = Object.freeze({ course: "--curso", output: "--salida", release: "--release", force: "--forzar", stale: "--desfasados" });
const ERROR_TAIL_CHARACTERS = 800;
const RELEASES_URL = "https://github.com/dGran/MentorAI/releases/download";
const VOICE = { id: "es_ES-sharvard-medium:F", model: "es_ES-sharvard-medium", speaker: "1" };
const PIPER_VOICES_DIRECTORY = path.join(os.homedir(), ".local", "share", "agent-flow", "piper-voices");
const PIPER_SENTENCE_SILENCE_SECONDS = "0.25";
const DEFAULT_OUTPUT_DIRECTORY = path.join(os.homedir(), ".cache", "mentorai-audio");
const SAMPLE_RATE = "22050";
const MP3_BITRATE = "48k";
const MILLISECONDS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const BYTES_PER_KILOBYTE = 1024;
const STALE_EXIT_CODE = 1;
const FAILURE_EXIT_CODE = 2;
const USAGE = `Uso:
  node scripts/generar-audio.js ${FLAGS.course} <slug> [${FLAGS.output} <carpeta>] [${FLAGS.release} <etiqueta>] [${FLAGS.force}]
  node scripts/generar-audio.js ${FLAGS.stale}

Necesita Playwright (global), Piper con la voz ${VOICE.model} y ffmpeg con libmp3lame.`;

function lessonFile(slug) {
  return path.join(TUTORIALS_DIRECTORY, `${slug}.html`);
}

function option(name) {
  const index = process.argv.indexOf(name);

  return index === -1 ? null : process.argv[index + 1];
}

function loadPlaywright() {
  const globalModules = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();

  return require(require.resolve("playwright", { paths: [globalModules] }));
}

function lessonsOfCourse(courseSlug) {
  const sandbox = { window: {} };

  vm.runInNewContext(fs.readFileSync(COURSES_FILE, "utf8"), sandbox);

  const course = sandbox.window.MENTORAI_COURSES.find((candidate) => candidate.slug === courseSlug);

  if (!course) throw new Error(`no existe el curso ${courseSlug}`);

  return course.modules ? course.modules.flatMap((courseModule) => courseModule.lessons) : course.lessons;
}

async function narrationOf(page, slug) {
  await page.goto(pathToFileURL(lessonFile(slug)).href);
  await page.waitForFunction(() => window.MENTORAI_PRONUNCIATION && window.MentorAI?.TutorialAudio?.textChunks);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForFunction(() => {
    const slug = window.MentorAI.currentTutorialSlug();
    const prose = document.querySelector("article.prose");
    const isChecksShown = !window.MENTORAI_CHECKS?.[slug] || Boolean(prose.querySelector(".check"));
    const isExamShown = !window.MentorAI.TutorialNav?.examCourseOf(slug) || Boolean(prose.querySelector(".quiz"));

    return Boolean(window.MENTORAI_CHECKS) && isChecksShown && isExamShown;
  });

  return page.evaluate(() => {
    const chunks = window.MentorAI.TutorialAudio.textChunks(document.querySelector("article.prose"));

    return chunks.map(({ text, pauseAfterMs }) => ({ text, pauseAfterMs }));
  });
}

async function withNarrations(slugs, onLesson) {
  const browser = await loadPlaywright().chromium.launch();

  try {
    const page = await browser.newPage();

    for (const slug of slugs) {
      await onLesson(slug, await narrationOf(page, slug));
    }
  } finally {
    await browser.close();
  }
}

function run(command, args, input) {
  const result = spawnSync(command, args, { input, encoding: "utf8" });

  if (result.status === 0) return;

  throw new Error(`${command} falló:\n${(result.stderr || result.error?.message || "").slice(-ERROR_TAIL_CHARACTERS)}`);
}

function synthesizeSentence(text, wavFile) {
  run("piper", [
    "--model", VOICE.model, "--data-dir", PIPER_VOICES_DIRECTORY, "--speaker", VOICE.speaker,
    "--sentence-silence", PIPER_SENTENCE_SILENCE_SECONDS, "--output-file", wavFile,
  ], `${text}\n`);
}

function joinWithPauses(sentences, fingerprint, mp3File) {
  const inputs = sentences.flatMap(({ wavFile }) => ["-i", wavFile]);
  const padded = sentences.map(({ pauseAfterMs }, index) => {
    const pauseSeconds = index === sentences.length - 1 ? 0 : pauseAfterMs / MILLISECONDS_PER_SECOND;

    return `[${index}:a]aresample=${SAMPLE_RATE},aformat=channel_layouts=mono,apad=pad_dur=${pauseSeconds}[s${index}]`;
  });
  const joined = `${sentences.map((_, index) => `[s${index}]`).join("")}concat=n=${sentences.length}:v=0:a=1[out]`;

  run("ffmpeg", [
    "-y", "-loglevel", "error", ...inputs, "-filter_complex", [...padded, joined].join(";"), "-map", "[out]",
    "-c:a", "libmp3lame", "-b:a", MP3_BITRATE, "-metadata", `comment=textSha256:${fingerprint}`, mp3File,
  ]);
}

function durationSeconds(file) {
  const result = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
  const seconds = Number(result.stdout);

  if (result.status !== 0 || !(seconds > 0)) throw new Error(`ffprobe no pudo medir ${file}:\n${result.stderr ?? ""}`);

  return Number(seconds.toFixed(1));
}

function recordLesson(chunks, mp3File) {
  const workDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "mentorai-audio-"));

  try {
    const sentences = chunks.map(({ text, pauseAfterMs }, index) => {
      const wavFile = path.join(workDirectory, `${index}.wav`);

      synthesizeSentence(text, wavFile);

      return { wavFile, pauseAfterMs };
    });

    joinWithPauses(sentences, textFingerprint(chunks, VOICE.id), mp3File);
  } finally {
    fs.rmSync(workDirectory, { recursive: true, force: true });
  }
}

function recordAndMeasure(chunks, mp3File) {
  const startedAt = performance.now();

  recordLesson(chunks, mp3File);

  return {
    synthesisSeconds: (performance.now() - startedAt) / MILLISECONDS_PER_SECOND,
    seconds: durationSeconds(mp3File),
    bytes: fs.statSync(mp3File).size,
  };
}

function lessonReport(slug, sentenceCount, { seconds, bytes, synthesisSeconds }) {
  const kilobytes = Math.round(bytes / BYTES_PER_KILOBYTE);

  return `${slug}: ${sentenceCount} frases, ${seconds} s de audio, ${kilobytes} KB, generado en ${synthesisSeconds.toFixed(1)} s`;
}

function addMeasure(totals, measure) {
  for (const key of Object.keys(totals)) {
    totals[key] += measure[key];
  }
}

async function generateCourse(courseSlug) {
  const outputDirectory = path.join(option(FLAGS.output) ?? DEFAULT_OUTPUT_DIRECTORY, courseSlug);
  const release = option(FLAGS.release) ?? `audio-${courseSlug}`;
  const isForced = process.argv.includes(FLAGS.force);
  const data = readDataFile(DATA_FILE);
  const totals = { seconds: 0, bytes: 0, synthesisSeconds: 0 };

  fs.mkdirSync(outputDirectory, { recursive: true });

  await withNarrations(lessonsOfCourse(courseSlug), async (slug, chunks) => {
    const fingerprint = textFingerprint(chunks, VOICE.id);
    const mp3File = path.join(outputDirectory, `${slug}.mp3`);
    const isCurrent = data.lessons[slug]?.textSha256 === fingerprint && fs.existsSync(mp3File);

    if (isCurrent && !isForced) {
      console.log(`${slug}: al día, no se regenera`);
      return;
    }

    const measure = recordAndMeasure(chunks, mp3File);
    const { seconds, bytes } = measure;

    data.lessons[slug] = { url: `${RELEASES_URL}/${release}/${slug}.mp3`, voice: VOICE.id, textSha256: fingerprint, seconds, bytes };
    fs.writeFileSync(DATA_FILE, renderDataFile(data));
    addMeasure(totals, measure);
    console.log(lessonReport(slug, chunks.length, measure));
  });

  printTotals(totals, outputDirectory, release);
}

function printTotals({ seconds, bytes, synthesisSeconds }, outputDirectory, release) {
  if (seconds === 0) return;

  const minutes = seconds / SECONDS_PER_MINUTE;

  const kilobytes = bytes / BYTES_PER_KILOBYTE;
  const megabytes = kilobytes / BYTES_PER_KILOBYTE;

  console.log(`Total: ${minutes.toFixed(1)} min de audio, ${megabytes.toFixed(1)} MB, ${Math.round(kilobytes / minutes)} KB/min, ` +
    `${(synthesisSeconds / minutes).toFixed(1)} s de generación por minuto`);
  console.log(`Ficheros en ${outputDirectory}; súbelos a la Release ${release}.`);
}

async function listStale() {
  const recordings = readDataFile(DATA_FILE).lessons;
  const fingerprints = {};

  const lessonsStillPublished = Object.keys(recordings).filter((slug) => fs.existsSync(lessonFile(slug)));

  await withNarrations(lessonsStillPublished, async (slug, chunks) => {
    fingerprints[slug] = textFingerprint(chunks, recordings[slug].voice);
  });

  const stale = staleLessons(recordings, fingerprints);

  if (stale.length === 0) {
    console.log(`Los ${Object.keys(recordings).length} audios están al día.`);
    return;
  }

  console.log(`Audio desfasado (${stale.length}):\n${stale.map((slug) => `  ${slug}`).join("\n")}`);
  process.exitCode = STALE_EXIT_CODE;
}

async function main() {
  if (process.argv.includes(FLAGS.stale)) return listStale();

  const courseSlug = option(FLAGS.course);

  if (!courseSlug) {
    console.log(USAGE);
    return;
  }

  return generateCourse(courseSlug);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = FAILURE_EXIT_CODE;
});
