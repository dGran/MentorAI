"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { focusTarget, buildVideoJson, buildRecordModule, parseSrt, renderSubtitlesFile, guionFingerprint } = require("../video-leccion.js");

const GUION = {
  lesson: "gk-leccion",
  cover: { title: "Primeros pasos" },
  ending: { title: "Siguiente" },
  sections: [
    { id: "entrada", scenes: [{ focus: "hero:title", say: "Uno." }, { focus: "p:regla del envío", say: "Dos." }] },
    { id: "instalar", scenes: [{ focus: "#instalar", say: "Tres." }] },
  ],
};

test("each kind of focus points at its element of the lesson", () => {
  assert.deepEqual(focusTarget("hero:title"), { css: ".tutorial-hero__title" });
  assert.deepEqual(focusTarget("#instalar"), { css: "#instalar" });
  assert.deepEqual(focusTarget(".compare"), { css: ".compare" });
  assert.deepEqual(focusTarget("code:a: b"), { css: ".code-block", text: "a: b" });
  assert.deepEqual(focusTarget("p:regla"), { css: "article.prose p", text: "regla" });
  assert.throws(() => focusTarget("foto:algo"), /foco desconocido/);
});

test("the video starts with the cover, narrates every scene in order and ends with the closing card", () => {
  const video = buildVideoJson(GUION);

  assert.deepEqual(video.scenes[0], { cover: GUION.cover });
  assert.deepEqual(video.scenes.slice(1, -1).map((scene) => scene.say), ["Uno.", "Dos.", "Tres."]);
  assert.deepEqual(video.scenes.at(-1), { ending: GUION.ending });
});

test("each scene shows its stretch of its section's clip, without a step bar that twelve sections would not fit", () => {
  const video = buildVideoJson(GUION);

  assert.equal(video.steps, undefined);
  assert.deepEqual(
    video.scenes.slice(1, -1).map(({ clip, from, to }) => [clip, from, to]),
    [["entrada", "e2", "e3"], ["entrada", "e3", "fin"], ["instalar", "e4", "fin"]],
  );
});

test("the narration comes from the recorded files, so it is the site's voice and dictionary", () => {
  assert.deepEqual(buildVideoJson(GUION).narration, { engine: "files", lang: "es-ES" });
});

test("the recording script hides the cursor and the lesson's own video, and holds every scene for as long as its sentence lasts", async () => {
  const source = buildRecordModule(GUION, "https://example.test/gk-leccion.html", { 2: 3.5, 3: 4.25, 4: 2 });
  const events = [];
  const rec = {
    page: {
      locator: (css) => ({ css, filter: ({ hasText }) => ({ css, hasText }) }),
      addStyleTag: async ({ content }) => events.push(["style", content]),
    },
    goto: async (url) => events.push(["goto", url]),
    markStart: () => events.push(["start"]),
    moment: (name) => events.push(["moment", name]),
    highlight: async (target, { seconds }) => events.push(["highlight", { css: target.css, hasText: target.hasText }, seconds]),
  };
  const clips = await import(`data:text/javascript,${encodeURIComponent(source)}`);

  await clips.default.entrada.run(rec);

  assert.deepEqual(events, [
    ["goto", "https://example.test/gk-leccion.html"],
    ["style", ".vd-cursor, .lesson-video { display: none !important; }"],
    ["start"],
    ["moment", "e2"],
    ["highlight", { css: ".tutorial-hero__title", hasText: undefined }, 3.5],
    ["moment", "e3"],
    ["highlight", { css: "article.prose p", hasText: "regla del envío" }, 4.25],
    ["moment", "fin"],
  ]);
  assert.deepEqual(Object.keys(clips.default), ["entrada", "instalar"]);
});

test("the subtitles are read from the srt with their times in seconds", () => {
  const srt = "1\n00:00:01,500 --> 00:00:04,250\nPrimera frase.\n\n2\n00:01:02,000 --> 00:01:05,100\nSegunda frase\nen dos líneas.\n";

  assert.deepEqual(parseSrt(srt), [[1.5, 4.25, "Primera frase."], [62, 65.1, "Segunda frase\nen dos líneas."]]);
});

test("the subtitles file adds the lesson's cues to the shared global", () => {
  const sandbox = { window: { MENTORAI_SUBTITLES: { otra: [] } } };
  sandbox.window.window = sandbox.window;

  vm.runInNewContext(renderSubtitlesFile("gk-leccion", [[1, 2, "Hola."]]), sandbox.window);

  assert.deepEqual(Object.keys(sandbox.window.MENTORAI_SUBTITLES), ["otra", "gk-leccion"]);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.window.MENTORAI_SUBTITLES["gk-leccion"])), [[1, 2, "Hola."]]);
});

test("the guion fingerprint changes when the guion does", () => {
  assert.equal(guionFingerprint("a"), guionFingerprint("a"));
  assert.notEqual(guionFingerprint("a"), guionFingerprint("b"));
});
