"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULE_SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "js", "modules", "tutorial-audio.js"), "utf8");

const MIN_AUDIBLE_PAUSE_MS = 250;
const PAUSE_SEARCH_LIMIT_MS = 5000;
const FAR_FUTURE_MS = 60000;
const CODE_BLOCK_NOTICE = "Bloque de código.";
const SPANISH_LANGUAGE = "es-ES";
const TRACK_LEFT = 100;
const TRACK_WIDTH = 200;
const SEEK_RATIO = 0.6;

const NODE_SELECTOR_TOKENS = {
  h2: ["h2"],
  h3: ["h3"],
  p: ["p"],
  li: ["li"],
  code: [".code-block"],
};

class FakeElement {
  constructor(tagName = "div") {
    this.tagName = tagName;
    this.className = "";
    this.children = [];
    this.parent = null;
    this.listeners = {};
    this.attributes = {};
    this.style = {};
    this.textContent = "";
    this.classNames = new Set();
    this.classList = {
      add: (name) => this.classNames.add(name),
      remove: (name) => this.classNames.delete(name),
      contains: (name) => this.classNames.has(name),
    };
    this.rect = { left: 0, width: 0 };
  }

  set innerHTML(markup) {
    this.children = [];
    const stack = [this];

    for (const [token, tag, attributes] of markup.matchAll(/<\/?([a-zA-Z0-9]+)([^>]*)>/g)) {
      if (token.startsWith("</")) {
        stack.pop();
        continue;
      }

      const child = new FakeElement(tag);
      child.className = /class="([^"]+)"/.exec(attributes)?.[1] ?? "";
      child.parent = stack[stack.length - 1];
      child.parent.children.push(child);

      if (!attributes.trim().endsWith("/")) stack.push(child);
    }
  }

  get innerHTML() {
    return "";
  }

  append(...nodes) {
    nodes.forEach((node) => this.appendChild(node));
  }

  appendChild(node) {
    node.parent = this;
    this.children.push(node);

    return node;
  }

  remove() {
    if (!this.parent) return;

    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  addEventListener(type, listener) {
    (this.listeners[type] ??= []).push(listener);
  }

  getBoundingClientRect() {
    return this.rect;
  }

  hasClass(name) {
    return this.className.split(/\s+/).includes(name) || this.classNames.has(name);
  }

  querySelector(selector) {
    for (const child of this.children) {
      const isMatch = selector.startsWith(".") ? child.hasClass(selector.slice(1)) : child.tagName === selector;

      if (isMatch) return child;

      const nested = child.querySelector(selector);

      if (nested) return nested;
    }

    return null;
  }
}

const HIDDEN_FROM_ASSISTIVE_TECHNOLOGY = '[aria-hidden="true"]';

function proseNode(kind, text, hiddenTexts = []) {
  const hiddenChildren = hiddenTexts.map((hiddenText) => ({ hiddenText, isRemoved: false }));
  const textWith = (children) => [text, ...children.filter((child) => !child.isRemoved).map((child) => child.hiddenText)].join(" ");

  return {
    kind,
    textContent: textWith(hiddenChildren),
    matches: (selector) =>
      selector
        .split(",")
        .map((token) => token.trim())
        .some((token) => NODE_SELECTOR_TOKENS[kind].includes(token)),
    cloneNode() {
      const copiedChildren = hiddenChildren.map((child) => ({ ...child }));
      const copy = {
        get textContent() {
          return textWith(copiedChildren);
        },
        querySelectorAll: (selector) =>
          selector === HIDDEN_FROM_ASSISTIVE_TECHNOLOGY
            ? copiedChildren.map((child) => ({ remove: () => (child.isRemoved = true) }))
            : [],
      };

      return copy;
    },
  };
}

function createProse(nodes) {
  return {
    querySelectorAll: (selector) => nodes.filter((node) => node.matches(selector)),
  };
}

function createClock() {
  const clock = { now: 0, timers: [], nextId: 1 };

  clock.setTimeout = (callback, delay = 0) => {
    const id = clock.nextId;
    clock.nextId += 1;
    clock.timers.push({ id, at: clock.now + delay, callback });

    return id;
  };

  clock.clearTimeout = (id) => {
    clock.timers = clock.timers.filter((timer) => timer.id !== id);
  };

  clock.advance = (milliseconds) => {
    const target = clock.now + milliseconds;

    for (;;) {
      const due = clock.timers.filter((timer) => timer.at <= target).sort((first, second) => first.at - second.at)[0];

      if (!due) break;

      clock.timers = clock.timers.filter((timer) => timer !== due);
      clock.now = due.at;
      due.callback();
    }

    clock.now = target;
  };

  return clock;
}

function flush() {
  return new Promise((resolve) => setImmediate(resolve));
}

