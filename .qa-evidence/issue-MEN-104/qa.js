const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { execFileSync } = require("node:child_process");
const { chromium } = require(require.resolve("playwright", { paths: [execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim()] }));

const [, , HOST, OUT] = process.argv;
const SLUG = "gk-behat-primeros-pasos";
const LESSON = `${HOST}/tutorials/${SLUG}.html`;
const FILE_LESSON = pathToFileURL(path.resolve(`tutorials/${SLUG}.html`)).href;
const OTHER_LESSON = `${HOST}/tutorials/gk-que-es-bdd.html`;
const RELEASE = `https://github.com/dGran/MentorAI/releases/download/video-gherkin-bdd/${SLUG}.mp4`;
const results = [];

function record(id, criterion, isPass, detail) {
  results.push({ id, criterion, result: isPass ? "pasa" : "FALLA", detail });
  console.log(`${isPass ? "✅" : "❌"} ${id} ${criterion}\n   ${JSON.stringify(detail)}`);
}

async function openLesson(browser, url, { theme = "light", offline = false, block = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme, serviceWorkers: offline ? "allow" : "block" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && !message.text().includes("Failed to load resource") && errors.push(message.text()));
  if (block) await page.route(RELEASE, (route) => route.fulfill({ status: 404, body: "" }));
  if (offline) {
    await page.goto(url);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 20000 });
    await page.evaluate((lessonUrl) => new Promise((resolve) => {
      navigator.serviceWorker.addEventListener("message", (event) => {
        if (event.data?.type === "SAVE_PROGRESS" && event.data.done === event.data.total) resolve();
      });
      navigator.serviceWorker.controller.postMessage({ type: "SAVE_COURSE", slug: "qa", urls: [lessonUrl], requestId: "qa" });
    }), url);
    await context.setOffline(true);
    await page.reload();
  }
  if (!offline) await page.goto(url);
  await page.waitForLoadState("load").catch(() => {});
  await page.waitForTimeout(2500);
  return { context, page, errors };
}

async function lessonState(page) {
  return page.evaluate(() => {
    const figure = document.querySelector("figure.lesson-video");
    const video = figure?.querySelector("video");
    const toggle = figure?.querySelector(".lesson-video__subtitles");
    return {
      hasFigure: Boolean(figure),
      isFirstInProse: document.querySelector("article.prose")?.firstElementChild === figure,
      ariaLabel: video?.getAttribute("aria-label"),
      hasControls: video?.controls,
      caption: figure?.querySelector(".lesson-video__caption span")?.textContent,
      toggleVisible: toggle ? !toggle.hidden : false,
      tracks: video ? video.textTracks.length : 0,
      readyState: video?.readyState,
      duration: video ? Math.round(video.duration) : null,
      error: video?.error?.code ?? null,
    };
  });
}

async function toggleWithKeyboard(page) {
  await page.locator(".lesson-video__subtitles").waitFor({ state: "visible", timeout: 10000 });
  await page.locator(".lesson-video__subtitles").focus();
  await page.keyboard.press("Enter");
  const afterEnter = await page.evaluate(() => ({ mode: document.querySelector("figure.lesson-video video").textTracks[0].mode, pressed: document.querySelector(".lesson-video__subtitles").getAttribute("aria-pressed"), focused: document.activeElement.className }));
  await page.keyboard.press("Space");
  const afterSpace = await page.evaluate(() => ({ mode: document.querySelector("figure.lesson-video video").textTracks[0].mode, pressed: document.querySelector(".lesson-video__subtitles").getAttribute("aria-pressed") }));
  await page.keyboard.press("Enter");
  return { afterEnter, afterSpace };
}

async function showCueAt(page, seconds) {
  return page.evaluate(async (at) => {
    const video = document.querySelector("figure.lesson-video video");
    video.muted = true;
    video.currentTime = at;
    await new Promise((resolve) => video.addEventListener("seeked", resolve, { once: true }));
    return { at, cue: video.textTracks[0].activeCues?.[0]?.text ?? null };
  }, seconds);
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const theme of ["light", "dark"]) {
      const { context, page, errors } = await openLesson(browser, LESSON, { theme });
      await page.waitForFunction(() => document.querySelector("figure.lesson-video video")?.readyState >= 1, null, { timeout: 20000 }).catch(() => {});
      const state = await lessonState(page);
      const keyboard = await toggleWithKeyboard(page);
      const cue = await showCueAt(page, 12);
      await page.evaluate(() => document.querySelector("figure.lesson-video").scrollIntoView({ block: "center" }));
      await page.screenshot({ path: path.join(OUT, `c6-video-arriba-${theme}.png`) });
      record(`C5/C6-${theme}`, `Vídeo de la Release encima del texto, accesible y con subtítulos (http, tema ${theme})`,
        state.hasFigure && state.isFirstInProse && state.ariaLabel?.startsWith("Vídeo de la lección:") && state.hasControls && state.duration === 854 && state.error === null
          && keyboard.afterEnter.mode === "showing" && keyboard.afterEnter.pressed === "true" && keyboard.afterSpace.mode === "hidden" && keyboard.afterSpace.pressed === "false" && Boolean(cue.cue) && errors.length === 0,
        { state, keyboard, cue, errors });
      await context.close();
    }

    {
      const { context, page, errors } = await openLesson(browser, FILE_LESSON);
      await page.waitForFunction(() => document.querySelector("figure.lesson-video video")?.readyState >= 1, null, { timeout: 20000 }).catch(() => {});
      const state = await lessonState(page);
      const keyboard = await toggleWithKeyboard(page);
      const cue = await showCueAt(page, 12);
      await page.evaluate(() => document.querySelector("figure.lesson-video").scrollIntoView({ block: "center" }));
      await page.screenshot({ path: path.join(OUT, "c6-subtitulos-file.png") });
      record("C6-file", "Subtítulos por file://", state.hasFigure && state.tracks === 1 && keyboard.afterEnter.mode === "showing" && Boolean(cue.cue) && errors.length === 0, { state, keyboard, cue, errors });
      await context.close();
    }

    {
      const { context, page, errors } = await openLesson(browser, LESSON, { offline: true });
      const state = await lessonState(page);
      const firstBlock = await page.evaluate(() => document.querySelector("article.prose")?.firstElementChild?.tagName);
      const isOnline = await page.evaluate(() => navigator.onLine);
      const title = await page.evaluate(() => document.querySelector(".tutorial-hero__title")?.textContent.trim());
      await page.screenshot({ path: path.join(OUT, "c6-sin-red.png") });
      record("C6-sin-red", "Sin red, una lección guardada queda como hoy", !isOnline && title === "Primeros pasos con Behat 4" && !state.hasFigure && firstBlock === "P" && errors.length === 0, { isOnline, title, state, firstBlock, errors });
      await context.close();
    }

    {
      const { context, page, errors } = await openLesson(browser, LESSON, { block: true });
      await page.waitForTimeout(2000);
      const state = await lessonState(page);
      await page.screenshot({ path: path.join(OUT, "c6-fichero-falla.png") });
      record("C6-falla", "Si el fichero falla (404), la lección queda como hoy", !state.hasFigure && errors.length === 0, { state, errors });
      await context.close();
    }

    {
      const { context, page, errors } = await openLesson(browser, OTHER_LESSON);
      const state = await lessonState(page);
      record("C6-sin-entrada", "Una lección sin entrada en videos.js no cambia", !state.hasFigure && errors.length === 0, { state, errors });
      await context.close();
    }
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(OUT, "resultados.json"), JSON.stringify(results, null, 2));
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
