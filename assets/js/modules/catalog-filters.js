(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const ALL = "all";
  const SAVED = "saved";
  const DURATION_THRESHOLD = 15;
  const LEVEL_ORDER = ["Principiante", "Intermedio", "Avanzado"];
  const CATEGORY_PARAM = "categoria";
  const QUERY_PARAM = "q";
  const INDEX_TIMEOUT_MS = 20000;

  const CATEGORY_LABELS = {
    php: "PHP",
    runtime: "PHP por dentro",
    cultura: "Cultura dev",
    rendimiento: "Rendimiento",
    infra: "Infraestructura",
    mensajeria: "Mensajería",
    seguridad: "Seguridad",
    frontend: "Frontend",
    movil: "Móvil",
    backend: "Backend",
    devops: "DevOps",
    bbdd: "Bases de datos",
    representacion: "Representación de datos",
    algoritmos: "Algoritmos",
    sistemas: "El sistema por debajo",
    redes: "Cómo viaja un dato",
    distribuidos: "Sistemas distribuidos",
    arquitectura: "Arquitectura",
    apis: "APIs",
    oop: "Orientación a objetos",
    herramientas: "Herramientas",
    testing: "Testing",
    observabilidad: "Observabilidad",
    ia: "Programar con IA",
    go: "Go",
    rust: "Rust",
    python: "Python",
  };

  const state = { category: ALL, level: ALL, duration: ALL, tag: ALL, query: "", terms: [], matcher: null };

  let cards = [];
  let onApplied = null;
  let loader = null;
  const chipContainers = [];

  function labelFor(category) {
    return CATEGORY_LABELS[category] ?? category[0].toUpperCase() + category.slice(1);
  }

  function tutorialsFoundByTheEngine(query) {
    const { SearchEngine } = MentorAI;

    return SearchEngine.groupByKind(SearchEngine.search(query, { isEveryTermRequired: true }).results)[SearchEngine.KINDS.TUTORIAL];
  }

  function unpublishedSlugs() {
    return new Set((window.ACADEMIA_TUTORIALS ?? []).filter(MentorAI.CatalogCard.isSoon).map((tutorial) => tutorial.slug));
  }

  function queryMatcher(query) {
    const terms = MentorAI.searchTerms(String(query ?? ""));
    const hasTerms = terms.length > 0;
    const results = hasTerms ? tutorialsFoundByTheEngine(query) : [];
    const foundSlugs = new Set(results.map((result) => result.item.slug));
    const unpublished = hasTerms ? unpublishedSlugs() : new Set();
    const isFound = (slug, searchText) => foundSlugs.has(slug) || MentorAI.containsAllTerms(searchText, terms);

    return {
      hasTerms,
      results,
      matches: (slug, searchText) => !hasTerms || (!unpublished.has(slug) && isFound(slug, searchText)),
    };
  }

  function articleResults(query, isLesson) {
    const { CatalogCard, SearchEngine } = MentorAI;
    const matcher = queryMatcher(query);

    if (!matcher.hasTerms) return [];

    const ranked = matcher.results.filter((result) => !isLesson(result.item.slug));
    const rankedSlugs = new Set(ranked.map((result) => result.item.slug));
    const isUnrankedArticle = (tutorial) =>
      !isLesson(tutorial.slug) &&
      !rankedSlugs.has(tutorial.slug) &&
      matcher.matches(tutorial.slug, CatalogCard.searchText(tutorial));
    const unranked = (window.ACADEMIA_TUTORIALS ?? [])
      .filter(isUnrankedArticle)
      .map((item) => ({ kind: SearchEngine.KINDS.TUTORIAL, item, score: 0, hasEveryTerm: true, isContentMatch: false }));

    return [...ranked, ...unranked];
  }

  function activeFilterCount() {
    return [state.category, state.level, state.duration, state.tag].filter((value) => value !== ALL).length;
  }

  function summaryOf(visibleCount) {
    const activeFilters = activeFilterCount();

    return {
      query: state.query.trim(),
      hasTerms: state.terms.length > 0,
      hasActiveFilters: activeFilters > 0,
      activeFilterCount: activeFilters,
      visibleCount,
      loaderState: loader?.estado() ?? MentorAI.Search.ESTADOS_DE_CARGA.SIN_PEDIR,
    };
  }

  function matches(card) {
    const { dataset } = card;

    if (!state.matcher.matches(dataset.slug, dataset.search)) return false;

    if (state.category === SAVED && !MentorAI.Bookmarks.has(dataset.slug)) return false;

    if (
      state.category !== ALL &&
      state.category !== SAVED &&
      !dataset.categories.split(" ").includes(state.category)
    ) {
      return false;
    }

    if (state.level !== ALL && dataset.level !== state.level) return false;

    if (state.duration !== ALL) {
      const minutes = Number(dataset.minutes);
      const isShort = minutes < DURATION_THRESHOLD;

      if (state.duration === "short" ? !isShort : isShort) return false;
    }

    if (state.tag !== ALL && !dataset.tags.split("|").includes(state.tag)) return false;

    return true;
  }

  function apply() {
    let visible = 0;

    state.matcher = queryMatcher(state.query);

    for (const card of cards) {
      const isVisible = matches(card);

      card.classList.toggle("is-hidden", !isVisible);

      if (isVisible) visible += 1;
    }

    onApplied?.(summaryOf(visible));
  }

  /* ---------- Chips de categoría ---------- */

  function chipsHtml(total, counts, categories) {
    const { escapeHtml, Icons, Bookmarks } = MentorAI;

    const chip = (filter, label, count, extraClass = "") =>
      `<button class="chip${extraClass}" data-filter="${escapeHtml(
        filter
      )}">${label}<span class="chip__count">${count}</span></button>`;

    return [
      chip(ALL, "Todos", total, " is-active"),
      chip(SAVED, `${Icons.star}Guardados`, Bookmarks.count(), " chip--saved"),
      ...categories.map((category) =>
        chip(category, escapeHtml(labelFor(category)), counts[category])
      ),
    ].join("");
  }

  function syncChips(active) {
    for (const container of chipContainers) {
      for (const chip of container.querySelectorAll(".chip")) {
        chip.classList.toggle("is-active", chip.dataset.filter === active);
      }
    }
  }

  function wireChips(container) {
    chipContainers.push(container);

    for (const chip of container.querySelectorAll(".chip")) {
      chip.addEventListener("click", () => {
        state.category = chip.dataset.filter;
        syncChips(state.category);
        apply();
      });
    }
  }

  /* ---------- Subfiltros ---------- */

  function levelsIn(tutorials) {
    const present = new Set(tutorials.map((tutorial) => tutorial.level).filter(Boolean));

    return LEVEL_ORDER.filter((level) => present.has(level));
  }

  function tagsIn(tutorials) {
    const present = new Set(tutorials.flatMap((tutorial) => tutorial.tags ?? []));

    return [...present].sort((a, b) => a.localeCompare(b));
  }

  function selectHtml(key, label, allLabel, pairs) {
    const escapeHtml = MentorAI.escapeHtml;
    const options = [
      `<option value="${ALL}">${allLabel}</option>`,
      ...pairs.map(
        ({ value, label: text }) =>
          `<option value="${escapeHtml(value)}">${escapeHtml(text)}</option>`
      ),
    ].join("");

    return `<label class="subfilter"><span class="subfilter__label">${label}</span><select class="subfilter__select" data-subfilter="${key}">${options}</select></label>`;
  }

  function buildSubfilters(container, tutorials) {
    const levels = levelsIn(tutorials).map((level) => ({ value: level, label: level }));
    const tags = tagsIn(tutorials).map((tag) => ({ value: tag, label: tag }));
    const durations = [
      { value: "short", label: `Menos de ${DURATION_THRESHOLD} min` },
      { value: "long", label: `${DURATION_THRESHOLD} min o más` },
    ];

    container.innerHTML =
      selectHtml("level", "Nivel", "Todos", levels) +
      selectHtml("duration", "Duración", "Cualquiera", durations) +
      selectHtml("tag", "Tema", "Todos", tags);

    for (const select of container.querySelectorAll(".subfilter__select")) {
      select.addEventListener("change", () => {
        state[select.dataset.subfilter] = select.value;
        apply();
      });
    }
  }

  function contentLoader() {
    loader ??= MentorAI.Search.crearCargador({ plazoMs: INDEX_TIMEOUT_MS, alCambiar: apply });

    return loader;
  }

  function wireSearch() {
    const input = document.getElementById("catalog-search");

    if (!input) return;

    input.addEventListener("input", () => {
      state.query = input.value;
      state.terms = MentorAI.searchTerms(input.value);

      if (state.terms.length > 0) contentLoader().pedir();

      apply();
    });

    const requestedQuery = new URLSearchParams(window.location.search).get(QUERY_PARAM);

    if (!requestedQuery) return;

    input.value = requestedQuery;
    input.dispatchEvent(new Event("input"));
  }

  function wireBookmarks() {
    const savedCounts = chipContainers.map((container) => container.querySelector(`[data-filter="${SAVED}"] .chip__count`)).filter(Boolean);

    for (const button of document.querySelectorAll(".card__bookmark")) {
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();

        const isSaved = MentorAI.Bookmarks.toggle(button.dataset.bookmarkSlug);
        button.classList.toggle("is-saved", isSaved);

        for (const savedCount of savedCounts) savedCount.textContent = String(MentorAI.Bookmarks.count());

        if (state.category === SAVED) apply();
      });
    }
  }

  function selectCategory(category) {
    state.category = category;
    syncChips(category);
  }

  MentorAI.CatalogFilters = {
    LEVEL_ORDER,
    CATEGORY_PARAM,
    QUERY_PARAM,
    labelFor,
    selectCategory,
    chipsHtml,
    buildSubfilters,
    wireChips,
    wireSearch,
    wireBookmarks,
    apply,
    articleResults,
    retrySearch() {
      loader?.reintentar();
      apply();
    },
    setCards(cardEls, listener) {
      cards = cardEls;
      onApplied = listener;
    },
  };
})();
