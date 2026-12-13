(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const MINIMUM_FOR_CONTENT = 3;
  const GROUP_LIMIT = 6;
  const CONTENT = { SHORT: "short", LOADING: "loading", READY: "ready", FAILED: "failed" };
  const MESSAGES = {
    NO_RESULTS: "Sin resultados",
    LOADING: "Buscando dentro del contenido…",
    FAILED: "No se pudo buscar dentro de las lecciones",
  };
  const STATUS_MESSAGES = { [CONTENT.LOADING]: MESSAGES.LOADING, [CONTENT.FAILED]: MESSAGES.FAILED };

  const isContentQuery = (query) => String(query ?? "").trim().length >= MINIMUM_FOR_CONTENT;

  const hasTerms = (query) => MentorAI.searchTerms(String(query ?? "")).length > 0;

  const shouldLoadIndex = (query) => isContentQuery(query) && hasTerms(query);

  const search = (query) => MentorAI.SearchEngine.search(query, { isLimitedToTitles: !isContentQuery(query) });

  function articlesAsOnTheirPage(query, tutorials, places) {
    if (!isContentQuery(query)) return tutorials.filter((result) => !places.has(result.item.slug));

    return MentorAI.CatalogFilters.articleResults(query, (slug) => places.has(slug));
  }

  function resultsByGroup(found, { query, places }) {
    const { GROUP_IDS } = MentorAI.PaletteRows;
    const { KINDS, groupByKind } = MentorAI.SearchEngine;
    const byKind = groupByKind(found.results);
    const tutorials = byKind[KINDS.TUTORIAL];

    return {
      [GROUP_IDS.PATHS]: byKind[KINDS.PATH],
      [GROUP_IDS.COURSES]: byKind[KINDS.COURSE],
      [GROUP_IDS.ARTICLES]: articlesAsOnTheirPage(query, tutorials, places),
      [GROUP_IDS.LESSONS]: tutorials.filter((result) => places.has(result.item.slug)),
    };
  }

  function moreLink(group, total, { query, base }) {
    const { ROW_KINDS, LABELS } = MentorAI.PaletteRows;
    const id = `${ROW_KINDS.MORE}:${group.id}`;
    const label = LABELS.seeAll(total);

    if (!group.isSeenOnItsPage) return { id, label, href: null, isExpander: true };

    const href = `${base}${group.page}?${MentorAI.CatalogFilters.QUERY_PARAM}=${encodeURIComponent(query)}`;

    return { id, label, href, isExpander: false };
  }

  function groupsOf(found, { query, base, expandedGroups, isDone }) {
    const { PaletteRows } = MentorAI;
    const context = { base, isDone, ...PaletteRows.catalog() };
    const grouped = resultsByGroup(found, { query, places: context.places });

    return PaletteRows.GROUPS.filter((group) => grouped[group.id].length > 0).map((group) => {
      const results = grouped[group.id];
      const isExpanded = expandedGroups.has(group.id);
      const shown = isExpanded ? results : results.slice(0, GROUP_LIMIT);
      const hasMore = !isExpanded && results.length > GROUP_LIMIT;

      return {
        id: group.id,
        label: group.label,
        total: results.length,
        rows: shown.map((result) => PaletteRows.forResult(result, found, context)),
        more: hasMore ? moreLink(group, results.length, { query, base }) : null,
      };
    });
  }

  function contentStatus(query, loaderState) {
    if (!isContentQuery(query)) return CONTENT.SHORT;

    const { CARGANDO, FALLIDO } = MentorAI.Search.ESTADOS_DE_CARGA;

    if (loaderState === CARGANDO) return CONTENT.LOADING;

    if (loaderState === FALLIDO) return CONTENT.FAILED;

    return CONTENT.READY;
  }

  function announcement(groups, status) {
    const { GROUPS, LABELS, counted } = MentorAI.PaletteRows;
    const statusMessage = STATUS_MESSAGES[status];
    const total = groups.reduce((sum, group) => sum + group.total, 0);

    if (total === 0) return statusMessage ?? MESSAGES.NO_RESULTS;

    const kinds = groups.map((group) => counted(group.total, GROUPS.find((candidate) => candidate.id === group.id)));
    const summary = `${counted(total, LABELS.RESULT)}: ${kinds.join(", ")}`;

    return statusMessage ? `${summary}. ${statusMessage}` : summary;
  }

  function view({ query, expandedGroups, loaderState, base, reading, isDone }) {
    const trimmed = String(query ?? "").trim();

    if (!trimmed) {
      return {
        groups: MentorAI.PaletteRows.emptyGroups({ base, reading, isDone }),
        status: null,
        announcement: "",
        isPreselected: false,
        isEmpty: false,
      };
    }

    const groups = groupsOf(search(query), { query: trimmed, base, expandedGroups, isDone });
    const status = contentStatus(query, loaderState);
    const isSettled = status !== CONTENT.LOADING && status !== CONTENT.FAILED;

    return {
      groups,
      status,
      announcement: announcement(groups, status),
      isPreselected: true,
      isEmpty: isSettled && groups.length === 0,
    };
  }

  MentorAI.PaletteResults = {
    MINIMUM_FOR_CONTENT,
    CONTENT,
    MESSAGES,
    isContentQuery,
    hasTerms,
    shouldLoadIndex,
    search,
    groupsOf,
    contentStatus,
    announcement,
    view,
  };
})();
