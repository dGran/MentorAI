#!/usr/bin/env node
"use strict";

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { run, synthesizeSentence, durationSeconds, loadPlaywright, sitePronouncer } = require("./voz-local.js");
const { fingerprintOfLesson } = require("./huella-de-leccion.js");
const {
  focusTarget,
  numberedScenes,
  buildVideoJson,
  buildRecordModule,
  parseSrt,
  renderSubtitlesFile,
  guionFingerprint,
  renderVideosFile,
  readVideosFile,
} = require("./video-leccion.js");

const ROOT = process.cwd();
const TUTORIALS_DIRECTORY = path.join(ROOT, "tutorials");
const GUIONES_DIRECTORY = path.join(ROOT, "scripts", "video", "guiones");
const VIDEOS_FILE = path.join(TUTORIALS_DIRECTORY, "videos.js");
const SUBTITLES_DIRECTORY = "tutorials/subtitulos";
const VIDEO_DEMO = path.join(os.homedir(), ".agent-flow", "scripts", "video-demo.mjs");
const EXTERNAL_ROOT = process.env.VIDEO_DEMO_EXTERNAL_ROOT ?? path.join(os.homedir(), "Videos", "video-demo");
const SITE_URL = "https://dgran.github.io/MentorAI/tutorials";
const RELEASES_URL = "https://github.com/dGran/MentorAI/releases/download";
const HOLD_AFTER_SENTENCE_SECONDS = 0.4;
const WEB_ENCODING = Object.freeze([
  "-c:v", "libx264", "-preset", "slow", "-crf", "34", "-tune", "stillimage", "-pix_fmt", "yuv420p",
  "-c:a", "aac", "-b:a", "64k", "-ac", "1", "-sn", "-movflags", "+faststart",
]);
const SOURCE_FINGERPRINT_FILE = "lesson.sha256";
const FLAGS = Object.freeze({ lesson: "--leccion", prepare: "--preparar", register: "--registrar", release: "--release", stale: "--desfasados" });
const STALE_EXIT_CODE = 1;
const FAILURE_EXIT_CODE = 2;
const USAGE = `Uso:
  node scripts/generar-video.js ${FLAGS.lesson} <slug> ${FLAGS.prepare}
  node scripts/generar-video.js ${FLAGS.lesson} <slug> ${FLAGS.register} ${FLAGS.release} <etiqueta>
  node scripts/generar-video.js ${FLAGS.stale}

El guion vive en scripts/video/guiones/<slug>.json. Necesita Playwright (global), Piper, ffmpeg y video-demo de agent-flow.`;

function option(name) {
  const index = process.argv.indexOf(name);

  return index === -1 ? null : process.argv[index + 1];
}

function guionFile(slug) {
  return path.join(GUIONES_DIRECTORY, `${slug}.json`);
}

function videoDirectory(slug) {
  return path.join(EXTERNAL_ROOT, slug);
}

async function checkAgainstLesson(guion) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(TUTORIALS_DIRECTORY, `${guion.lesson}.html`)).href);

    const headingIds = await page.$$eval("article.prose h2[id]", (nodes) => nodes.map((node) => node.id));
    const problems = await focusProblems(page, guion);
    const covered = new Set(guion.sections.map((section) => section.id));

    headingIds.filter((id) => !covered.has(id)).forEach((id) => problems.push(`la sección #${id} no tiene guion`));

    if (problems.length > 0) throw new Error(`el guion no cuadra con la lección:\n${problems.join("\n")}`);
  } finally {
    await browser.close();
  }
}

async function focusProblems(page, guion) {
  const problems = [];

  for (const section of numberedScenes(guion)) {
    for (const scene of section.scenes) {
      const target = focusTarget(scene.focus);
      const locator = page.locator(target.css);
      const count = await (target.text === undefined ? locator : locator.filter({ hasText: target.text })).count();

      if (count !== 1) problems.push(`escena ${scene.number} (${scene.focus}): ${count} elementos en la lección`);
    }
  }

  return problems;
}

function recordSentences(guion, voiceDirectory) {
  const pronounce = sitePronouncer();
  const secondsByNumber = {};

  fs.rmSync(voiceDirectory, { recursive: true, force: true });
  fs.mkdirSync(voiceDirectory, { recursive: true });

  for (const scene of numberedScenes(guion).flatMap((section) => section.scenes)) {
    const wavFile = path.join(voiceDirectory, `${String(scene.number).padStart(2, "0")}.wav`);

    synthesizeSentence(pronounce(scene.say), wavFile);
    secondsByNumber[scene.number] = Number((durationSeconds(wavFile) + HOLD_AFTER_SENTENCE_SECONDS).toFixed(2));
  }

  return secondsByNumber;
}

