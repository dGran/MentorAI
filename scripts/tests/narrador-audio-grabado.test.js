"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { FAR_FUTURE_MS, TRACK_LEFT, TRACK_WIDTH, SEEK_RATIO, LESSON_SLUG, createReader, paragraphs } = require("./narrador-fixture.js");

const RECORDING_URL = "https://example.test/audio/gk-leccion.mp3";
const RECORDING_SECONDS = 200;
const RECORDINGS = { lessons: { [LESSON_SLUG]: { url: RECORDING_URL, textSha256: "aaa", seconds: RECORDING_SECONDS, bytes: 4096 } } };
const LESSON = { hero: { title: "Titulo uno", lead: "Entradilla" }, nodes: paragraphs("Parrafo aa", "Parrafo bb", "Parrafo cc", "Parrafo dd") };

function lessonWithRecording(options = {}) {
  return createReader({ ...LESSON, recordings: RECORDINGS, ...options });
}

function status(reader) {
  return reader.findPanel()?.querySelector(".audio-bar__status").textContent;
}

function percent(reader) {
  return reader.findPanel()?.querySelector(".audio-bar__percent").textContent;
}

async function startPlaying(reader) {
  await reader.start();

  const recording = reader.audios[0];
  recording.duration = RECORDING_SECONDS;
  recording.emit("playing");

  return recording;
}

test("with network and a recording for the lesson, listening plays the recording instead of the system voice", async () => {
  const reader = lessonWithRecording();

  await startPlaying(reader);
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(reader.audios.length, 1);
  assert.equal(reader.audios[0].src, RECORDING_URL);
  assert.equal(reader.audios[0].paused, false);
  assert.equal(reader.spoken.length, 0);
  assert.equal(status(reader), "Escuchando");
  assert.equal(reader.button.classList.contains("is-playing"), true);
});

test("the list of recordings is requested when the button is built", () => {
  const reader = lessonWithRecording();

  assert.ok(reader.loadDataCalls.some((names) => names.includes("audios")));
});

test("without network the lesson is read by the system voice", async () => {
  const reader = lessonWithRecording({ isOnline: false });

  await reader.start();

  assert.equal(reader.audios.length, 0);
  assert.equal(reader.spoken[0].text, "Titulo uno");
});

test("a lesson without a recording is read by the system voice", async () => {
  const reader = createReader({ ...LESSON, recordings: { lessons: {} } });

  await reader.start();

  assert.equal(reader.audios.length, 0);
  assert.equal(reader.spoken[0].text, "Titulo uno");
});

test("a lesson saved before the recorded audio module existed is read by the system voice", async () => {
  const reader = lessonWithRecording({ isRecordedModuleMissing: true });

  await reader.start();

  assert.equal(reader.spoken[0].text, "Titulo uno");
});

test("when the recording fails to load, the system voice reads from the start without showing an error", async () => {
  const reader = lessonWithRecording();

  await reader.start();
  reader.audios[0].emit("error");
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(reader.audios[0].src, "");
  assert.equal(reader.spoken[0].text, "Titulo uno");
  assert.equal(status(reader), "Escuchando");
  assert.equal(reader.button.classList.contains("is-playing"), true);
});

test("when the recording does not start in time, the system voice takes over", async () => {
  const reader = lessonWithRecording();

  await reader.start();
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(reader.audios[0].src, "");
  assert.equal(reader.spoken[0].text, "Titulo uno");
});

test("when the browser refuses to play the recording, the system voice takes over", async () => {
  const reader = lessonWithRecording();

  reader.rejectPlay();
  await reader.start();
  reader.clock.advance(FAR_FUTURE_MS);

  assert.ok(reader.spoken.length >= 1);
});

test("when the recording fails half way, the system voice goes on from about the same point", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  recording.currentTime = RECORDING_SECONDS * 0.7;
  recording.emit("timeupdate");
  recording.emit("error");
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(reader.spoken.at(-1).text, "Parrafo cc");
});

test("the bar shows how far the recording has played", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  recording.currentTime = RECORDING_SECONDS / 4;
  recording.emit("timeupdate");

  assert.equal(percent(reader), "25%");
});

test("pausing and resuming the recording", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  await reader.clickInPanel(".audio-bar__toggle");

  assert.equal(recording.paused, true);
  assert.equal(status(reader), "Pausado");

  await reader.clickInPanel(".audio-bar__toggle");

  assert.equal(recording.paused, false);
  assert.equal(status(reader), "Escuchando");
});

test("a paused recording does not fall back to the system voice while it waits", async () => {
  const reader = lessonWithRecording();

  await reader.start();
  await reader.clickInPanel(".audio-bar__toggle");
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(reader.spoken.length, 0);
  assert.equal(status(reader), "Pausado");
});

