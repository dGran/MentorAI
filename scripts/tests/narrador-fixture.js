"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES_DIRECTORY = path.join(__dirname, "..", "..", "assets", "js", "modules");
const PANEL_SOURCE = fs.readFileSync(path.join(MODULES_DIRECTORY, "audio-panel.js"), "utf8");
const PRONUNCIATION_SOURCE = fs.readFileSync(path.join(MODULES_DIRECTORY, "pronunciation.js"), "utf8");
const MODULE_SOURCE = fs.readFileSync(path.join(MODULES_DIRECTORY, "tutorial-audio.js"), "utf8");
const RECORDED_SOURCE = fs.readFileSync(path.join(MODULES_DIRECTORY, "recorded-audio.js"), "utf8");

const MIN_AUDIBLE_PAUSE_MS = 250;
const PAUSE_SEARCH_LIMIT_MS = 5000;
const FAR_FUTURE_MS = 60000;
const CODE_BLOCK_NOTICE = "Bloque de código.";
const REVIEW_QUESTIONS_NOTICE = "Preguntas de repaso.";
const COURSE_EXAM_NOTICE = "Examen del curso.";
const SPANISH_LANGUAGE = "es-ES";
const TRACK_LEFT = 100;
const TRACK_WIDTH = 200;
const SEEK_RATIO = 0.6;
const CHROME_DEAF_AFTER_CANCEL_MS = 150;

const LESSON_SLUG = "gk-leccion";

class FakeAudio {
  constructor() {
    this.listeners = {};
    this.src = "";
    this.currentTime = 0;
    this.duration = NaN;
    this.paused = true;
    this.isPlayRejected = false;
  }

  addEventListener(type, listener) {
    (this.listeners[type] ??= []).push(listener);
  }

  emit(type) {
    (this.listeners[type] ?? []).forEach((listener) => listener({ type }));
  }

  play() {
    this.paused = false;

    return this.isPlayRejected ? Promise.reject(Object.assign(new Error("not allowed"), { name: "NotAllowedError" })) : Promise.resolve();
  }

  pause() {
    this.paused = true;
  }

  removeAttribute(name) {
    if (name === "src") this.src = "";
  }

  load() {}
}

