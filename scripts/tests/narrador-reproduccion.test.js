"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { MIN_AUDIBLE_PAUSE_MS, PAUSE_SEARCH_LIMIT_MS, FAR_FUTURE_MS, SPANISH_LANGUAGE, TRACK_LEFT, TRACK_WIDTH, SEEK_RATIO, createReader, paragraphs, proseNode } = require("./narrador-fixture.js");

const PAUSE_LESSON = {
  hero: { title: "Titulo", lead: "Entradilla" },
  nodes: [
    proseNode("h2", "Seccion"),
    proseNode("p", "Primero"),
    proseNode("p", "Segundo"),
    proseNode("h3", "Subseccion"),
    proseNode("li", "Elemento uno"),
    proseNode("li", "Elemento dos"),
    proseNode("code", "const value = 1;"),
    proseNode("p", "Final"),
  ],
};

const SPOKEN_INDEX = { title: 0, section: 2, firstParagraph: 3, subsection: 5, firstItem: 6, lastItem: 7, codeNotice: 8 };

async function measurePauseAfter(index) {
  const reader = createReader(PAUSE_LESSON);

  await reader.start();

  for (let step = 0; step < index; step += 1) {
    reader.finish(reader.spoken[step]);
    reader.clock.advance(FAR_FUTURE_MS);
  }

  assert.equal(reader.spoken.length, index + 1, "the next sentence must not be sent before the previous one ends");

  reader.finish(reader.spoken[index]);

  const sentBefore = reader.spoken.length;

  for (let elapsed = 0; elapsed <= PAUSE_SEARCH_LIMIT_MS; elapsed += 1) {
    if (reader.spoken.length > sentBefore) return elapsed;

    reader.clock.advance(1);
  }

  return Infinity;
}

for (const [name, index] of Object.entries(SPOKEN_INDEX)) {
  test(`there is an audible silence after ${name}`, async () => {
    const pause = await measurePauseAfter(index);

    assert.ok(pause >= MIN_AUDIBLE_PAUSE_MS, `the next sentence was sent after ${pause} ms`);
    assert.ok(pause < Infinity, "the next sentence was never sent");
  });
}

test("the silence after a heading is at least as long as the one between paragraphs", async () => {
  const headingPause = await measurePauseAfter(SPOKEN_INDEX.section);
  const paragraphPause = await measurePauseAfter(SPOKEN_INDEX.firstParagraph);

  assert.ok(headingPause >= paragraphPause);
  assert.ok(paragraphPause >= MIN_AUDIBLE_PAUSE_MS);
});

test("pausing during the silence holds the next sentence until resumed", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo") });

  await reader.start();
  reader.finish(reader.spoken[0]);

  await reader.clickInPanel(".audio-bar__toggle");
  const sentWhilePaused = reader.spoken.length;

  reader.clock.advance(FAR_FUTURE_MS);

  assert.deepEqual(reader.synthesisCalls.filter((call) => call === "pause"), ["pause"]);
  assert.equal(reader.spoken.length, sentWhilePaused);
  assert.equal(reader.spoken.length, 1);

  await reader.clickInPanel(".audio-bar__toggle");
  reader.clock.advance(FAR_FUTURE_MS);

  assert.deepEqual(reader.synthesisCalls.filter((call) => call === "resume"), ["resume"]);
  assert.deepEqual(
    reader.spoken.map((utterance) => utterance.text),
    ["Primero", "Segundo"],
  );
});

test("seeking with the track starts from the sentence at that proportion and cancels the current one", async () => {
  const reader = createReader({
    hero: { title: "Titulo uno", lead: "Entradilla" },
    nodes: paragraphs("Parrafo aa", "Parrafo bb"),
  });

  await reader.start();

  const track = reader.findPanel().querySelector(".audio-bar__track");
  track.rect = { left: TRACK_LEFT, width: TRACK_WIDTH };
  const cancelsBefore = reader.synthesisCalls.filter((call) => call === "cancel").length;
  const spokenBefore = reader.spoken.length;

  await reader.clickInPanel(".audio-bar__track", { clientX: TRACK_LEFT + SEEK_RATIO * TRACK_WIDTH });
  reader.clock.advance(PAUSE_SEARCH_LIMIT_MS);

  assert.ok(reader.synthesisCalls.filter((call) => call === "cancel").length > cancelsBefore);
  assert.equal(reader.spoken[spokenBefore].text, "Parrafo aa");
});