function createReader({ nodes = [], hero = {}, dictionary, isLoadFailing = false, voices = [] } = {}) {
  const clock = createClock();
  const body = new FakeElement("body");
  const spoken = [];
  const synthesisCalls = [];
  const loadDataCalls = [];
  const heroElements = {
    ".tutorial-hero__title": hero.title === undefined ? null : proseNode("h2", hero.title),
    ".tutorial-hero__lead": hero.lead === undefined ? null : proseNode("p", hero.lead),
  };

  const sandbox = {
    console,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
      }
    },
    speechSynthesis: {
      speak: (utterance) => spoken.push(utterance),
      cancel: () => synthesisCalls.push("cancel"),
      pause: () => synthesisCalls.push("pause"),
      resume: () => synthesisCalls.push("resume"),
      getVoices: () => voices,
    },
    MentorAI: {
      loadData: (names) => {
        loadDataCalls.push(Array.from(names));

        return isLoadFailing ? Promise.reject(new Error("offline")) : Promise.resolve();
      },
    },
    document: {
      body,
      createElement: (tag) => new FakeElement(tag),
      querySelector: (selector) => heroElements[selector] ?? null,
      addEventListener() {},
    },
    addEventListener() {},
  };

  sandbox.window = sandbox;

  if (dictionary && !isLoadFailing) sandbox.MENTORAI_PRONUNCIATION = dictionary;

  vm.createContext(sandbox);
  vm.runInContext(MODULE_SOURCE, sandbox);

  const button = sandbox.MentorAI.TutorialAudio.build(createProse(nodes));

  const findPanel = () => body.children.find((child) => child.hasClass("audio-bar")) ?? null;
  const click = (element, event = {}) => (element.listeners.click ?? []).forEach((listener) => listener(event));

  return {
    button,
    clock,
    spoken,
    synthesisCalls,
    loadDataCalls,
    findPanel,
    start: async () => {
      await flush();
      click(button);
      await flush();
    },
    clickInPanel: async (selector, event) => {
      click(findPanel().querySelector(selector), event);
      await flush();
    },
    finish: (utterance) => utterance.onend?.(),
    readEverything: () => {
      for (let index = 0; index < spoken.length; index += 1) {
        spoken[index].onend?.();
        clock.advance(FAR_FUTURE_MS);
      }

      return spoken.map((utterance) => utterance.text);
    },
  };
}

async function readTexts(options) {
  const reader = createReader(options);

  await reader.start();

  return reader.readEverything();
}

function paragraphs(...texts) {
  return texts.map((text) => proseNode("p", text));
}

test("the pronunciation dictionary is requested when the button is built", () => {
  const reader = createReader({ nodes: paragraphs("Hola"), dictionary: { SQL: "ese cu ele" } });

  assert.deepEqual(reader.loadDataCalls, [["pronunciacion"]]);
});

test("a dictionary term is replaced by its pronunciation", async () => {
  const texts = await readTexts({ nodes: paragraphs("Aprende SQL hoy"), dictionary: { SQL: "ese cu ele" } });

  assert.deepEqual(texts, ["Aprende ese cu ele hoy"]);
});

test("a term inside a longer word is not replaced", async () => {
  const texts = await readTexts({ nodes: paragraphs("Usa MySQL hoy"), dictionary: { SQL: "ese cu ele" } });

  assert.deepEqual(texts, ["Usa MySQL hoy"]);
});

test("the dictionary distinguishes uppercase from lowercase", async () => {
  const texts = await readTexts({ nodes: paragraphs("Usa sql hoy"), dictionary: { SQL: "ese cu ele" } });

  assert.deepEqual(texts, ["Usa sql hoy"]);
});

test("a term followed by punctuation is replaced", async () => {
  const texts = await readTexts({ nodes: paragraphs("Aprende SQL."), dictionary: { SQL: "ese cu ele" } });

  assert.deepEqual(texts, ["Aprende ese cu ele."]);
});

test("replaced text is not replaced again in the same pass", async () => {
  const texts = await readTexts({ nodes: paragraphs("A y B"), dictionary: { A: "B", B: "C" } });

  assert.deepEqual(texts, ["B y C"]);
});

test("the longest term wins when two terms overlap", async () => {
  const texts = await readTexts({ nodes: paragraphs("Usa Node.js hoy"), dictionary: { Node: "noud", "Node.js": "noud yei es" } });

  assert.deepEqual(texts, ["Usa noud yei es hoy"]);
});

test("the lesson is read unchanged when the dictionary fails to load", async () => {
  const texts = await readTexts({ nodes: paragraphs("Aprende SQL hoy"), isLoadFailing: true });

  assert.deepEqual(texts, ["Aprende SQL hoy"]);
});

test("the lesson is read unchanged when the dictionary global does not exist", async () => {
  const texts = await readTexts({ nodes: paragraphs("Aprende SQL hoy") });

  assert.deepEqual(texts, ["Aprende SQL hoy"]);
});

test("the title and the lead come first and the body follows in document order with subheadings", async () => {
  const nodes = [proseNode("h2", "Seccion"), proseNode("p", "Parrafo"), proseNode("h3", "Subseccion"), proseNode("li", "Elemento")];

  const texts = await readTexts({ nodes, hero: { title: "Titulo", lead: "Entradilla" } });

  assert.deepEqual(texts, ["Titulo", "Entradilla", "Seccion", "Parrafo", "Subseccion", "Elemento"]);
});

test("text hidden from assistive technology, like the heading anchor, is not read", async () => {
  const nodes = [proseNode("h2", "Instalar", ["#"]), proseNode("h3", "Configurar", ["#"]), proseNode("p", "Parrafo")];

  const texts = await readTexts({ nodes });

  assert.deepEqual(texts, ["Instalar", "Configurar", "Parrafo"]);
});

test("a code block is announced instead of read", async () => {
  const nodes = [proseNode("p", "Antes"), proseNode("code", "const secret = 1;"), proseNode("p", "Despues")];

  const texts = await readTexts({ nodes });

  assert.deepEqual(texts, ["Antes", CODE_BLOCK_NOTICE, "Despues"]);
});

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
