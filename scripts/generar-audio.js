#!/usr/bin/env node
"use strict";

const { spawnSync, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const vm = require("node:vm");
const { textFingerprint, staleLessons, renderDataFile, readDataFile } = require("./audio-grabado.js");

const ROOT = process.cwd();
const DATA_FILE = path.join(ROOT, "tutorials", "audios.js");
const COURSES_FILE = path.join(ROOT, "tutorials", "courses.js");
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
  node scripts/generar-audio.js --curso <slug> [--salida <carpeta>] [--release <etiqueta>] [--forzar]
  node scripts/generar-audio.js --desfasados

Necesita Playwright (global), Piper con la voz ${VOICE.model} y ffmpeg con libmp3lame.`;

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

  return course.modules ? course.modules.flatMap((module) => module.lessons) : course.lessons;
}

async function narrationOf(page, slug) {
  await page.goto(pathToFileURL(path.join(ROOT, "tutorials", `${slug}.html`)).href);
  await page.waitForFunction(() => window.MENTORAI_PRONUNCIATION && window.MentorAI?.TutorialAudio?.textChunks);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForFunction(() => {
    const slug = window.MentorAI.currentTutorialSlug();
    const prose = document.querySelector("article.prose");
    const isChecksShown = !window.MENTORAI_CHECKS?.[slug] || Boolean(prose.querySelector(".check"));
    const isExamShown = !window.MentorAI.TutorialNav?.examCourseOf(slug) || Boolean(prose.querySelector(".quiz"));

    return Boolean(window.MENTORAI_CHECKS) && isChecksShown && isExamShown;
  });

  return page.evaluate(() =>
    window.MentorAI.TutorialAudio.textChunks(document.querySelector("article.prose")).map(({ text, pauseAfterMs }) => ({ text, pauseAfterMs })),
  );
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

  throw new Error(`${command} falló:\n${(result.stderr || result.error?.message || "").slice(-800)}`);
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

  return Number(Number(result.stdout).toFixed(1));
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

async function generateCourse(courseSlug) {
  const outputDirectory = path.join(option("--salida") ?? DEFAULT_OUTPUT_DIRECTORY, courseSlug);
  const release = option("--release") ?? `audio-${courseSlug}`;
  const isForced = process.argv.includes("--forzar");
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

    const startedAt = performance.now();

    recordLesson(chunks, mp3File);

    const synthesisSeconds = (performance.now() - startedAt) / MILLISECONDS_PER_SECOND;
    const seconds = durationSeconds(mp3File);
    const bytes = fs.statSync(mp3File).size;

    data.lessons[slug] = { url: `${RELEASES_URL}/${release}/${slug}.mp3`, voice: VOICE.id, textSha256: fingerprint, seconds, bytes };
    fs.writeFileSync(DATA_FILE, renderDataFile(data));
    Object.assign(totals, { seconds: totals.seconds + seconds, bytes: totals.bytes + bytes, synthesisSeconds: totals.synthesisSeconds + synthesisSeconds });
    console.log(`${slug}: ${chunks.length} frases, ${seconds} s de audio, ${Math.round(bytes / BYTES_PER_KILOBYTE)} KB, generado en ${synthesisSeconds.toFixed(1)} s`);
  });

  printTotals(totals, outputDirectory, release);
}

function printTotals({ seconds, bytes, synthesisSeconds }, outputDirectory, release) {
  if (seconds === 0) return;

  const minutes = seconds / SECONDS_PER_MINUTE;

  console.log(`Total: ${minutes.toFixed(1)} min de audio, ${(bytes / BYTES_PER_KILOBYTE / BYTES_PER_KILOBYTE).toFixed(1)} MB, ` +
    `${Math.round(bytes / BYTES_PER_KILOBYTE / minutes)} KB/min, ${(synthesisSeconds / minutes).toFixed(1)} s de generación por minuto`);
  console.log(`Ficheros en ${outputDirectory}; súbelos a la Release ${release}.`);
}

async function listStale() {
  const recordings = readDataFile(DATA_FILE).lessons;
  const fingerprints = {};

  await withNarrations(Object.keys(recordings).filter((slug) => fs.existsSync(path.join(ROOT, "tutorials", `${slug}.html`))), async (slug, chunks) => {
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
  if (process.argv.includes("--desfasados")) return listStale();

  const courseSlug = option("--curso");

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