test("closing the bar cancels the speech and removes the bar", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo") });

  await reader.start();

  const cancelsBefore = reader.synthesisCalls.filter((call) => call === "cancel").length;

  await reader.clickInPanel(".audio-bar__close");

  assert.ok(reader.synthesisCalls.filter((call) => call === "cancel").length > cancelsBefore);
  assert.equal(reader.findPanel(), null);
  assert.equal(reader.button.classList.contains("is-playing"), false);
});

test("reading stops by itself when the last sentence ends", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo") });

  await reader.start();

  assert.notEqual(reader.findPanel(), null);

  reader.readEverything();

  assert.equal(reader.findPanel(), null);
  assert.equal(reader.button.classList.contains("is-playing"), false);
});

test("every sentence is read in Spanish without a voice when none is Spanish", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo"), voices: [{ lang: "en-US" }] });

  await reader.start();
  reader.readEverything();

  assert.equal(reader.spoken.length, 2);

  for (const utterance of reader.spoken) {
    assert.equal(utterance.lang, SPANISH_LANGUAGE);
    assert.equal(utterance.voice, undefined);
  }
});

test("a Spanish voice is used when the browser has one", async () => {
  const spanishVoice = { lang: "es-MX", name: "Spanish" };
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo"), voices: [{ lang: "en-US" }, spanishVoice] });

  await reader.start();
  reader.readEverything();

  assert.equal(reader.spoken.length, 2);

  for (const utterance of reader.spoken) {
    assert.equal(utterance.voice, spanishVoice);
  }
});

test("the toggle button pauses and then resumes the speech", async () => {
  const reader = createReader({ nodes: paragraphs("Primero") });

  await reader.start();
  await reader.clickInPanel(".audio-bar__toggle");
  await reader.clickInPanel(".audio-bar__toggle");

  assert.deepEqual(
    reader.synthesisCalls.filter((call) => call !== "cancel"),
    ["pause", "resume"],
  );
});

test("a sentence that ends with an error does not stop the reading", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo") });

  await reader.start();
  reader.spoken[0].onerror?.({ error: "synthesis-failed" });
  reader.clock.advance(FAR_FUTURE_MS);

  assert.deepEqual(
    reader.spoken.map((utterance) => utterance.text),
    ["Primero", "Segundo"],
  );
});

test("pausing and then closing leaves the speech ready for the next reading", async () => {
  const reader = createReader({ nodes: paragraphs("Primero") });

  await reader.start();
  await reader.clickInPanel(".audio-bar__toggle");
  await reader.clickInPanel(".audio-bar__close");
  await reader.start();
  reader.clock.advance(PAUSE_SEARCH_LIMIT_MS);

  assert.deepEqual(
    reader.synthesisCalls.filter((call) => call !== "cancel"),
    ["pause", "resume"],
  );
  assert.equal(reader.spoken.length, 2);
});

test("when the page goes to the background the rest of the lesson is queued at once", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo", "Tercero") });

  await reader.start();
  reader.goToBackground();

  assert.deepEqual(
    reader.spoken.map((utterance) => utterance.text),
    ["Primero", "Segundo", "Tercero"],
  );

  reader.spoken.forEach((utterance) => reader.finish(utterance));

  assert.equal(reader.findPanel(), null);
});

test("a sentence waiting in the silence is not sent twice when the page goes to the background", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo", "Tercero") });

  await reader.start();
  reader.finish(reader.spoken[0]);
  reader.goToBackground();
  reader.clock.advance(FAR_FUTURE_MS);

  assert.deepEqual(
    reader.spoken.map((utterance) => utterance.text),
    ["Primero", "Segundo", "Tercero"],
  );
});

test("a paused reading stays paused when the page goes to the background", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo") });

  await reader.start();
  await reader.clickInPanel(".audio-bar__toggle");
  reader.goToBackground();

  assert.equal(reader.spoken.length, 1);
});

test("leaving the page stops the reading instead of queueing the rest of the lesson", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo", "Tercero") });

  await reader.start();
  reader.leavePage();

  assert.equal(reader.spoken.length, 1);
  assert.ok(reader.synthesisCalls.includes("cancel"));
  assert.equal(reader.findPanel(), null);
});

