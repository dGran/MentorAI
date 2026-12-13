(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const SELECTED_CLASS = "is-selected";
  const INDEX_TIMEOUT_MS = 20000;
  const COMMAND_KEY = "k";
  const SLASH_KEY = "/";
  const EDITABLE = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";
  const OPEN_MODALS = '[aria-modal="true"]:not([inert])';
  const FOCUSABLE = "input, button:not([hidden])";
  const RECENT_GROUP = "recent";
  const PAGES_GROUP = "pages";

  const state = { query: "", expandedGroups: new Set(), selectedId: null, rows: [], returnFocusTo: null };
  let elements = null;
  let loader = null;

  function emptyView() {
    const base = MentorAI.basePath();
    const isDone = (slug) => MentorAI.Progress.has(slug);
    const recent = MentorAI.PaletteResults.recentRows({ base, reading: MentorAI.Reading.list(), isDone });
    const groups = [
      { id: RECENT_GROUP, label: MentorAI.PaletteView.TEXT.RECENT, rows: recent, more: null },
      { id: PAGES_GROUP, label: MentorAI.PaletteView.TEXT.PAGES, rows: MentorAI.PaletteResults.shortcutRows(base), more: null },
    ];

    return { groups: groups.filter((group) => group.rows.length > 0), status: null, announcement: "", isPreselected: false };
  }

  function resultsView() {
    const { PaletteResults } = MentorAI;
    const groups = PaletteResults.groupsOf(PaletteResults.search(state.query), {
      query: state.query.trim(),
      base: MentorAI.basePath(),
      expandedGroups: state.expandedGroups,
      isDone: (slug) => MentorAI.Progress.has(slug),
    });
    const status = PaletteResults.contentStatus(state.query, loader.state());

    return { groups, status, announcement: PaletteResults.announcement(groups, status), isPreselected: true };
  }

  function paintEmpty(view) {
    const { CONTENT } = MentorAI.PaletteResults;
    const isWaiting = view.status === CONTENT.LOADING || view.status === CONTENT.FAILED;
    const isEmpty = view.isPreselected && view.groups.length === 0 && !isWaiting;

    elements.empty.hidden = !isEmpty;
    elements.empty.innerHTML = isEmpty ? MentorAI.PaletteView.emptyHtml(state.query.trim()) : "";
  }

  function paintSelection({ shouldScroll = false } = {}) {
    const { optionId } = MentorAI.PaletteView;
    const index = state.rows.findIndex((row) => row.id === state.selectedId);

    for (const option of elements.list.querySelectorAll('[role="option"]')) {
      const isSelected = option.id === optionId(index);

      option.classList.toggle(SELECTED_CLASS, isSelected);
      option.setAttribute("aria-selected", String(isSelected));

      if (isSelected && shouldScroll) option.scrollIntoView({ block: "nearest" });
    }

    if (index < 0) {
      elements.input.removeAttribute("aria-activedescendant");
      return;
    }

    elements.input.setAttribute("aria-activedescendant", optionId(index));
  }

  function render() {
    const { PaletteView } = MentorAI;
    const view = state.query.trim() ? resultsView() : emptyView();
    const { html, rows } = PaletteView.list(view.groups);

    elements.list.innerHTML = html;
    state.rows = rows;

    const isSelectionKept = state.rows.some((row) => row.id === state.selectedId);

    if (!isSelectionKept) state.selectedId = view.isPreselected ? state.rows[0]?.id ?? null : null;

    elements.status.innerHTML = PaletteView.statusHtml(view.status);
    elements.status.hidden = elements.status.innerHTML === "";
    elements.input.setAttribute("aria-expanded", String(state.rows.length > 0));
    paintEmpty(view);
    paintSelection();

    if (elements.live.textContent !== view.announcement) elements.live.textContent = view.announcement;
  }

  const renderIfOpen = () => {
    if (elements.dialog.open) render();
  };

  function search(query) {
    const { PaletteResults } = MentorAI;

    state.query = query;
    state.expandedGroups.clear();
    state.selectedId = null;

    if (PaletteResults.isContentQuery(query) && PaletteResults.hasTerms(query)) loader.request();

    render();
  }

  function close() {
    if (!elements.dialog.open) return;

    elements.dialog.close();
    document.body.style.overflow = "";
    state.returnFocusTo?.focus();
  }

  function expand(row) {
    const index = state.rows.findIndex((candidate) => candidate.id === row.id);

    state.expandedGroups.add(row.groupId);
    render();
    state.selectedId = state.rows[index]?.id ?? state.selectedId;
    paintSelection({ shouldScroll: true });
  }

  function activate(row) {
    if (!row) return;

    if (row.isExpander) {
      expand(row);
      return;
    }

    close();
    window.location.assign(row.href);
  }

  function moveSelection(step) {
    const index = state.rows.findIndex((row) => row.id === state.selectedId);
    const next = MentorAI.PaletteResults.nextIndex(index, step, state.rows.length);

    state.selectedId = state.rows[next]?.id ?? null;
    paintSelection({ shouldScroll: true });
  }

  const INPUT_KEYS = {
    ArrowDown: () => moveSelection(1),
    ArrowUp: () => moveSelection(-1),
    Enter: () => activate(state.rows.find((row) => row.id === state.selectedId)),
  };

  function keepFocusInside(event) {
    const focusables = [...elements.dialog.querySelectorAll(FOCUSABLE)].filter((element) => element.getClientRects().length > 0);
    const first = focusables[0];
    const last = focusables.at(-1);

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
      return;
    }

    if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function rowOfOption(option) {
    const index = Number(option.id.slice(MentorAI.PaletteView.IDS.OPTION_PREFIX.length));

    return state.rows[index];
  }

  function wireDialog() {
    const { dialog, input, list, status } = elements;

    input.addEventListener("input", () => search(input.value));
    input.addEventListener("keydown", (event) => {
      const action = INPUT_KEYS[event.key];

      if (!action || event.isComposing) return;

      event.preventDefault();
      action();
    });

    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Tab") keepFocusInside(event);

      if (event.key !== "Escape") return;

      event.preventDefault();
      close();
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      close();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) close();
    });
    dialog.querySelector(".search-palette__close").addEventListener("click", close);

    list.addEventListener("mousedown", (event) => event.preventDefault());
    list.addEventListener("click", (event) => {
      const option = event.target.closest('[role="option"]');

      if (!option) return;

      const row = rowOfOption(option);

      if (row?.isExpander) {
        expand(row);
        return;
      }

      const isPlainClick = event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;

      if (isPlainClick) close();
    });

    status.addEventListener("click", (event) => {
      if (!event.target.closest(".search-palette__retry")) return;

      loader.retry();
      input.focus();
    });
  }

  function isAnotherModalOpen() {
    return [...document.querySelectorAll(OPEN_MODALS)].some(
      (modal) => modal !== elements.dialog && modal.getClientRects().length > 0
    );
  }

  function onShortcut(event) {
    if (event.defaultPrevented || event.altKey || event.shiftKey) return;

    const hasCommand = event.ctrlKey || event.metaKey;
    const isCommandK = hasCommand && event.key.toLowerCase() === COMMAND_KEY;
    const isSlash = !hasCommand && event.key === SLASH_KEY && !event.target.closest?.(EDITABLE);

    if (!isCommandK && !isSlash) return;

    if (isAnotherModalOpen()) return;

    event.preventDefault();
    open();
  }

  function open({ query = "", returnFocusTo = elements?.trigger } = {}) {
    if (!elements) return;

    state.returnFocusTo = returnFocusTo;

    if (!elements.dialog.open) {
      elements.dialog.showModal();
      document.body.style.overflow = "hidden";
      elements.input.value = query;
      search(query);
    }

    elements.input.focus();
  }

  function init() {
    const nav = document.querySelector(".nav__actions");

    if (!nav || elements) return;

    const { PaletteView } = MentorAI;
    const { IDS } = PaletteView;
    const trigger = PaletteView.createTrigger();
    const dialog = PaletteView.createDialog();

    nav.insertBefore(trigger, nav.querySelector(".theme-toggle") ?? nav.querySelector(".nav__burger"));
    document.body.appendChild(dialog);

    elements = {
      trigger,
      dialog,
      input: dialog.querySelector(`#${IDS.INPUT}`),
      list: dialog.querySelector(`#${IDS.LIST}`),
      status: dialog.querySelector(".search-palette__status"),
      empty: dialog.querySelector(".search-palette__empty"),
      live: dialog.querySelector('[role="status"]'),
    };
    loader = MentorAI.PaletteResults.createIndexLoader({
      load: () => MentorAI.Search.cargar(),
      isReady: () => MentorAI.Search.estaListo(),
      schedule: (callback, delay) => window.setTimeout(callback, delay),
      cancel: (timer) => window.clearTimeout(timer),
      timeoutMs: INDEX_TIMEOUT_MS,
      onChange: renderIfOpen,
    });

    wireDialog();
    trigger.addEventListener("click", () => open());
    document.addEventListener("keydown", onShortcut);
  }

  MentorAI.SearchPalette = { init, open };
})();
