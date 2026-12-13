(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const IDS = {
    DIALOG: "search-palette",
    INPUT: "search-palette-input",
    LIST: "search-palette-list",
    TITLE: "search-palette-title",
    OPTION_PREFIX: "search-palette-option-",
  };
  const APPLE_PLATFORM = /mac|iphone|ipad/i;
  const SELECTED_CLASS = "is-selected";
  const OPTION_SELECTOR = '[role="option"]';
  const MOUNT = {
    NAV_ACTIONS: ".nav__actions",
    BEFORE: [".theme-toggle", ".nav__burger"],
    STATUS: ".search-palette__status",
    EMPTY: ".search-palette__empty",
    LIVE: '[role="status"]',
  };
  const SHORTCUTS = {
    APPLE: { label: "⌘K", keys: "Meta+K /" },
    OTHERS: { label: "Ctrl K", keys: "Control+K /" },
  };
  const TEXT = {
    TRIGGER: "Buscar",
    TITLE: "Buscar en MentorAI",
    PLACEHOLDER: "Rutas, cursos, artículos y lecciones",
    CLOSE: "Cerrar",
    RETRY: "Reintentar",
    shortHint: (minimum) => `Escribe ${minimum} letras para buscar también dentro de las lecciones`,
    noResultsFor: (message, query) => `${message} para «${query}»`,
    LEGEND: "<kbd>↑</kbd><kbd>↓</kbd> moverse · <kbd>Enter</kbd> abrir · <kbd>Esc</kbd> cerrar",
    NO_RESULTS_HINT: "Prueba con menos palabras o revisa cómo se escribe.",
    RESULTS: "Resultados",
    RESULTS_REGION: "Resultados de la búsqueda",
    groupName: (label, total) => (total ? `${label} (${total})` : label),
  };
  const SEARCH_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';

  const platform = () => navigator.userAgentData?.platform ?? navigator.platform ?? "";
  const shortcut = () => (APPLE_PLATFORM.test(platform()) ? SHORTCUTS.APPLE : SHORTCUTS.OTHERS);
  const optionId = (index) => `${IDS.OPTION_PREFIX}${index}`;

  function createTrigger() {
    const { label, keys } = shortcut();
    const trigger = document.createElement("button");

    trigger.type = "button";
    trigger.className = "search-trigger";
    trigger.title = `${TEXT.TRIGGER} (${label})`;
    trigger.setAttribute("aria-label", TEXT.TRIGGER);
    trigger.setAttribute("aria-keyshortcuts", keys);
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-controls", IDS.DIALOG);
    trigger.innerHTML = `${SEARCH_ICON}<span class="search-trigger__label" aria-hidden="true">${TEXT.TRIGGER}</span><kbd class="search-trigger__shortcut" aria-hidden="true">${label}</kbd>`;

    return trigger;
  }

  function createDialog() {
    const dialog = document.createElement("dialog");

    dialog.id = IDS.DIALOG;
    dialog.className = "search-palette";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", IDS.TITLE);
    dialog.innerHTML = `<div class="search-palette__panel">
        <div class="search-palette__head">
          <label class="search-palette__title" id="${IDS.TITLE}" for="${IDS.INPUT}">${TEXT.TITLE}</label>
          <button type="button" class="search-palette__close">${TEXT.CLOSE}</button>
        </div>
        <div class="search-palette__field">${SEARCH_ICON}<input id="${IDS.INPUT}" class="search-palette__input" type="text" role="combobox" aria-expanded="false" aria-controls="${IDS.LIST}" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="${TEXT.PLACEHOLDER}" /></div>
        <div class="search-palette__status" hidden></div>
        <div class="search-palette__results" role="region" tabindex="0" aria-label="${TEXT.RESULTS_REGION}">
          <div class="search-palette__list" id="${IDS.LIST}" role="listbox" aria-label="${TEXT.RESULTS}"></div>
          <div class="search-palette__empty" hidden></div>
        </div>
        <p class="search-palette__legend" aria-hidden="true">${TEXT.LEGEND}</p>
        <p class="visually-hidden" role="status"></p>
      </div>`;

    return dialog;
  }

  function optionHtml(row, index) {
    const { escapeHtml, Icons } = MentorAI;
    const tag = row.href ? "a" : "div";
    const href = row.href ? ` href="${escapeHtml(row.href)}" tabindex="-1"` : "";
    const fragment = row.fragment ? `<span class="search-palette__match">${row.fragment}</span>` : "";

    if (row.isMore) {
      return `<${tag} role="option" id="${optionId(index)}" class="search-palette__option search-palette__option--more" aria-selected="false"${href}>${escapeHtml(row.title)}</${tag}>`;
    }

    return `<${tag} role="option" id="${optionId(index)}" class="search-palette__option" aria-selected="false"${href}>
        <span class="search-palette__icon" aria-hidden="true">${Icons.for(row.icon)}</span>
        <span class="search-palette__text">
          <span class="search-palette__option-title">${escapeHtml(row.title)}</span>
          <span class="search-palette__detail">${escapeHtml(row.detail)}</span>
          ${fragment}
        </span>
      </${tag}>`;
  }

  const moreRow = (more, groupId) => ({ id: more.id, title: more.label, href: more.href, isMore: true, isExpander: more.isExpander, groupId });

  const selectableRows = (group) => [...group.rows.map((row) => ({ ...row, groupId: group.id })), ...(group.more ? [moreRow(group.more, group.id)] : [])];

  function groupHtml(group, rows, firstIndex) {
    const { escapeHtml } = MentorAI;
    const count = group.total ? `<span class="search-palette__count">${group.total}</span>` : "";

    return `<div class="search-palette__group" role="group" aria-label="${escapeHtml(TEXT.groupName(group.label, group.total))}">
        <div class="search-palette__group-head" aria-hidden="true">${escapeHtml(group.label)}${count}</div>
        ${rows.map((row, offset) => optionHtml(row, firstIndex + offset)).join("")}
      </div>`;
  }

  function list(groups) {
    const rows = [];
    const html = groups.map((group) => {
      const groupRows = selectableRows(group);
      const groupMarkup = groupHtml(group, groupRows, rows.length);

      rows.push(...groupRows);

      return groupMarkup;
    });

    return { html: html.join(""), rows };
  }

  function statusHtml(status) {
    const { CONTENT, MESSAGES, MINIMUM_FOR_CONTENT } = MentorAI.PaletteResults;

    if (status === CONTENT.SHORT) return `<p>${TEXT.shortHint(MINIMUM_FOR_CONTENT)}</p>`;

    if (status === CONTENT.LOADING) return `<p class="is-loading"><span class="search-palette__spinner" aria-hidden="true"></span>${MESSAGES.LOADING}</p>`;

    if (status === CONTENT.FAILED) return `<p>${MESSAGES.FAILED}</p><button type="button" class="search-palette__retry">${TEXT.RETRY}</button>`;

    return "";
  }

  const emptyHtml = (query) =>
    `<p class="search-palette__empty-title">${TEXT.noResultsFor(MentorAI.PaletteResults.MESSAGES.NO_RESULTS, MentorAI.escapeHtml(query))}</p><p>${TEXT.NO_RESULTS_HINT}</p>`;

  function paint({ list: listElement, status, empty, input }, { html, view, query }) {
    listElement.innerHTML = html;
    status.innerHTML = statusHtml(view.status);
    status.hidden = status.innerHTML === "";
    empty.hidden = !view.isEmpty;
    empty.innerHTML = view.isEmpty ? emptyHtml(query) : "";
    input.setAttribute("aria-expanded", String(listElement.querySelector(OPTION_SELECTOR) !== null));
  }

  function paintSelection({ list: listElement, input }, index, { shouldScroll }) {
    for (const option of listElement.querySelectorAll(OPTION_SELECTOR)) {
      const isSelected = option.id === optionId(index);

      option.classList.toggle(SELECTED_CLASS, isSelected);
      option.setAttribute("aria-selected", String(isSelected));

      if (isSelected && shouldScroll) option.scrollIntoView({ block: "nearest" });
    }

    if (index < 0) {
      input.removeAttribute("aria-activedescendant");
      return;
    }

    input.setAttribute("aria-activedescendant", optionId(index));
  }

  function mount() {
    const nav = document.querySelector(MOUNT.NAV_ACTIONS);

    if (!nav) return null;

    const trigger = createTrigger();
    const dialog = createDialog();
    const anchor = MOUNT.BEFORE.map((selector) => nav.querySelector(selector)).find(Boolean) ?? null;

    nav.insertBefore(trigger, anchor);
    document.body.appendChild(dialog);

    return {
      trigger,
      dialog,
      input: dialog.querySelector(`#${IDS.INPUT}`),
      list: dialog.querySelector(`#${IDS.LIST}`),
      status: dialog.querySelector(MOUNT.STATUS),
      empty: dialog.querySelector(MOUNT.EMPTY),
      live: dialog.querySelector(MOUNT.LIVE),
    };
  }

  MentorAI.PaletteView = { IDS, optionId, createDialog, list, mount, paint, paintSelection };
})();