test("when the engine drops the queue in the background the reading pauses at the first lost sentence", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo", "Tercero") });

  await reader.start();
  reader.goToBackground();
  reader.finish(reader.spoken[0]);
  reader.spoken[1].onerror?.({ error: "interrupted" });
  reader.spoken[2].onerror?.({ error: "interrupted" });

  assert.notEqual(reader.findPanel(), null);
  assert.equal(reader.findPanel().querySelector(".audio-bar__status").textContent, "Pausado");

  await reader.clickInPanel(".audio-bar__toggle");

  assert.equal(reader.spoken.at(-1).text, "Segundo");
});

test("in the background a sentence that fails on its own is skipped and the reading goes on", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo", "Tercero") });

  await reader.start();
  reader.goToBackground();
  reader.finish(reader.spoken[0]);
  reader.spoken[1].onerror?.({ error: "synthesis-failed" });

  assert.notEqual(reader.findPanel(), null);
  assert.equal(reader.findPanel().querySelector(".audio-bar__status").textContent, "Escuchando");
  assert.equal(reader.spoken.length, 3);
});

test("when the queue is dropped the reading pauses at the first sentence that had not finished", async () => {
  const reader = createReader({ nodes: paragraphs("Primero", "Segundo", "Tercero") });

  await reader.start();
  reader.goToBackground();
  reader.finish(reader.spoken[0]);
  reader.spoken[2].onerror?.({ error: "interrupted" });
  await reader.clickInPanel(".audio-bar__toggle");

  assert.equal(reader.spoken.at(-1).text, "Segundo");
});

test("seeking while a sentence sounds speaks the target sentence even when the engine ignores speech right after a cancel", async () => {
  const reader = createReader({
    hero: { title: "Titulo uno", lead: "Entradilla" },
    nodes: paragraphs("Parrafo aa", "Parrafo bb"),
    isEngineDeafAfterCancel: true,
  });

  await reader.start();

  const track = reader.findPanel().querySelector(".audio-bar__track");
  track.rect = { left: TRACK_LEFT, width: TRACK_WIDTH };

  await reader.clickInPanel(".audio-bar__track", { clientX: TRACK_LEFT + SEEK_RATIO * TRACK_WIDTH });
  reader.clock.advance(PAUSE_SEARCH_LIMIT_MS);

  assert.deepEqual(reader.stuck.map((utterance) => utterance.text), []);
  assert.equal(reader.spoken.at(-1).text, "Parrafo aa");
});

test("closing while a sentence sounds and listening again right away speaks the first sentence", async () => {
  const reader = createReader({
    hero: { title: "Titulo uno", lead: "Entradilla" },
    nodes: paragraphs("Parrafo aa"),
    isEngineDeafAfterCancel: true,
  });

  await reader.start();
  await reader.clickInPanel(".audio-bar__close");
  await reader.start();
  reader.clock.advance(PAUSE_SEARCH_LIMIT_MS);

  assert.deepEqual(reader.stuck.map((utterance) => utterance.text), []);
  assert.equal(reader.spoken.at(-1).text, "Titulo uno");
});

test("going to the background right after seeking queues the lesson from the target sentence", async () => {
  const reader = createReader({
    hero: { title: "Titulo uno", lead: "Entradilla" },
    nodes: paragraphs("Parrafo aa", "Parrafo bb"),
    isEngineDeafAfterCancel: true,
  });

  await reader.start();

  const track = reader.findPanel().querySelector(".audio-bar__track");
  track.rect = { left: TRACK_LEFT, width: TRACK_WIDTH };
  const spokenBefore = reader.spoken.length;

  await reader.clickInPanel(".audio-bar__track", { clientX: TRACK_LEFT + SEEK_RATIO * TRACK_WIDTH });
  reader.goToBackground();
  reader.clock.advance(PAUSE_SEARCH_LIMIT_MS);

  assert.deepEqual(reader.stuck.map((utterance) => utterance.text), []);
  assert.deepEqual(reader.spoken.slice(spokenBefore).map((utterance) => utterance.text), ["Parrafo aa", "Parrafo bb"]);
});
