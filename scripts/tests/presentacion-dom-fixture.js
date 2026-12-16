"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const MODULES_DIRECTORY = path.join(__dirname, "..", "..", "assets", "js", "modules");

class FakeText {
  constructor(text) {
    this.textContent = text;
    this.parent = null;
  }
}

class FakeElement {
  constructor(document, tagName) {
    this.document = document;
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.classes = new Set();
    this.parent = null;
    this.disabled = false;
    this.innerHTMLValue = "";
    this.open = false;
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      contains: (name) => this.classes.has(name),
      toggle: (name, shouldHave) => (shouldHave ? this.classes.add(name) : this.classes.delete(name)),
    };
  }

  set className(value) {
    this.classes = new Set(value.split(" ").filter(Boolean));
  }

  get className() {
    return [...this.classes].join(" ");
  }

  set innerHTML(html) {
    this.innerHTMLValue = html;
    this.children = [];
  }

  get innerHTML() {
    return this.innerHTMLValue;
  }

  set textContent(text) {
    this.children = [new FakeText(text)];
  }

  get textContent() {
    return this.children.map((child) => child.textContent).join("");
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  getAttribute(name) {
    return this.attributes[name] ?? null;
  }

  removeAttribute(name) {
    delete this.attributes[name];
  }

  append(...nodes) {
    nodes.forEach((node) => {
      node.parent = this;
      this.children.push(node);
    });
  }

  replaceChildren(...nodes) {
    this.children = [];
    this.append(...nodes);
  }

  remove() {
    if (!this.parent) return;

    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }

  addEventListener(type, listener) {
    (this.listeners[type] ??= []).push(listener);
  }

  dispatch(type, fields = {}) {
    const event = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...fields };

    (this.listeners[type] ?? []).forEach((listener) => listener(event));

    return event;
  }

  click() {
    if (!this.disabled) this.dispatch("click");
  }

  focus() {
    this.document.activeElement = this;
  }

  showModal() {
    this.open = true;
  }

  close() {
    this.open = false;
    this.dispatch("close");
  }

  find(predicate) {
    for (const child of this.children) {
      if (!(child instanceof FakeElement)) continue;

      if (predicate(child)) return child;

      const found = child.find(predicate);

      if (found) return found;
    }

    return null;
  }

  findAll(predicate) {
    return this.children
      .filter((child) => child instanceof FakeElement)
      .flatMap((child) => [...(predicate(child) ? [child] : []), ...child.findAll(predicate)]);
  }

  byClass(name) {
    return this.find((element) => element.classes.has(name));
  }
}

function fakeDocument(heroTitle) {
  const document = {
    activeElement: null,
    createElement: (tagName) => new FakeElement(document, tagName),
    createTextNode: (text) => new FakeText(text),
    querySelector: (selector) => (selector === ".tutorial-hero__title" ? { textContent: heroTitle } : null),
  };

  document.body = new FakeElement(document, "body");

  return document;
}

function loadModules(names, { heroTitle = "Primeros pasos", isOnline = true, globals = {} } = {}) {
  const document = fakeDocument(heroTitle);
  const windowListeners = {};
  const window = {
    document,
    navigator: { onLine: isOnline },
    addEventListener: (type, listener) => (windowListeners[type] ??= []).push(listener),
    emit: (type) => (windowListeners[type] ?? []).forEach((listener) => listener({ type })),
    ...globals,
  };

  window.window = window;
  names.forEach((name) => vm.runInNewContext(fs.readFileSync(path.join(MODULES_DIRECTORY, `${name}.js`), "utf8"), { window, document, Promise }));

  return { window, document, MentorAI: window.MentorAI };
}

module.exports = { FakeElement, loadModules };