test("seeking with the track moves the recording to that proportion and keeps it playing", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);
  const track = reader.findPanel().querySelector(".audio-bar__track");
  track.rect = { left: TRACK_LEFT, width: TRACK_WIDTH };

  await reader.clickInPanel(".audio-bar__toggle");
  await reader.clickInPanel(".audio-bar__track", { clientX: TRACK_LEFT + SEEK_RATIO * TRACK_WIDTH });

  assert.equal(recording.currentTime, RECORDING_SECONDS * SEEK_RATIO);
  assert.equal(recording.paused, false);
  assert.equal(status(reader), "Escuchando");
});

test("closing stops the recording and leaves the lesson ready for the next reading", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  await reader.clickInPanel(".audio-bar__close");
  recording.emit("error");
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(recording.paused, true);
  assert.equal(recording.src, "");
  assert.equal(reader.findPanel(), null);
  assert.equal(reader.spoken.length, 0);
  assert.equal(reader.button.classList.contains("is-playing"), false);
});

test("when the recording ends, the bar closes", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  recording.emit("ended");

  assert.equal(reader.findPanel(), null);
  assert.equal(reader.button.classList.contains("is-playing"), false);
});

test("leaving the page stops the recording", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  reader.leavePage();

  assert.equal(recording.paused, true);
  assert.equal(reader.findPanel(), null);
});

test("going to the background while the recording plays does not start the system voice", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  reader.goToBackground();
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(reader.spoken.length, 0);
  assert.equal(recording.paused, false);
});

test("listening again after a recording that fell back to the system voice tries the recording again", async () => {
  const reader = lessonWithRecording();

  await reader.start();
  reader.audios[0].emit("error");
  await reader.clickInPanel(".audio-bar__close");
  await reader.start();

  assert.equal(reader.audios.length, 2);
  assert.equal(reader.audios[1].src, RECORDING_URL);
});

test("when the recording fails in a lesson with nothing to read, the bar closes instead of hanging", async () => {
  const reader = createReader({ nodes: [], recordings: RECORDINGS });

  await reader.start();
  reader.audios[0].emit("error");

  assert.equal(reader.findPanel(), null);
  assert.equal(reader.button.classList.contains("is-playing"), false);
});

test("when the recording fails while the page is hidden, the system voice queues the rest at once", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  reader.goToBackground();
  recording.emit("error");

  assert.deepEqual(reader.spoken.map((utterance) => utterance.text), ["Titulo uno", "Entradilla", "Parrafo aa", "Parrafo bb", "Parrafo cc", "Parrafo dd"]);
});

test("a recording that fails while paused hands over to the system voice, still paused", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  recording.currentTime = RECORDING_SECONDS * 0.7;
  await reader.clickInPanel(".audio-bar__toggle");
  recording.emit("error");
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(reader.spoken.length, 0);
  assert.equal(status(reader), "Pausado");

  await reader.clickInPanel(".audio-bar__toggle");
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(reader.spoken[0].text, "Parrafo cc");
});

test("a recording that stalls half way hands over to the system voice", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  recording.currentTime = RECORDING_SECONDS * 0.7;
  recording.emit("waiting");
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(recording.src, "");
  assert.equal(reader.spoken.at(-1).text, "Parrafo cc");
});

test("a short wait that recovers keeps the recording", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  recording.emit("waiting");
  reader.clock.advance(1000);
  recording.emit("playing");
  reader.clock.advance(FAR_FUTURE_MS);

  assert.equal(reader.spoken.length, 0);
  assert.equal(recording.src, RECORDING_URL);
});

test("a seek before the recording knows its length is applied once it does", async () => {
  const reader = lessonWithRecording();

  await reader.start();

  const recording = reader.audios[0];
  const track = reader.findPanel().querySelector(".audio-bar__track");
  track.rect = { left: TRACK_LEFT, width: TRACK_WIDTH };

  await reader.clickInPanel(".audio-bar__track", { clientX: TRACK_LEFT + SEEK_RATIO * TRACK_WIDTH });
  recording.duration = RECORDING_SECONDS;
  recording.emit("loadedmetadata");

  assert.equal(recording.currentTime, RECORDING_SECONDS * SEEK_RATIO);
});

test("pausing and resuming from outside the bar, like the lock screen, shows on the bar", async () => {
  const reader = lessonWithRecording();
  const recording = await startPlaying(reader);

  recording.paused = true;
  recording.emit("pause");

  assert.equal(status(reader), "Pausado");

  recording.paused = false;
  recording.emit("play");

  assert.equal(status(reader), "Escuchando");
});

