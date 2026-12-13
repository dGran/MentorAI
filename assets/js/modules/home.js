(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const MINUTES_PER_HOUR = 60;
  const START_ROUTES = [
    {
      slug: "el-grado-que-no-hiciste",
      reason: "Si quieres la base completa y en orden: la carrera de backend de principio a fin, curso a curso.",
    },
    {
      slug: "backend-cimientos",
      reason: "Si prefieres empezar ya con algo corto: tres pasos para tener los cimientos antes de elegir hacia dónde seguir.",
    },
  ];

  const MIN_PERCENT = 5;
  const DONE_PERCENT = 90;
  const SHELF_LIMIT = 4;
  const IDS = { HERO: "home-hero", PATHS: "home-paths", PALETTE_BUTTON: "home-search" };
  const COMPACT_HERO_CLASS = "hero--compact";
  const SHORTCUT_LABEL_SELECTOR = "[data-palette-shortcut]";

  const publishedTutorials = () =>
    (window.ACADEMIA_TUTORIALS ?? []).filter((tutorial) => tutorial.status !== "soon");

  const manifestMap = () =>
    Object.fromEntries((window.ACADEMIA_TUTORIALS ?? []).map((t) => [t.slug, t]));

  const lessonsOf = (course) =>
    Array.isArray(course.modules)
      ? course.modules.flatMap((module) => module.lessons ?? [])
      : course.lessons ?? [];

  function metaHtml(tutorial) {
    const { escapeHtml, Icons } = MentorAI;

    return `<span>${Icons.clock}${escapeHtml(tutorial.minutes)} min</span><span>${
      Icons.level
    }${escapeHtml(tutorial.level)}</span>`;
  }

  function miniCardHtml(tutorial) {
    const { escapeHtml, Icons } = MentorAI;

    return `<a class="mini-card" href="${escapeHtml(tutorial.href)}">
      <span class="mini-card__icon">${Icons.for(tutorial.icon)}</span>
      <h4 class="mini-card__title">${escapeHtml(tutorial.title)}</h4>
      <p class="mini-card__desc">${escapeHtml(tutorial.description)}</p>
      <div class="mini-card__meta">${metaHtml(tutorial)}</div>
    </a>`;
  }

  function continueCardHtml(tutorial, percent) {
    const { escapeHtml, Icons } = MentorAI;

    return `<a class="continue-card" href="${escapeHtml(tutorial.href)}">
      <div class="continue-card__top">
        <span class="mini-card__icon">${Icons.for(tutorial.icon)}</span>
        <span class="continue-card__percent">${percent}%</span>
      </div>
      <h4 class="mini-card__title">${escapeHtml(tutorial.title)}</h4>
      <div class="continue-card__bar"><span style="width:${percent}%"></span></div>
    </a>`;
  }

  function fillShelf(id, title, subtitle, inner) {
    const host = document.getElementById(id);

    if (!host) return;

    const escapeHtml = MentorAI.escapeHtml;

    host.innerHTML = `<header class="shelf__head">
        <div>
          <h3 class="shelf__title">${escapeHtml(title)}</h3>
          ${subtitle ? `<p class="shelf__sub">${escapeHtml(subtitle)}</p>` : ""}
        </div>
      </header>
      <div class="rail">${inner}</div>`;
    host.hidden = false;
  }

  function hideShelf(id) {
    const host = document.getElementById(id);

    if (!host) return;

    host.hidden = true;
    host.innerHTML = "";
  }

  function renderContinue(map) {
    const items = MentorAI.Reading.list()
      .filter((entry) => {
        const tutorial = map[entry.slug];

        return (
          tutorial &&
          tutorial.status !== "soon" &&
          entry.percent >= MIN_PERCENT &&
          entry.percent < DONE_PERCENT &&
          !MentorAI.Progress.has(entry.slug)
        );
      })
      .slice(0, SHELF_LIMIT);

    if (items.length === 0) {
      hideShelf("home-continue");
      return;
    }

    const cards = items
      .map((entry) => continueCardHtml(map[entry.slug], entry.percent))
      .join("");

    fillShelf("home-continue", "Seguir viendo", "Retoma donde lo dejaste", cards);
  }

  function renderNew(list) {
    const ordered = [...list]
      .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))
      .slice(0, SHELF_LIMIT);

    const cards = ordered.map((tutorial) => miniCardHtml(tutorial)).join("");

    fillShelf("home-new", "Novedades", "Lo último que hemos publicado", cards);
  }

  function renderPopular(list) {
    const popular = list.filter((tutorial) => tutorial.popular === true);

    if (popular.length === 0) {
      hideShelf("home-popular");
      return;
    }

    const cards = popular.map((tutorial) => miniCardHtml(tutorial)).join("");

    fillShelf("home-popular", "Destacados", "Una buena puerta de entrada", cards);
  }

  function learnerActivity() {
    return {
      done: new Set(MentorAI.Progress.list()),
      doneAt: MentorAI.Progress.markedAt(),
      readAt: Object.fromEntries(MentorAI.Reading.list().map((entry) => [entry.slug, entry.updatedAt ?? 0])),
    };
  }

  function courseActivity(course, map, activity) {
    const published = lessonsOf(course).filter((slug) => map[slug]?.status !== "soon" && map[slug]);
    const pending = published.filter((slug) => !activity.done.has(slug));
    const done = published.length - pending.length;
    const touchedAt = published.map((slug) => Math.max(activity.readAt[slug] ?? 0, activity.doneAt[slug] ?? 0));
    const hasReading = published.some((slug) => slug in activity.readAt);

    return {
      course,
      next: map[pending[0]],
      done,
      total: published.length,
      isStarted: done > 0 || hasReading,
      hasPending: pending.length > 0,
      lastActivity: Math.max(0, ...touchedAt),
    };
  }

  function pendingCourse(map) {
    const activity = learnerActivity();
    const started = (window.MENTORAI_COURSES ?? [])
      .map((course) => courseActivity(course, map, activity))
      .filter((course) => course.isStarted && course.hasPending);

    if (started.length === 0) return null;

    return started.sort((a, b) => b.lastActivity - a.lastActivity)[0];
  }

  function renderRoute(map) {
    const host = document.getElementById("home-route");

    if (!host) return;

    const target = pendingCourse(map);

    if (!target) {
      hideShelf("home-route");
      return;
    }

    const escapeHtml = MentorAI.escapeHtml;
    const { course, next, done, total } = target;

    host.innerHTML = `<div class="route-banner">
      <div class="route-banner__body">
        <span class="route-banner__eyebrow">Curso en marcha</span>
        <h3 class="route-banner__title">${escapeHtml(course.title)}</h3>
        <p class="route-banner__sub">${escapeHtml(course.summary)}</p>
        <p class="route-banner__progress">${done} / ${total} completadas</p>
      </div>
      <div class="route-banner__cta">
        <a class="btn btn--primary" href="${escapeHtml(next.href)}">Continuar: ${escapeHtml(
          next.title
        )}</a>
        <a class="btn btn--ghost" href="curso.html?slug=${encodeURIComponent(
          course.slug
        )}">Ver el curso</a>
      </div>
    </div>`;
    host.hidden = false;
  }

  function render() {
    if (!document.getElementById("home-new")) return;

    const map = manifestMap();
    const list = publishedTutorials();
    const hasActivity = hasLearnerActivity();
    const startRoutes = hasActivity ? [] : START_ROUTES;

    renderHero(hasActivity);
    renderStart(startRoutes);
    renderPaths(startRoutes);
    renderContinue(map);
    renderNew(list);
    renderPopular(list);
    renderRoute(map);
  }

  function hasLearnerActivity() {
    return MentorAI.Progress.count() > 0 || MentorAI.Reading.list().length > 0;
  }

  function renderHero(isCompact) {
    document.getElementById(IDS.HERO)?.classList.toggle(COMPACT_HERO_CLASS, isCompact);
  }

  function renderPaths(startRoutes) {
    MentorAI.Paths?.renderHome({ excludedSlugs: startRoutes.map((route) => route.slug) });
  }

  function renderStart(startRoutes) {
    const host = document.getElementById("home-start");
    const paths = window.MENTORAI_PATHS;

    if (!host || !Array.isArray(paths) || !MentorAI.Paths) return;

    if (startRoutes.length === 0) {
      host.hidden = true;
      return;
    }

    const cards = startRoutes.map(({ slug, reason }) => {
      const path = paths.find((candidate) => candidate.slug === slug);

      if (!path) return "";

      return `<div class="start-route">${MentorAI.Paths.cardHtml(path)}<p class="start-route__reason">${MentorAI.escapeHtml(reason)}</p></div>`;
    }).join("");

    host.innerHTML = `<div class="shelf__head">
        <h2 class="shelf__title">Empieza aquí</h2>
        <span class="shelf__hint">Dos maneras de arrancar según el tiempo que tengas</span>
      </div>
      <div class="start-routes">${cards}</div>`;
    host.hidden = false;
  }

  function initPaletteButton() {
    const button = document.getElementById(IDS.PALETTE_BUTTON);

    if (!button) return;

    const { label, keys } = MentorAI.PaletteView.shortcut();

    button.setAttribute("aria-keyshortcuts", keys);
    button.querySelector(SHORTCUT_LABEL_SELECTOR).textContent = label;
    button.addEventListener("click", () => MentorAI.SearchPalette.open({ returnFocusTo: button }));
  }

  function initHeroStat() {
    const published = document.querySelector("[data-stat-published]");

    if (published && Array.isArray(window.ACADEMIA_TUTORIALS)) {
      published.textContent = publishedTutorials().length;
    }

    const courses = document.querySelector("[data-stat-courses]");

    if (courses && Array.isArray(window.MENTORAI_COURSES)) {
      courses.textContent = window.MENTORAI_COURSES.length;
    }

    const paths = document.querySelector("[data-stat-paths]");

    if (paths && Array.isArray(window.MENTORAI_PATHS)) {
      paths.textContent = window.MENTORAI_PATHS.length;
    }

    const hours = document.querySelector("[data-stat-hours]");

    if (hours && Array.isArray(window.ACADEMIA_TUTORIALS)) {
      const minutes = publishedTutorials().reduce((total, tutorial) => total + (Number(tutorial.minutes) || 0), 0);

      hours.textContent = Math.round(minutes / MINUTES_PER_HOUR);
    }
  }

  MentorAI.Home = { render, initPaletteButton };
  MentorAI.initHeroStat = initHeroStat;
})();
