(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const KINDS = { PATH: "path", COURSE: "course", TUTORIAL: "tutorial" };
  const FIELDS = { TITLE: "title", KEYS: "keys", DESCRIPTION: "description", CONTENTS: "contents" };
  const FIELD_WEIGHTS = { [FIELDS.TITLE]: 8, [FIELDS.KEYS]: 5, [FIELDS.DESCRIPTION]: 3, [FIELDS.CONTENTS]: 2 };
  const FIELDS_THAT_ALWAYS_COMPLETE_A_PREFIX = [FIELDS.TITLE, FIELDS.KEYS];
  const WHOLE_WORD_FACTOR = 1;
  const PREFIX_FACTOR = 0.5;
  const COMPOUND_END_FACTOR = 0.25;
  const OCCURRENCES_FOR_FULL_CONTENTS_WEIGHT = 5;
  const DOCUMENTS_THAT_MAKE_A_KNOWN_WORD = 3;
  const FREQUENT_TERM_SHARE = 1 / 3;
  const REQUIRED_TERM_FACTOR = 1;
  const FREQUENT_TERM_FACTOR = 0.25;
  const NOTHING = Object.freeze([]);

  const isPublished = (tutorial) => tutorial.status !== "soon";

  const lessonsOf = (course) =>
    Array.isArray(course.modules) ? course.modules.flatMap((module) => module.lessons ?? []) : course.lessons ?? [];

  const titleIn = (items) => (slug) => items.get(slug)?.title ?? "";

  const tutorialFields = (tutorial) => ({
    title: [tutorial.title],
    keys: [tutorial.slug, tutorial.topic, ...(tutorial.categories ?? []), ...(tutorial.tags ?? [])],
    description: [tutorial.description],
  });

  const courseFields = (course, catalog) => ({
    title: [course.title],
    keys: [course.slug, ...(course.modules ?? []).map((module) => module.title)],
    description: [course.summary],
    contents: [...(course.modules ?? []).map((module) => module.summary), ...lessonsOf(course).map(titleIn(catalog.tutorials))],
  });

  const stepTitle = (step, catalog) => titleIn(step.type === KINDS.COURSE ? catalog.courses : catalog.tutorials)(step.ref);

  const pathFields = (path, catalog) => ({
    title: [path.title],
    keys: [path.slug],
    description: [path.summary],
    contents: (path.steps ?? []).map((step) => stepTitle(step, catalog)),
  });

  const SOURCES = {
    [KINDS.PATH]: { list: () => window.MENTORAI_PATHS ?? NOTHING, select: (paths) => paths, fieldsOf: pathFields },
    [KINDS.COURSE]: { list: () => window.MENTORAI_COURSES ?? NOTHING, select: (courses) => courses, fieldsOf: courseFields },
    [KINDS.TUTORIAL]: {
      list: () => window.ACADEMIA_TUTORIALS ?? NOTHING,
      select: (tutorials) => tutorials.filter(isPublished),
      fieldsOf: tutorialFields,
    },
  };

  const bySlug = (items) => new Map(items.map((item) => [item.slug, item]));

  function indexFields(items, fieldsOf) {
    const catalog = { tutorials: bySlug(SOURCES[KINDS.TUTORIAL].list()), courses: bySlug(SOURCES[KINDS.COURSE].list()) };
    const textsByField = new Map();

    for (const item of items) {
      for (const [field, texts] of Object.entries(fieldsOf(item, catalog))) {
        if (!textsByField.has(field)) textsByField.set(field, new Map());

        textsByField.get(field).set(item.slug, MentorAI.normalize(texts.filter(Boolean).join(" ")));
      }
    }

    return new Map([...textsByField].map(([field, texts]) => [field, MentorAI.Search.indexar(texts)]));
  }

  const preparedKinds = new Map();

  function prepared(kind) {
    const source = SOURCES[kind];
    const list = source.list();
    const cached = preparedKinds.get(kind);

    if (cached?.list === list) return cached;

    const items = source.select(list);
    const fresh = { list, items, fields: indexFields(items, source.fieldsOf) };

    preparedKinds.set(kind, fresh);

    return fresh;
  }

  function searchedFields(kind, isLimitedToTitles) {
    const fields = prepared(kind).fields;

    if (isLimitedToTitles) return new Map([...fields].filter(([field]) => field === FIELDS.TITLE));

    const body = kind === KINDS.TUTORIAL ? MentorAI.Search.cuerpo() : null;

    return body ? new Map([...fields, [FIELDS.CONTENTS, body]]) : new Map(fields);
  }

  function matchesByField(kind, term, isLimitedToTitles) {
    const fields = searchedFields(kind, isLimitedToTitles);

    return new Map([...fields].map(([field, index]) => [field, MentorAI.Search.coincidencias(index, term)]));
  }

  function matchesByPreference(field, rule) {
    const { WHOLE, PREFIX, END } = MentorAI.WORD_MATCH;
    const allowed = field === FIELDS.CONTENTS ? rule.contents : rule.metadata;
    const isPrefixAllowed = FIELDS_THAT_ALWAYS_COMPLETE_A_PREFIX.includes(field) || allowed.isPrefixAllowed;
    const preference = [
      { match: WHOLE, factor: WHOLE_WORD_FACTOR },
      { match: PREFIX, factor: PREFIX_FACTOR },
      { match: END, factor: COMPOUND_END_FACTOR },
    ];

    return preference.filter(({ match }) => (match !== PREFIX || isPrefixAllowed) && (match !== END || allowed.isEndAllowed));
  }

  function fieldScore(counts, field, rule) {
    const best = matchesByPreference(field, rule).find(({ match }) => counts[match] > 0);

    if (!best) return 0;

    const weight = FIELD_WEIGHTS[field] * best.factor;

    if (field !== FIELDS.CONTENTS) return weight;

    const occurrences = Math.min(counts[best.match], OCCURRENCES_FOR_FULL_CONTENTS_WEIGHT);

    return (weight * occurrences) / OCCURRENCES_FOR_FULL_CONTENTS_WEIGHT;
  }

  function withFieldScore(current, field, score) {
    if (field === FIELDS.CONTENTS) return { ...current, contents: score };

    return { ...current, metadata: Math.max(current.metadata, score) };
  }

  function termScores(matches, rule) {
    const scores = new Map();

    for (const [field, byKey] of matches) {
      for (const [key, counts] of byKey) {
        const score = fieldScore(counts, field, rule);

        if (score === 0) continue;

        scores.set(key, withFieldScore(scores.get(key) ?? { metadata: 0, contents: 0 }, field, score));
      }
    }

    return scores;
  }

  function documentsByMatch(matchesByKey) {
    const { WHOLE, PREFIX, END } = MentorAI.WORD_MATCH;
    const documents = { [WHOLE]: new Set(), [PREFIX]: new Set(), [END]: new Set() };

    for (const byKey of matchesByKey) {
      for (const [key, counts] of byKey) {
        const best = [WHOLE, PREFIX, END].find((match) => counts[match] > 0);

        documents[best].add(key);
      }
    }

    return { whole: documents[WHOLE].size, onlyPrefix: documents[PREFIX].size, onlyEnd: documents[END].size };
  }

  function expansions(matchesByKey) {
    const { whole, onlyPrefix, onlyEnd } = documentsByMatch(matchesByKey);
    const isTheWholeWordCommon = whole >= DOCUMENTS_THAT_MAKE_A_KNOWN_WORD && whole >= onlyPrefix;
    const isTheEndingCommon = onlyEnd >= DOCUMENTS_THAT_MAKE_A_KNOWN_WORD && onlyEnd > whole;

    return { isPrefixAllowed: !isTheWholeWordCommon, isEndAllowed: !isTheEndingCommon };
  }

  function ruleFor(term, tutorialMatches) {
    const everything = { isPrefixAllowed: true, isEndAllowed: true };

    if (!term.isPlainWord) return { metadata: everything, contents: everything };

    const inMetadata = [...tutorialMatches].filter(([field]) => field !== FIELDS.CONTENTS).map(([, byKey]) => byKey);
    const inContents = expansions(tutorialMatches.values());
    const isLongEnoughForContents = term.text.length >= MentorAI.Search.MINIMO_PARA_PREFIJO_EN_CUERPO;

    return {
      metadata: expansions(inMetadata),
      contents: { ...inContents, isPrefixAllowed: isLongEnoughForContents && inContents.isPrefixAllowed },
    };
  }

  const collectionRule = (rule) => ({ ...rule, contents: rule.metadata });

  function scoredTerms(terms, { isEveryTermRequired, isLimitedToTitles }) {
    const tutorialCount = Math.max(prepared(KINDS.TUTORIAL).items.length, 1);

    const scored = terms.map((term) => {
      const tutorialMatches = matchesByField(KINDS.TUTORIAL, term, isLimitedToTitles);
      const rule = ruleFor(term, tutorialMatches);
      const tutorialScores = termScores(tutorialMatches, rule);

      return {
        text: term.text,
        contentMatches: rule.contents,
        isFrequent: tutorialScores.size / tutorialCount > FREQUENT_TERM_SHARE,
        scores: {
          [KINDS.TUTORIAL]: tutorialScores,
          [KINDS.COURSE]: termScores(matchesByField(KINDS.COURSE, term, isLimitedToTitles), collectionRule(rule)),
          [KINDS.PATH]: termScores(matchesByField(KINDS.PATH, term, isLimitedToTitles), collectionRule(rule)),
        },
      };
    });

    return scored.map((term) => ({ ...term, isRequired: isEveryTermRequired || !term.isFrequent }));
  }

  const weightedScore = ({ term, match }) =>
    (match.metadata + match.contents) * (term.isRequired ? REQUIRED_TERM_FACTOR : FREQUENT_TERM_FACTOR);

  const isFoundOnlyInContents = ({ term, match }) => term.isRequired && match.metadata === 0;

  function resultFor(kind, item, terms) {
    const termMatches = terms.map((term) => ({ term, match: term.scores[kind].get(item.slug) }));
    const isMissingARequiredTerm = termMatches.some(({ term, match }) => term.isRequired && !match);

    if (isMissingARequiredTerm) return null;

    const found = termMatches.filter(({ match }) => match);

    if (found.length === 0) return null;

    const score = found.reduce((total, termMatch) => total + weightedScore(termMatch), 0);

    return { kind, item, score, hasEveryTerm: found.length === terms.length, isContentMatch: found.some(isFoundOnlyInContents) };
  }

  const byScore = (one, other) => other.score - one.score;

  const byCoverageThenScore = (one, other) => Number(other.hasEveryTerm) - Number(one.hasEveryTerm) || byScore(one, other);

  function search(query, { isEveryTermRequired = false, isLimitedToTitles = false } = {}) {
    const words = [...new Set(MentorAI.searchTerms(String(query ?? "").trim()))];
    const isBodySearched = !isLimitedToTitles && MentorAI.Search.estaListo();

    if (words.length === 0) return { terms: [], results: [], isBodySearched, contentRules: new Map() };

    const terms = scoredTerms(words.map(MentorAI.searchTerm), { isEveryTermRequired, isLimitedToTitles });
    const results = Object.values(KINDS)
      .flatMap((kind) => prepared(kind).items.map((item) => resultFor(kind, item, terms)))
      .filter(Boolean)
      .sort(terms.some((term) => term.isRequired) ? byScore : byCoverageThenScore);

    const contentRules = new Map(terms.map((term) => [term.text, term.contentMatches]));

    return { terms: words, results, isBodySearched, contentRules };
  }

  function groupByKind(results) {
    const groups = Object.fromEntries(Object.values(KINDS).map((kind) => [kind, []]));

    for (const result of results) {
      groups[result.kind].push(result);
    }

    return groups;
  }

  MentorAI.SearchEngine = { KINDS, search, groupByKind };
})();
