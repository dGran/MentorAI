(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const QUERY_PARAM = "q";
  const MINIMUM_FOR_CONTENT = 3;
  const GROUP_LIMIT = 6;
  const RECENT_LIMIT = 3;
  const MINIMUM_READ_PERCENT = 5;
  const FINISHED_READ_PERCENT = 90;
  const SEPARATOR = " · ";
  const UNPUBLISHED_STATUS = "soon";
  const ROW_KINDS = { LESSON: "lesson", ARTICLE: "article", COURSE: "course", PATH: "path", MORE: "more", PAGE: "page" };
  const COURSE_PAGE = "curso.html?slug=";
  const PATH_ANCHOR = "rutas.html#ruta-";
  const LABELS = {
    ARTICLE: "Artículo",
    COURSE: "Curso",
    PATH: "Ruta",
    MINUTES: "min",
    LESSON: { one: "lección", many: "lecciones" },
    STEP: { one: "paso", many: "pasos" },
    RESULT: { one: "resultado", many: "resultados" },
    PATHS_PAGE: { one: "ruta de aprendizaje", many: "rutas de aprendizaje" },
    COURSES_PAGE: { one: "curso", many: "cursos" },
    ARTICLES_PAGE: { one: "artículo suelto", many: "artículos sueltos" },
    lessonPosition: (number, total) => `lección ${number} de ${total}`,
    done: (count, total) => `${count}/${total} hechas`,
    seeAll: (total) => `Ver todos (${total})`,
  };
  const LOADER = { IDLE: "idle", LOADING: "loading", READY: "ready", FAILED: "failed" };
  const CONTENT = { SHORT: "short", LOADING: "loading", READY: "ready", FAILED: "failed" };
  const MESSAGES = {
    NO_RESULTS: "Sin resultados",
    LOADING: "Buscando dentro del contenido…",
    FAILED: "No se pudo buscar dentro de las lecciones",
  };
  const GROUP_IDS = { PATHS: "paths", COURSES: "courses", ARTICLES: "articles", LESSONS: "lessons" };
  const GROUPS = [
    { id: GROUP_IDS.PATHS, label: "Rutas", page: "rutas.html", one: "ruta", many: "rutas" },
    { id: GROUP_IDS.COURSES, label: "Cursos", page: "cursos.html", one: "curso", many: "cursos" },
    { id: GROUP_IDS.ARTICLES, label: "Artículos", page: "articulos.html", one: "artículo", many: "artículos" },
    { id: GROUP_IDS.LESSONS, label: "Lecciones", page: null, one: "lección", many: "lecciones" },
  ];

  const counted = (count, { one, many }) => `${count} ${count === 1 ? one : many}`;

  const isContentQuery = (query) => String(query ?? "").trim().length >= MINIMUM_FOR_CONTENT;

  const hasTerms = (query) => MentorAI.searchTerms(String(query ?? "")).length > 0;

  const search = (query) => MentorAI.SearchEngine.search(query, { isLimitedToTitles: !isContentQuery(query) });

  const isPublished = (tutorial) => Boolean(tutorial) && tutorial.status !== UNPUBLISHED_STATUS;

  const lessonsOf = (course) =>
    Array.isArray(course.modules) ? course.modules.flatMap((module) => module.lessons ?? []) : course.lessons ?? [];

  function lessonPlaces() {
    const places = new Map();

    for (const course of window.MENTORAI_COURSES ?? []) {
      const lessons = lessonsOf(course);

      lessons.forEach((slug, position) => {
        if (!places.has(slug)) places.set(slug, { course, number: position + 1, total: lessons.length });
      });
    }

    return places;
  }

  const tutorialsBySlug = () => new Map((window.ACADEMIA_TUTORIALS ?? []).map((tutorial) => [tutorial.slug, tutorial]));

  function tutorialRow(tutorial, { base, places, fragment = "" }) {
    const place = places.get(tutorial.slug);
    const minutes = `${tutorial.minutes} ${LABELS.MINUTES}`;
    const detail = place
      ? [place.course.title, LABELS.lessonPosition(place.number, place.total), minutes]
      : [LABELS.ARTICLE, minutes, tutorial.level].filter(Boolean);

    return {
      id: `${place ? ROW_KINDS.LESSON : ROW_KINDS.ARTICLE}:${tutorial.slug}`,
      title: tutorial.title,
      detail: detail.join(SEPARATOR),
      fragment,
      href: `${base}${tutorial.href}`,
      icon: tutorial.icon,
    };
  }

  function courseRow(course, { base, isDone }) {
    const tutorials = tutorialsBySlug();
    const published = lessonsOf(course).filter((slug) => isPublished(tutorials.get(slug)));
    const done = published.filter(isDone).length;

    return {
      id: `${ROW_KINDS.COURSE}:${course.slug}`,
      title: course.title,
      detail: [LABELS.COURSE, counted(published.length, LABELS.LESSON), LABELS.done(done, published.length)].join(SEPARATOR),
      fragment: "",
      href: `${base}${COURSE_PAGE}${encodeURIComponent(course.slug)}`,
      icon: course.icon,
    };
  }

  const pathRow = (path, { base }) => ({
    id: `${ROW_KINDS.PATH}:${path.slug}`,
    title: path.title,
    detail: [LABELS.PATH, counted((path.steps ?? []).length, LABELS.STEP)].join(SEPARATOR),
    fragment: "",
    href: `${base}${PATH_ANCHOR}${encodeURIComponent(path.slug)}`,
    icon: path.icon,
  });

  function resultsByGroup(found, places) {
    const { KINDS, groupByKind } = MentorAI.SearchEngine;
    const byKind = groupByKind(found.results);
    const tutorials = byKind[KINDS.TUTORIAL];

    return {
      [GROUP_IDS.PATHS]: byKind[KINDS.PATH],
      [GROUP_IDS.COURSES]: byKind[KINDS.COURSE],
      [GROUP_IDS.ARTICLES]: tutorials.filter((result) => !places.has(result.item.slug)),
      [GROUP_IDS.LESSONS]: tutorials.filter((result) => places.has(result.item.slug)),
    };
  }

  function rowFor(result, found, context) {
    const { KINDS } = MentorAI.SearchEngine;

    if (result.kind === KINDS.PATH) return pathRow(result.item, context);

    if (result.kind === KINDS.COURSE) return courseRow(result.item, context);

    const hasFragment = result.isContentMatch && found.isBodySearched;
    const fragment = hasFragment ? MentorAI.Search.fragmento(result.item.slug, found) : "";

    return tutorialRow(result.item, { ...context, fragment });
  }

  function moreLink(group, total, { query, base }) {
    const id = `${ROW_KINDS.MORE}:${group.id}`;
    const label = LABELS.seeAll(total);

    if (!group.page) return { id, label, href: null, isExpander: true };

    return { id, label, href: `${base}${group.page}?${QUERY_PARAM}=${encodeURIComponent(query)}`, isExpander: false };
  }

  function groupsOf(found, { query, base, expandedGroups, isDone }) {
    const places = lessonPlaces();
    const grouped = resultsByGroup(found, places);
    const context = { base, isDone, places };

    return GROUPS.filter((group) => grouped[group.id].length > 0).map((group) => {
      const results = grouped[group.id];
      const isExpanded = expandedGroups.has(group.id);
      const shown = isExpanded ? results : results.slice(0, GROUP_LIMIT);
      const hasMore = !isExpanded && results.length > GROUP_LIMIT;

      return {
        id: group.id,
        label: group.label,
        total: results.length,
        rows: shown.map((result) => rowFor(result, found, context)),
        more: hasMore ? moreLink(group, results.length, { query, base }) : null,
      };
    });
  }

  function recentRows({ base, reading, isDone }) {
    const tutorials = tutorialsBySlug();
    const places = lessonPlaces();
    const isInProgress = (entry) =>
      isPublished(tutorials.get(entry.slug)) &&
      entry.percent >= MINIMUM_READ_PERCENT &&
      entry.percent < FINISHED_READ_PERCENT &&
      !isDone(entry.slug);

    return reading
      .filter(isInProgress)
      .slice(0, RECENT_LIMIT)
      .map((entry) => tutorialRow(tutorials.get(entry.slug), { base, places }));
  }

  function shortcutRows(base) {
    const articles = [...tutorialsBySlug().values()].filter((tutorial) => isPublished(tutorial) && !lessonPlaces().has(tutorial.slug));
    const details = {
      [GROUP_IDS.PATHS]: counted((window.MENTORAI_PATHS ?? []).length, LABELS.PATHS_PAGE),
      [GROUP_IDS.COURSES]: counted((window.MENTORAI_COURSES ?? []).length, LABELS.COURSES_PAGE),
      [GROUP_IDS.ARTICLES]: counted(articles.length, LABELS.ARTICLES_PAGE),
    };

    return GROUPS.filter((group) => group.page).map((group) => ({
      id: `${ROW_KINDS.PAGE}:${group.id}`,
      title: group.label,
      detail: details[group.id],
      fragment: "",
      href: `${base}${group.page}`,
      icon: null,
    }));
  }

  function contentStatus(query, loaderState) {
    if (!isContentQuery(query)) return CONTENT.SHORT;

    if (loaderState === LOADER.LOADING) return CONTENT.LOADING;

    if (loaderState === LOADER.FAILED) return CONTENT.FAILED;

    return CONTENT.READY;
  }

  const STATUS_MESSAGES = { [CONTENT.LOADING]: MESSAGES.LOADING, [CONTENT.FAILED]: MESSAGES.FAILED };

  function announcement(groups, status) {
    const statusMessage = STATUS_MESSAGES[status];
    const total = groups.reduce((sum, group) => sum + group.total, 0);

    if (total === 0) return statusMessage ?? MESSAGES.NO_RESULTS;

    const kinds = groups.map((group) => {
      return counted(group.total, GROUPS.find((candidate) => candidate.id === group.id));
    });
    const summary = `${counted(total, LABELS.RESULT)}: ${kinds.join(", ")}`;

    return statusMessage ? `${summary}. ${statusMessage}` : summary;
  }

  function nextIndex(current, step, count) {
    if (count === 0) return -1;

    if (current < 0) return step > 0 ? 0 : count - 1;

    return (current + step + count) % count;
  }

  function createIndexLoader({ load, isReady, schedule, cancel, timeoutMs, onChange }) {
    let state = LOADER.IDLE;

    const change = (next) => {
      state = next;
      onChange();
    };

    const settle = () => change(isReady() ? LOADER.READY : LOADER.FAILED);

    function start() {
      change(LOADER.LOADING);

      const timer = schedule(() => {
        if (state === LOADER.LOADING) change(LOADER.FAILED);
      }, timeoutMs);

      load().then(() => {
        cancel(timer);
        settle();
      });
    }

    return {
      state: () => (isReady() ? LOADER.READY : state),
      request() {
        if (state === LOADER.IDLE && !isReady()) start();
      },
      retry() {
        if (state === LOADER.FAILED && !isReady()) start();
      },
    };
  }

  MentorAI.PaletteResults = {
    QUERY_PARAM,
    MINIMUM_FOR_CONTENT,
    GROUP_IDS,
    LOADER,
    CONTENT,
    MESSAGES,
    isContentQuery,
    hasTerms,
    search,
    groupsOf,
    recentRows,
    shortcutRows,
    contentStatus,
    announcement,
    nextIndex,
    createIndexLoader,
  };
})();
