/* ============================================================
   MentorAI — Portada: dashboard de inicio, buscador y stats del hero
   Cruza manifiesto + Reading + Progress + cursos y pinta cuatro bloques:
   seguir viendo, novedades, destacados y el curso en marcha. Usa tarjetas
   propias (ancla simple), sin acoplarse al cableado del catálogo.
   Sin dependencias. Funciona por file://. Parte de window.MentorAI.
   ============================================================ */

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
  const SHELVES = ["home-start", "home-continue", "home-new", "home-popular", "home-route"];

  /* ---------- Datos ---------- */

  const publishedTutorials = () =>
    (window.ACADEMIA_TUTORIALS ?? []).filter((tutorial) => tutorial.status !== "soon");

  const manifestMap = () =>
    Object.fromEntries((window.ACADEMIA_TUTORIALS ?? []).map((t) => [t.slug, t]));

  const lessonsOf = (course) =>
    Array.isArray(course.modules)
      ? course.modules.flatMap((module) => module.lessons ?? [])
      : course.lessons ?? [];

  /* ---------- Tarjetas ---------- */

  function metaHtml(tutorial) {
    const { escapeHtml, Icons } = MentorAI;

    return `<span>${Icons.clock}${escapeHtml(tutorial.minutes)} min</span><span>${
      Icons.level
    }${escapeHtml(tutorial.level)}</span>`;
  }

  function miniCardHtml(tutorial, fragmento) {
    const { escapeHtml, Icons } = MentorAI;

    const cuerpo = fragmento
      ? `<p class="mini-card__desc mini-card__desc--match">${fragmento}</p>`
      : `<p class="mini-card__desc">${escapeHtml(tutorial.description)}</p>`;

    return `<a class="mini-card" href="${escapeHtml(tutorial.href)}">
      <span class="mini-card__icon">${Icons.for(tutorial.icon)}</span>
      <h4 class="mini-card__title">${escapeHtml(tutorial.title)}</h4>
      ${cuerpo}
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

  /* ---------- Estanterías ---------- */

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

    renderStart();
    renderContinue(map);
    renderNew(list);
    renderPopular(list);
    renderRoute(map);
  }

  const lessonCount = (course) => (course.lessons ?? (course.modules ?? []).flatMap((module) => module.lessons)).length;

  function collectionCardHtml(item, href, kind, detail) {
    const { escapeHtml, Icons } = MentorAI;

    return `<a class="mini-card" href="${href}">
      <span class="mini-card__icon">${Icons.for(item.icon)}</span>
      <h4 class="mini-card__title">${escapeHtml(item.title)}</h4>
      <p class="mini-card__desc">${escapeHtml(item.summary ?? "")}</p>
      <div class="mini-card__meta"><span>${kind} · ${detail}</span></div>
    </a>`;
  }

  function collectionCards(groups) {
    const { PATH, COURSE } = MentorAI.SearchEngine.KINDS;
    const paths = groups[PATH].map((result) => result.item);
    const courses = groups[COURSE].map((result) => result.item);

    return [
      ...paths.map((path) =>
        collectionCardHtml(path, `rutas.html#ruta-${encodeURIComponent(path.slug)}`, "Ruta", `${path.steps.length} pasos`)
      ),
      ...courses.map((course) =>
        collectionCardHtml(course, `curso.html?slug=${encodeURIComponent(course.slug)}`, "Curso", `${lessonCount(course)} lecciones`)
      ),
    ];
  }

  function announce(mensaje) {
    const status = document.getElementById("home-search-status");

    if (status) status.textContent = mensaje;
  }

  function applySearch() {
    const input = document.getElementById("home-search");
    const host = document.getElementById("home-results");

    if (!input || !host) return;

    const { escapeHtml, Search, SearchEngine } = MentorAI;
    const term = input.value.trim();
    const found = SearchEngine.search(term);

    if (found.terms.length === 0) {
      host.hidden = true;
      host.innerHTML = "";
      announce("");
      render();
      return;
    }

    for (const id of SHELVES) {
      hideShelf(id);
    }

    const groups = SearchEngine.groupByKind(found.results);
    const colecciones = collectionCards(groups);
    const tutoriales = groups[SearchEngine.KINDS.TUTORIAL];
    const enContenido = tutoriales.filter((result) => result.isContentMatch);
    const total = colecciones.length + tutoriales.length;

    host.hidden = false;

    if (total === 0) {
      const buscando = !Search.estaListo();

      announce(buscando ? "Buscando dentro del contenido…" : `Sin resultados para ${term}`);
      host.innerHTML = `<header class="shelf__head"><div>
          <h3 class="shelf__title">${buscando ? "Buscando dentro del contenido…" : "Sin resultados"}</h3>
          <p class="shelf__sub">${
            buscando
              ? "Nada en los títulos. Mirando dentro de los tutoriales."
              : `Nada coincide con “${escapeHtml(term)}”. Prueba con otra palabra.`
          }</p>
        </div></header>`;
      return;
    }

    announce(`${total} ${total === 1 ? "coincidencia" : "coincidencias"} para ${term}`);

    const resultados = [
      ...colecciones,
      ...tutoriales.map(({ item, isContentMatch }) =>
        miniCardHtml(item, isContentMatch ? Search.fragmento(item.slug, found.terms, found.contentRules) : "")
      ),
    ].join("");

    host.innerHTML = `<header class="shelf__head"><div>
        <h3 class="shelf__title">Resultados</h3>
        <p class="shelf__sub">${total} ${
          total === 1 ? "coincidencia" : "coincidencias"
        } para “${escapeHtml(term)}”${
          colecciones.length ? ` · ${colecciones.length} entre rutas y cursos` : ""
        }${
          enContenido.length ? ` · ${enContenido.length} dentro del contenido` : ""
        }</p>
      </div></header>
      <div class="rail">${resultados}</div>`;
  }

  function initSearch() {
    const input = document.getElementById("home-search");

    if (input && !document.getElementById("home-search-status")) {
      const status = document.createElement("p");

      status.id = "home-search-status";
      status.className = "visually-hidden";
      status.setAttribute("role", "status");
      input.closest("form")?.insertAdjacentElement("afterend", status);
    }

    input?.addEventListener("input", applySearch);
    MentorAI.Search.alBuscar(input, applySearch);
  }

  function hasLearnerActivity() {
    return MentorAI.Progress.count() > 0 || MentorAI.Reading.list().length > 0;
  }

  function renderStart() {
    const host = document.getElementById("home-start");
    const paths = window.MENTORAI_PATHS;

    if (!host || !Array.isArray(paths) || !MentorAI.Paths) return;

    if (hasLearnerActivity()) {
      host.hidden = true;
      return;
    }

    const cards = START_ROUTES.map(({ slug, reason }) => {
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

  /* ---------- Contadores del hero ----------
     Viven en index.html; el catálogo está en su propia página, así que el
     conteo se fija aquí y no depende de Catalog.render. */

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

  /* ---------- API pública ---------- */

  MentorAI.Home = { render, initSearch };
  MentorAI.initHeroStat = initHeroStat;
})();