function ensureVideoProject(slug) {
  if (fs.existsSync(path.join(videoDirectory(slug), "external.json"))) return;

  execFileSync("node", [VIDEO_DEMO, "new", slug, "--external", `${SITE_URL}/${slug}.html`], { stdio: "inherit" });
}

function sourceFingerprintFile(slug) {
  return path.join(videoDirectory(slug), SOURCE_FINGERPRINT_FILE);
}

function preparedSourceFingerprint(slug) {
  const file = sourceFingerprintFile(slug);

  if (!fs.existsSync(file)) throw new Error(`falta ${file}: vuelve a ejecutar ${FLAGS.prepare} ${slug}`);

  return fs.readFileSync(file, "utf8").trim();
}

async function prepare(slug) {
  const guion = JSON.parse(fs.readFileSync(guionFile(slug), "utf8"));
  await checkAgainstLesson(guion);
  const directory = videoDirectory(slug);

  ensureVideoProject(slug);

  const secondsByNumber = recordSentences(guion, path.join(directory, "voz"));
  const totalSeconds = Object.values(secondsByNumber).reduce((sum, seconds) => sum + seconds, 0);

  fs.writeFileSync(path.join(directory, "video.json"), `${JSON.stringify(buildVideoJson(guion), null, 2)}\n`);
  fs.writeFileSync(sourceFingerprintFile(slug), `${fingerprintOfLesson(path.join(ROOT, "tutorials"), slug)}\n`);
  fs.writeFileSync(path.join(directory, "record.mjs"), buildRecordModule(guion, `${SITE_URL}/${slug}.html`, secondsByNumber));

  console.log(`${Object.keys(secondsByNumber).length} frases, ${(totalSeconds / 60).toFixed(1)} min de voz, en ${directory}`);
  console.log(`Clips: ${guion.sections.map((section) => section.id).join(" ")}`);
  console.log(`Graba cada uno con: node ${VIDEO_DEMO} record ${slug} <clip> --external; luego render ${slug} --external`);
}

function register(slug) {
  const release = option(FLAGS.release);

  if (!release) throw new Error(`falta ${FLAGS.release} <etiqueta>`);

  const finalDirectory = path.join(videoDirectory(slug), "final");
  const mp4File = path.join(finalDirectory, `${slug}-web.mp4`);
  const subtitlesPath = `${SUBTITLES_DIRECTORY}/${slug}.js`;
  const cues = parseSrt(fs.readFileSync(path.join(finalDirectory, `${slug}.srt`), "utf8"));
  const data = readVideosFile(VIDEOS_FILE);

  run("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(finalDirectory, `${slug}.mp4`), ...WEB_ENCODING, mp4File]);
  fs.mkdirSync(path.join(ROOT, SUBTITLES_DIRECTORY), { recursive: true });
  fs.writeFileSync(path.join(ROOT, subtitlesPath), renderSubtitlesFile(slug, cues));
  data.lessons[slug] = {
    url: `${RELEASES_URL}/${release}/${slug}.mp4`,
    seconds: durationSeconds(mp4File),
    bytes: fs.statSync(mp4File).size,
    guionSha256: guionFingerprint(fs.readFileSync(guionFile(slug), "utf8")),
    sourceSha256: preparedSourceFingerprint(slug),
    subtitles: subtitlesPath,
  };
  fs.writeFileSync(VIDEOS_FILE, renderVideosFile(data));

  console.log(`${slug}: ${data.lessons[slug].seconds} s, ${cues.length} subtítulos. Sube ${mp4File} a la Release ${release} como ${slug}.mp4.`);
}

function listStale() {
  const lessons = readVideosFile(VIDEOS_FILE).lessons;
  const stale = Object.entries(lessons)
    .filter(([slug, video]) => !fs.existsSync(guionFile(slug)) || guionFingerprint(fs.readFileSync(guionFile(slug), "utf8")) !== video.guionSha256)
    .map(([slug]) => slug);

  if (stale.length === 0) {
    console.log(`Los ${Object.keys(lessons).length} vídeos están al día con su guion.`);
    return;
  }

  console.log(`Vídeos cuyo guion cambió:\n${stale.join("\n")}`);
  process.exitCode = STALE_EXIT_CODE;
}

async function main() {
  if (process.argv.includes(FLAGS.stale)) return listStale();

  const slug = option(FLAGS.lesson);

  if (slug && process.argv.includes(FLAGS.prepare)) return prepare(slug);

  if (slug && process.argv.includes(FLAGS.register)) return register(slug);

  console.log(USAGE);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = FAILURE_EXIT_CODE;
});
