(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const STEP_BY_KEY = Object.freeze({ ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 });
  const DIALOG_TITLE_ID = "slides-viewer-title";
  const ICONS = {
    previous: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  };

  function node(tagName, className) {
    const element = document.createElement(tagName);

    element.className = className;

    return element;
  }

  function button(className, icon, label) {
    const element = node("button", className);

    element.type = "button";
    element.innerHTML = icon;
    element.setAttribute("aria-label", label);

    return element;
  }

  function buildParts(lessonTitle) {
    const dialog = node("dialog", "slides-viewer");
    const header = node("div", "slides-viewer__header");
    const title = node("h2", "slides-viewer__title");
    const stage = node("div", "slides-viewer__stage");
    const footer = node("div", "slides-viewer__footer");
    const position = node("p", "slides-viewer__position");
    const status = node("p", "visually-hidden");
    const parts = {
      dialog,
      stage,
      position,
      status,
      previous: button("slides-viewer__step", ICONS.previous, "Diapositiva anterior"),
      next: button("slides-viewer__step", ICONS.next, "Diapositiva siguiente"),
      close: button("slides-viewer__close", ICONS.close, "Cerrar la presentación"),
    };

    title.id = DIALOG_TITLE_ID;
    title.textContent = `Presentación: ${lessonTitle}`;
    dialog.setAttribute("aria-labelledby", DIALOG_TITLE_ID);
    stage.setAttribute("role", "group");
    stage.setAttribute("aria-roledescription", "diapositiva");
    status.setAttribute("role", "status");
    header.append(title, parts.close);
    footer.append(parts.previous, position, parts.next);
    dialog.append(header, stage, footer, status);

    return parts;
  }

  function open({ slides, lessonTitle, opener }) {
    const parts = buildParts(lessonTitle);
    let current = 0;

    function show(index) {
      current = Math.min(Math.max(index, 0), slides.length - 1);

      const slide = slides[current];
      const position = `${current + 1} de ${slides.length}`;

      parts.stage.replaceChildren(MentorAI.SlideRender.render(slide));
      parts.stage.setAttribute("aria-label", position);
      parts.stage.scrollTop = 0;
      parts.position.textContent = position;
      parts.status.textContent = `Diapositiva ${position}: ${MentorAI.SlideRender.titleOf(slide)}`;
      parts.previous.disabled = current === 0;
      parts.next.disabled = current === slides.length - 1;
      keepFocusOnAStep();
    }

    function keepFocusOnAStep() {
      if (parts.next.disabled && document.activeElement === parts.next) parts.previous.focus();

      if (parts.previous.disabled && document.activeElement === parts.previous) parts.next.focus();
    }

    function targetFor(key) {
      if (key in STEP_BY_KEY) return current + STEP_BY_KEY[key];

      if (key === "Home") return 0;

      if (key === "End") return slides.length - 1;

      return null;
    }

    function handleKey(event) {
      const target = targetFor(event.key);

      if (target === null) return;

      event.preventDefault();
      show(target);
    }

    parts.previous.addEventListener("click", () => show(current - 1));
    parts.next.addEventListener("click", () => show(current + 1));
    parts.close.addEventListener("click", () => parts.dialog.close());
    parts.dialog.addEventListener("keydown", handleKey);
    parts.dialog.addEventListener("close", () => {
      MentorAI.ScrollLock?.release(parts.dialog);
      parts.dialog.remove();
      opener?.focus();
    });
    document.body.append(parts.dialog);
    show(0);
    parts.dialog.showModal();
    MentorAI.ScrollLock?.lock(parts.dialog);
    parts.next.focus();

    return { show, close: () => parts.dialog.close() };
  }

  MentorAI.SlidesViewer = { open };
})();
