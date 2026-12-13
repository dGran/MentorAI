(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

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
    RECENT: "Seguir viendo",
    PAGES: "Ir a",
  };
  const EMPTY_GROUP_IDS = { RECENT: "recent", PAGES: "pages" };
  const GROUP_IDS = { PATHS: "paths", COURSES: "courses", ARTICLES: "articles", LESSONS: "lessons" };
  const GROUPS = [
    { id: GROUP_IDS.PATHS, label: "Rutas", page: "rutas.html", isSeenOnItsPage: false, one: "ruta", many: "rutas" },
    { id: GROUP_IDS.COURSES, label: "Cursos", page: "cursos.html", isSeenOnItsPage: false, one: "curso", many: "cursos" },
    { id: GROUP_IDS.ARTICLES, label: "Artículos", page: "articulos.html", isSeenOnItsPage: true, one: "artículo", many: "artículos" },
    { id: GROUP_IDS.LESSONS, label: "Lecciones", page: null, isSeenOnItsPage: false, one: "lección", many: "lecciones" },
  ];

  const counted = (count, { one, many }) => `${count} ${count === 1 ? one : many}`;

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

  const catalog = () => ({
    tutorials: new Map((window.ACADEMIA_TUTORIALS ?? []).map((tutorial) => [tutorial.slug, tutorial])),
    places: lessonPlaces(),
  });

  function tutorialRow(tutorial, { base, places }, fragment = "") {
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

  function courseRow(course, { base, isDone, tutorials }) {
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

  function forResult(result, found, context) {
    const { KINDS } = MentorAI.SearchEngine;

    if (result.kind === KINDS.PATH) return pathRow(result.item, context);

    if (result.kind === KINDS.COURSE) return courseRow(result.item, context);

    const hasFragment = result.isContentMatch && found.isBodySearched;

    return tutorialRow(result.item, context, hasFragment ? MentorAI.Search.fragmento(result.item.slug, found) : "");
  }

  function recent({ base, reading, isDone }) {
    const context = { base, ...catalog() };
    const isInProgress = (entry) =>
      isPublished(context.tutorials.get(entry.slug)) &&
      entry.percent >= MINIMUM_READ_PERCENT &&
      entry.percent < FINISHED_READ_PERCENT &&
      !isDone(entry.slug);

    return reading
      .filter(isInProgress)
      .slice(0, RECENT_LIMIT)
      .map((entry) => tutorialRow(context.tutorials.get(entry.slug), context));
  }

  function shortcuts(base) {
    const { tutorials, places } = catalog();
    const articles = [...tutorials.values()].filter((tutorial) => isPublished(tutorial) && !places.has(tutorial.slug));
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

  function emptyGroups({ base, reading, isDone }) {
    const groups = [
      { id: EMPTY_GROUP_IDS.RECENT, label: LABELS.RECENT, rows: recent({ base, reading, isDone }), more: null },
      { id: EMPTY_GROUP_IDS.PAGES, label: LABELS.PAGES, rows: shortcuts(base), more: null },
    ];

    return groups.filter((group) => group.rows.length > 0);
  }

  MentorAI.PaletteRows = { ROW_KINDS, LABELS, GROUP_IDS, GROUPS, counted, catalog, forResult, recent, shortcuts, emptyGroups };
})();
