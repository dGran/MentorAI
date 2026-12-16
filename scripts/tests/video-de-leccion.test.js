"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULE_SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "js", "modules", "lesson-video.js"), "utf8");
const LESSON_SLUG = "gk-leccion";
const LESSON_TITLE = "Primeros pasos";
const VIDEO = { url: "https://example.test/video/gk-leccion.mp4", seconds: 812, bytes: 90000, subtitles: "tutorials/subtitulos/gk-leccion.js" };
const CUES = [[0.3, 4.1, "Primera frase."], [4.6, 9, "Segunda frase."]];

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.hidden = false;
    this.textContent = "";
    this.parent = null;
    this.textTracks = [];
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  getAttribute(name) {
    return this.attributes[name] ?? null;
  }

  append(...nodes) {
    nodes.forEach((node) => {
      node.parent = this;
      this.children.push(node);
    });
  }

  prepend(node) {
    node.parent = this;
    this.children.unshift(node);
  }

  remove() {
    if (!this.parent) return;

    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }

  addEventListener(type, listener) {
    (this.listeners[type] ??= []).push(listener);
  }

  emit(type) {
    (this.listeners[type] ?? []).forEach((listener) => listener({ type }));
  }

  find(predicate) {
    for (const child of this.children) {
      if (predicate(child)) return child;

      const found = child.find(predicate);

      if (found) return found;
    }

    return null;
  }

  addTextTrack(kind, label, language) {
    const track = { kind, label, language, mode: "disabled", cues: [], addCue: (cue) => track.cues.push(cue) };
    this.textTracks.push(track);

    return track;
  }
}

function flush() {
  return new Promise((resolve) => setImmediate(resolve));
}

function openLesson({ isOnline = true, videos = { lessons: { [LESSON_SLUG]: VIDEO } }, cues = CUES, hasCueSupport = true, isSubtitlesLoadFailing = false } = {}) {
  const prose = new FakeElement("article");
  prose.append(new FakeElement("p"));
  const loadedScripts = [];
  const sandbox = {
    navigator: { onLine: isOnline },
    document: {
      createElement: (tagName) => new FakeElement(tagName),
      querySelector: (selector) => (selector === ".tutorial-hero__title" ? { textContent: ` ${LESSON_TITLE} ` } : null),
    },
    MentorAI: {
      loadData: () => {
        sandbox.MENTORAI_LESSON_VIDEOS = videos;

        return Promise.resolve();
      },
      loadScript: (relativePath) => {
        loadedScripts.push(relativePath);

        if (isSubtitlesLoadFailing) return Promise.reject(new Error("sin subtítulos"));

        sandbox.MENTORAI_SUBTITLES = { [LESSON_SLUG]: cues };

        return Promise.resolve();
      },
    },
  };
  sandbox.window = sandbox;

  if (hasCueSupport) {
    sandbox.VTTCue = class {
      constructor(startTime, endTime, text) {
        Object.assign(this, { startTime, endTime, text });
      }
    };
  }

  vm.createContext(sandbox);
  vm.runInContext(MODULE_SOURCE, sandbox);

  return {
    prose,
    loadedScripts,
    build: async () => {
      sandbox.MentorAI.LessonVideo.build(prose, LESSON_SLUG);
      await flush();
    },
    figure: () => prose.children.find((child) => child.className === "lesson-video") ?? null,
    player: () => prose.find((node) => node.tagName === "VIDEO"),
    toggle: () => prose.find((node) => node.className === "lesson-video__subtitles"),
  };
}

test("with network and a video for the lesson, the video goes first, above the text", async () => {
  const lesson = openLesson();

  await lesson.build();

  assert.equal(lesson.prose.children[0], lesson.figure());
  assert.equal(lesson.player().src, VIDEO.url);
  assert.equal(lesson.player().controls, true);
  assert.equal(lesson.player().getAttribute("aria-label"), `Vídeo de la lección: ${LESSON_TITLE}`);
});

test("the video only asks for its metadata until the reader plays it", async () => {
  const lesson = openLesson();

  await lesson.build();

  assert.equal(lesson.player().preload, "metadata");
});

test("the caption says how long the video lasts in minutes", async () => {
  const lesson = openLesson();

  await lesson.build();

  assert.equal(lesson.prose.find((node) => node.tagName === "SPAN").textContent, "Vídeo de la lección · 14 min");
});

test("without network the lesson stays as it is", async () => {
  const lesson = openLesson({ isOnline: false });

  await lesson.build();

  assert.equal(lesson.figure(), null);
  assert.equal(lesson.prose.children.length, 1);
});

test("a lesson without a video stays as it is", async () => {
  const lesson = openLesson({ videos: { lessons: {} } });

  await lesson.build();

  assert.equal(lesson.figure(), null);
});

test("when the video file fails, the player goes away and the lesson stays as it was", async () => {
  const lesson = openLesson();

  await lesson.build();
  lesson.player().emit("error");

  assert.equal(lesson.figure(), null);
  assert.equal(lesson.prose.children.length, 1);
});

test("the subtitles come from the repository and are added as a track, hidden until asked for", async () => {
  const lesson = openLesson();

  await lesson.build();

  const [track] = lesson.player().textTracks;

  assert.deepEqual(lesson.loadedScripts, [VIDEO.subtitles]);
  assert.equal(track.language, "es");
  assert.deepEqual(track.cues.map((cue) => [cue.startTime, cue.endTime, cue.text]), CUES);
  assert.equal(track.mode, "hidden");
  assert.equal(lesson.toggle().hidden, false);
});

test("the subtitles button shows and hides them and says whether they are on", async () => {
  const lesson = openLesson();

  await lesson.build();

  const [track] = lesson.player().textTracks;

  lesson.toggle().emit("click");

  assert.equal(track.mode, "showing");
  assert.equal(lesson.toggle().getAttribute("aria-pressed"), "true");

  lesson.toggle().emit("click");

  assert.equal(track.mode, "hidden");
  assert.equal(lesson.toggle().getAttribute("aria-pressed"), "false");
});

test("when the subtitles cannot load, the video stays and the subtitles button is not offered", async () => {
  const lesson = openLesson({ isSubtitlesLoadFailing: true });

  await lesson.build();

  assert.notEqual(lesson.figure(), null);
  assert.equal(lesson.toggle().hidden, true);
});

test("a browser without subtitle cues keeps the video without the subtitles button", async () => {
  const lesson = openLesson({ hasCueSupport: false });

  await lesson.build();

  assert.notEqual(lesson.figure(), null);
  assert.deepEqual(lesson.loadedScripts, []);
  assert.equal(lesson.toggle().hidden, true);
});
