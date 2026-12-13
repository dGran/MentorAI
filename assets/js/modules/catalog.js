(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const FEEDBACK = {
    LOADING: "loading",
    FAILED: "failed",
    NO_MATCH_FOR_QUERY: "no-match-for-query",
    NO_MATCH_FOR_FILTERS: "no-match-for-filters",
  };
  const MESSAGES = {
    [FEEDBACK.LOADING]: () => "Buscando dentro del contenido…",
    [FEEDBACK.FAILED]: () => "No se pudo buscar dentro del contenido.",
    [FEEDBACK.NO_MATCH_FOR_QUERY]: (query) => `No hay artículos para «${query}».`,
    [FEEDBACK.NO_MATCH_FOR_FILTERS]: () => "No hay artículos que coincidan con los filtros. Prueba a quitar alguno.",
  };
  const RETRY_LABEL = "Reintentar";
  const searchEverywhereLabel = (query) => `Buscar “${query}” en todo MentorAI`;
  const FEEDBACK_IDS = {
    status: "cards-status",
    statusText: "cards-status-text",
    retry: "cards-retry",
    empty: "cards-empty",
    emptyText: "cards-empty-text",
    searchEverywhere: "cards-search-everywhere",
    searchInput: "catalog-search",
    filterCount: "open-filters-count",
  };
  const DRAWER_FOCUSABLE = "button, select";
  const ACTIVE_CHIP = ".chip.is-active";
  const OPEN_CLASS = "is-open";
  const KEYS = { ESCAPE: "Escape", TAB: "Tab" };
  let currentQuery = "";

  function standaloneTutorials(all) {
    const lessonSlugs = MentorAI.Courses.lessonSlugs();

    return all.filter((tutorial) => !lessonSlugs[tutorial.slug]);
  }

  function countByCategory(tutorials) {
    const counts = {};

    for (const tutorial of tutorials) {
      for (const category of tutorial.categories ?? []) {
        counts[category] = (counts[category] ?? 0) + 1;
      }
    }

    return counts;
  }

  /* Lo publicado primero y, dentro, lo más reciente arriba. */
  function displayOrder(tutorials) {
    const { isSoon } = MentorAI.CatalogCard;

    return [...tutorials].sort((a, b) => {
      const byStatus = (isSoon(a) ? 1 : 0) - (isSoon(b) ? 1 : 0);

      if (byStatus !== 0) return byStatus;

      return String(b.date ?? "").localeCompare(String(a.date ?? ""));
    });
  }

  function paintPublishedStat(all) {
    const el = document.querySelector("[data-stat-published]");

    if (!el) return;

    el.textContent = all.filter((tutorial) => !MentorAI.CatalogCard.isSoon(tutorial)).length;
  }

  function statusFor({ hasTerms, loaderState }) {
    const { CARGANDO, FALLIDO } = MentorAI.Search.ESTADOS_DE_CARGA;

    if (!hasTerms) return null;

    if (loaderState === CARGANDO) return FEEDBACK.LOADING;

    if (loaderState === FALLIDO) return FEEDBACK.FAILED;

    return null;
  }

  function emptyFor({ hasTerms, hasActiveFilters, visibleCount }, status) {
    if (visibleCount > 0 || status === FEEDBACK.LOADING) return null;

    if (hasTerms && !hasActiveFilters) return FEEDBACK.NO_MATCH_FOR_QUERY;

    return FEEDBACK.NO_MATCH_FOR_FILTERS;
  }

  function feedbackFor(summary) {
    const status = statusFor(summary);

    return { status, empty: emptyFor(summary, status) };
  }

  function paintFeedback(elements, summary) {
    const { status, empty } = feedbackFor(summary);
    const isSearchEverywhereOffered = empty === FEEDBACK.NO_MATCH_FOR_QUERY;

    currentQuery = summary.query;
    elements.status.hidden = status === null;
    elements.statusText.textContent = status ? MESSAGES[status]() : "";
    elements.retry.hidden = status !== FEEDBACK.FAILED;
    elements.retry.textContent = RETRY_LABEL;
    elements.empty.hidden = empty === null;
    elements.emptyText.textContent = empty ? MESSAGES[empty](summary.query) : "";
    elements.searchEverywhere.hidden = !isSearchEverywhereOffered;
    elements.searchEverywhere.textContent = isSearchEverywhereOffered ? searchEverywhereLabel(summary.query) : "";
    elements.filterCount.hidden = summary.activeFilterCount === 0;
    elements.filterCount.textContent = String(summary.activeFilterCount);
  }

  function wireFeedback(elements, { retry }) {
    elements.retry.addEventListener("click", () => {
      retry();
      elements.searchInput.focus();
    });
    elements.searchEverywhere.addEventListener("click", () => {
      MentorAI.SearchPalette?.open({ query: currentQuery, returnFocusTo: elements.searchEverywhere });
    });
  }

  function feedbackElements() {
    const elements = Object.fromEntries(Object.entries(FEEDBACK_IDS).map(([name, id]) => [name, document.getElementById(id)]));

    return Object.values(elements).every(Boolean) ? elements : null;
  }

  function wireDrawer() {
    const opener = document.getElementById("open-filters");
    const drawer = document.getElementById("filter-drawer");

    if (!opener || !drawer) return;

    const backdrop = document.getElementById("filter-drawer-backdrop");
    const focusTrap = MentorAI.FocusTrap.create(drawer, DRAWER_FOCUSABLE);
    const isOpen = () => drawer.classList.contains(OPEN_CLASS);

    const setOpen = (shouldOpen) => {
      drawer.classList.toggle(OPEN_CLASS, shouldOpen);
      backdrop?.classList.toggle(OPEN_CLASS, shouldOpen);
      drawer.inert = !shouldOpen;
      opener.setAttribute("aria-expanded", String(shouldOpen));

      if (shouldOpen) {
        MentorAI.ScrollLock.lock(drawer);
        requestAnimationFrame(() => (drawer.querySelector(ACTIVE_CHIP) ?? drawer.querySelector(DRAWER_FOCUSABLE))?.focus());
        return;
      }

      MentorAI.ScrollLock.release(drawer);
      opener.focus();
    };

    drawer.inert = true;
    opener.setAttribute("aria-expanded", "false");
    opener.addEventListener("click", () => setOpen(true));
    document.getElementById("close-filters")?.addEventListener("click", () => setOpen(false));
    backdrop?.addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (event) => {
      if (!isOpen()) return;

      if (event.key === KEYS.ESCAPE) {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (event.key === KEYS.TAB) focusTrap.handleTab(event);
    });
  }

  function render() {
    const cardsEl = document.getElementById("cards");
    const all = window.ACADEMIA_TUTORIALS;

    if (!cardsEl || !Array.isArray(all)) return;

    const Filters = MentorAI.CatalogFilters;
    const tutorials = standaloneTutorials(all);
    const counts = countByCategory(tutorials);
    const categories = Object.keys(counts).sort((a, b) =>
      Filters.labelFor(a).localeCompare(Filters.labelFor(b))
    );

    cardsEl.innerHTML = displayOrder(tutorials).map(MentorAI.CatalogCard.build).join("");
    const feedback = feedbackElements();

    Filters.setCards([...cardsEl.querySelectorAll("[data-slug]")], feedback ? (summary) => paintFeedback(feedback, summary) : null);

    if (feedback) wireFeedback(feedback, { retry: Filters.retrySearch });

    const chips = Filters.chipsHtml(tutorials.length, counts, categories);
    const chipHosts = ["filters", "drawer-filters"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    for (const host of chipHosts) {
      host.innerHTML = chips;
      Filters.wireChips(host);
    }

    for (const id of ["subfilters", "drawer-subfilters"]) {
      const host = document.getElementById(id);

      if (host) Filters.buildSubfilters(host, tutorials);
    }

    const requestedCategory = new URLSearchParams(window.location.search).get(MentorAI.CatalogFilters.CATEGORY_PARAM);

    if (requestedCategory && counts[requestedCategory]) Filters.selectCategory(requestedCategory);

    paintPublishedStat(all);
    Filters.wireSearch();
    Filters.wireBookmarks();
    Filters.apply();
    wireDrawer();
  }

  MentorAI.Catalog = { FEEDBACK, render, feedbackFor, paintFeedback, wireFeedback, wireDrawer };
})();
