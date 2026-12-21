(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const REGISTRY_DATA = "presentaciones";
  const VIEWER_MODULES = ["slide-render", "slides-viewer"];
  const BYTES_PER_MEGABYTE = 1024 * 1024;
  const UNAVAILABLE_CLASS = "is-unavailable";
  const BUSY_ATTRIBUTE = "aria-busy";
  const OPEN_LABEL = "Ver presentación";
  const ICONS = {
    slides: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  };

  function ignoreMissingSlides() {}

  function entryFor(slug) {
    return window.MENTORAI_LESSON_SLIDES?.lessons?.[slug] ?? null;
  }

  function lessonTitle() {
    return document.querySelector(".tutorial-hero__title")?.textContent.trim() ?? "";
  }

  function megabytesOf(bytes) {
    return (bytes / BYTES_PER_MEGABYTE).toLocaleString("es-ES", { maximumFractionDigits: 1 });
  }

  function label(element, icon, text) {
    element.innerHTML = icon;

    const span = document.createElement("span");
    span.textContent = text;
    element.append(span);
  }

  function markUnavailable(button) {
    button.disabled = true;
    button.classList.add(UNAVAILABLE_CLASS);
    label(button, ICONS.slides, window.navigator.onLine ? "Presentación no disponible" : "Presentación no disponible sin conexión");
  }

  function markAvailable(button) {
    button.disabled = false;
    button.classList.remove(UNAVAILABLE_CLASS);
    label(button, ICONS.slides, OPEN_LABEL);
  }

  function openViewer(slug, entry, button) {
    if (button.getAttribute(BUSY_ATTRIBUTE) === "true") return;

    button.setAttribute(BUSY_ATTRIBUTE, "true");
    Promise.all([MentorAI.loadModules(VIEWER_MODULES), MentorAI.loadScript(entry.data)])
      .then(() => MentorAI.SlidesViewer.open({ slides: window.MENTORAI_SLIDES[slug], lessonTitle: lessonTitle(), opener: button }))
      .catch(() => markUnavailable(button))
      .finally(() => button.removeAttribute(BUSY_ATTRIBUTE));
  }

  function retryWhenOnline(button) {
    if (button.classList.contains(UNAVAILABLE_CLASS)) markAvailable(button);
  }

  function buildOpenButton(slug, entry) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "tutorial-action";
    button.setAttribute("aria-haspopup", "dialog");
    markAvailable(button);
    button.addEventListener("click", () => openViewer(slug, entry, button));
    window.addEventListener("online", () => retryWhenOnline(button));

    return button;
  }

  function paintDownload(link, entry) {
    const isOnline = window.navigator.onLine;

    link.classList.toggle(UNAVAILABLE_CLASS, !isOnline);

    if (isOnline) {
      link.href = entry.pptx;
      link.removeAttribute("aria-disabled");
      label(link, ICONS.download, `Descargar .pptx · ${megabytesOf(entry.bytes)} MB`);
      return;
    }

    link.removeAttribute("href");
    link.setAttribute("aria-disabled", "true");
    label(link, ICONS.download, "Descargar .pptx · sin conexión");
  }

  function buildDownloadLink(entry) {
    const link = document.createElement("a");
    const repaint = () => paintDownload(link, entry);

    link.className = "tutorial-action";
    link.setAttribute("download", "");
    repaint();
    window.addEventListener("online", repaint);
    window.addEventListener("offline", repaint);

    return link;
  }

  function show(actions, slug) {
    const entry = entryFor(slug);

    if (!entry) return;

    actions.append(buildOpenButton(slug, entry), buildDownloadLink(entry));
  }

  function build(actions, slug) {
    MentorAI.loadData?.([REGISTRY_DATA]).then(() => show(actions, slug), ignoreMissingSlides);
  }

  MentorAI.LessonSlides = { build };
})();