const NODE_SELECTOR_TOKENS = {
  h2: ["h2"],
  h3: ["h3"],
  p: ["p"],
  li: ["li"],
  code: [".code-block"],
  check: [".check"],
  quiz: [".quiz"],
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

function proseNode(kind, text, hiddenTexts = [], insideOf = null) {
  const hiddenChildren = hiddenTexts.map((hiddenText) => ({ hiddenText, isRemoved: false }));
  const textWith = (children) => [text, ...children.filter((child) => !child.isRemoved).map((child) => child.hiddenText)].join(" ");

  return {
    kind,
    textContent: textWith(hiddenChildren),
    closest: (selector) => {
      const tokens = selector.split(",").map((token) => token.trim());
      const containers = [kind, insideOf].filter(Boolean);

      return containers.some((container) => NODE_SELECTOR_TOKENS[container]?.some((token) => tokens.includes(token))) ? {} : null;
    },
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

function createReader({ nodes = [], hero = {}, dictionary, isLoadFailing = false, voices = [], isEngineDeafAfterCancel = false, isPronunciationModuleMissing = false, recordings, isOnline = true, isRecordedModuleMissing = false } = {}) {
  const clock = createClock();
  const body = new FakeElement("body");
  const spoken = [];
  const stuck = [];
  const engine = { interruptedAt: -Infinity };
  const synthesisCalls = [];
  const audios = [];
  const audioBehaviour = { isPlayRejected: false };
  const loadDataCalls = [];
  const documentListeners = {};
  const windowListeners = {};
  const heroElements = {
    ".tutorial-hero__title": hero.title === undefined ? null : proseNode("h2", hero.title),
    ".tutorial-hero__lead": hero.lead === undefined ? null : proseNode("p", hero.lead),
  };

  const sandbox = {
    console,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    performance: { now: () => clock.now },
    navigator: { onLine: isOnline },
    Audio: class extends FakeAudio {
      constructor() {
        super();
        this.isPlayRejected = audioBehaviour.isPlayRejected;
        audios.push(this);
      }
    },
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
      }
    },
    speechSynthesis: {
      get speaking() {
        return spoken.some((utterance) => !utterance.hasEnded);
      },
      speak: (utterance) => {
        const isDeaf = isEngineDeafAfterCancel && clock.now - engine.interruptedAt < CHROME_DEAF_AFTER_CANCEL_MS;

        if (isDeaf) {
          stuck.push(utterance);
          return;
        }

        spoken.push(utterance);
      },
      cancel: () => {
        synthesisCalls.push("cancel");
        const sounding = spoken.filter((utterance) => !utterance.hasEnded);

        if (sounding.length > 0) engine.interruptedAt = clock.now;

        sounding.forEach((utterance) => (utterance.hasEnded = true));
      },
      pause: () => synthesisCalls.push("pause"),
      resume: () => synthesisCalls.push("resume"),
      getVoices: () => voices,
    },
    MentorAI: {
      currentTutorialSlug: () => LESSON_SLUG,
      loadData: (names) => {
        loadDataCalls.push(Array.from(names));

        return isLoadFailing ? Promise.reject(new Error("offline")) : Promise.resolve();
      },
    },
    document: {
      body,
      hidden: false,
      createElement: (tag) => new FakeElement(tag),
      querySelector: (selector) => heroElements[selector] ?? null,
      addEventListener: (type, listener) => (documentListeners[type] ??= []).push(listener),
    },
    addEventListener: (type, listener) => (windowListeners[type] ??= []).push(listener),
  };

  sandbox.window = sandbox;

  if (dictionary && !isLoadFailing) sandbox.MENTORAI_PRONUNCIATION = dictionary;

  if (recordings && !isLoadFailing) sandbox.MENTORAI_RECORDED_AUDIO = recordings;

  vm.createContext(sandbox);
  vm.runInContext(PANEL_SOURCE, sandbox);

  if (!isPronunciationModuleMissing) vm.runInContext(PRONUNCIATION_SOURCE, sandbox);

  if (!isRecordedModuleMissing) vm.runInContext(RECORDED_SOURCE, sandbox);

  vm.runInContext(MODULE_SOURCE, sandbox);

  const prose = createProse(nodes);
  const button = sandbox.MentorAI.TutorialAudio.build(prose);

  const findPanel = () => body.children.find((child) => child.hasClass("audio-bar")) ?? null;
  const click = (element, event = {}) => (element.listeners.click ?? []).forEach((listener) => listener(event));

  return {
    button,
    clock,
    spoken,
    stuck,
    audios,
    rejectPlay: () => (audioBehaviour.isPlayRejected = true),
    synthesisCalls,
    loadDataCalls,
    findPanel,
    narrationText: () => Array.from(sandbox.MentorAI.TutorialAudio.textChunks(prose), (chunk) => ({ ...chunk })),
    start: async () => {
      await flush();
      click(button);
      await flush();
    },
    clickInPanel: async (selector, event) => {
      click(findPanel().querySelector(selector), event);
      await flush();
    },
    finish: (utterance) => {
      utterance.hasEnded = true;
      utterance.onend?.();
    },
    goToBackground: () => {
      sandbox.document.hidden = true;
      (documentListeners.visibilitychange ?? []).forEach((listener) => listener());
    },
    leavePage: () => {
      (windowListeners.pagehide ?? []).forEach((listener) => listener());
      sandbox.document.hidden = true;
      (documentListeners.visibilitychange ?? []).forEach((listener) => listener());
    },
    readEverything: () => {
      for (let index = 0; index < spoken.length; index += 1) {
        spoken[index].hasEnded = true;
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

module.exports = {
  LESSON_SLUG,
  MIN_AUDIBLE_PAUSE_MS,
  PAUSE_SEARCH_LIMIT_MS,
  FAR_FUTURE_MS,
  CODE_BLOCK_NOTICE,
  REVIEW_QUESTIONS_NOTICE,
  COURSE_EXAM_NOTICE,
  SPANISH_LANGUAGE,
  TRACK_LEFT,
  TRACK_WIDTH,
  SEEK_RATIO,
  createReader,
  readTexts,
  paragraphs,
  proseNode,
};
