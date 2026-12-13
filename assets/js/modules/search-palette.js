(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const INDEX_TIMEOUT_MS = 20000;
  const ANNOUNCE_DELAY_MS = 500;
  const OPEN_MODALS = '[aria-modal="true"]:not([inert])';
  const FOCUSABLE = 'input, button:not([hidden]), [tabindex="0"]';
  const MAIN_BUTTON = 0;
  const KEYS = { TAB: "Tab", ESCAPE: "Escape" };
  const SELECTORS = { OPTION: '[role="option"]', CLOSE: ".search-palette__close", RETRY: ".search-palette__retry" };
  const state = { query: "", expandedGroups: new Set(), returnFocusTo: null };
  let elements = null;
  let loader = null;
  let selection = null;
  let announcer = null;
  let focusTrap = null;

  const paintSelection = ({ shouldScroll = false } = {}) => MentorAI.PaletteView.paintSelection(elements, selection.index(), { shouldScroll });

  function render() {
    const { PaletteView } = MentorAI;
    const view = MentorAI.PaletteResults.view({
      query: state.query,
      expandedGroups: state.expandedGroups,
      loaderState: loader.estado(),
      base: MentorAI.basePath(),
      reading: MentorAI.Reading.list(),
      isDone: (slug) => MentorAI.Progress.has(slug),
    });
    const { html, rows } = PaletteView.list(view.groups);

    selection.replace(rows, { isPreselected: view.isPreselected });
    PaletteView.paint(elements, { html, view, query: state.query.trim() });
    paintSelection();
    announcer.say(view.announcement);
  }

  const renderIfOpen = () => {
    if (elements.dialog.open) render();
  };

  function search(query) {
    state.query = query;
    state.expandedGroups.clear();
    selection.clear();

    if (MentorAI.PaletteResults.shouldLoadIndex(query)) loader.pedir();

    render();
  }

  function close() {
    if (!elements.dialog.open) return;

    elements.dialog.close();
    restorePage();
  }

  function restorePage() {
    const { returnFocusTo } = state;

    if (!returnFocusTo) return;

    state.returnFocusTo = null;
    announcer.silence();
    MentorAI.ScrollLock.release(elements.dialog);
    returnFocusTo.focus();
  }

  function expand(row) {
    const index = selection.positionOf(row.id);

    state.expandedGroups.add(row.groupId);
    render();
    selection.selectAt(index);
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
    selection.move(step);
    paintSelection({ shouldScroll: true });
  }

  function runCommand(command) {
    const { COMMANDS, STEPS } = MentorAI.PaletteInteraction;

    if (command === COMMANDS.ACTIVATE) {
      activate(selection.selected());
      return;
    }

    moveSelection(STEPS[command]);
  }

  const isPlainClick = (event) => event.button === MAIN_BUTTON && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;

  function rowOfOption(option) {
    const index = Number(option.id.slice(MentorAI.PaletteView.IDS.OPTION_PREFIX.length));

    return selection.rowAt(index);
  }

  function wireDialog() {
    const { dialog, input, list, status } = elements;

    input.addEventListener("input", () => search(input.value));
    input.addEventListener("keydown", (event) => {
      const command = MentorAI.PaletteInteraction.inputCommand(event);

      if (!command) return;

      event.preventDefault();
      runCommand(command);
    });

    dialog.addEventListener("keydown", (event) => {
      if (event.key === KEYS.TAB) focusTrap.handleTab(event);

      if (event.key !== KEYS.ESCAPE) return;

      event.preventDefault();
      close();
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      close();
    });
    dialog.addEventListener("close", () => {
      if (!dialog.open) restorePage();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) close();
    });
    dialog.querySelector(SELECTORS.CLOSE).addEventListener("click", close);

    list.addEventListener("mousedown", (event) => event.preventDefault());
    list.addEventListener("click", (event) => {
      const option = event.target.closest(SELECTORS.OPTION);

      if (!option) return;

      const row = rowOfOption(option);

      if (row?.isExpander) {
        expand(row);
        return;
      }

      if (isPlainClick(event)) close();
    });

    status.addEventListener("click", (event) => {
      if (!event.target.closest(SELECTORS.RETRY)) return;

      loader.reintentar();
      input.focus();
    });
  }

  function isAnotherModalOpen() {
    return [...document.querySelectorAll(OPEN_MODALS)].some(
      (modal) => modal !== elements.dialog && modal.getClientRects().length > 0
    );
  }

  function onShortcut(event) {
    if (!MentorAI.PaletteInteraction.isShortcut(event) || isAnotherModalOpen()) return;

    event.preventDefault();
    open();
  }

  function open({ query = "", returnFocusTo = null } = {}) {
    if (!elements) return;

    state.returnFocusTo = returnFocusTo ?? elements.trigger;

    if (!elements.dialog.open) {
      elements.dialog.showModal();
      MentorAI.ScrollLock.lock(elements.dialog);
      elements.input.value = query;
      search(query);
    }

    elements.input.focus();
  }

  function init() {
    if (elements) return;

    elements = MentorAI.PaletteView.mount();

    if (!elements) return;

    const { PaletteInteraction } = MentorAI;

    loader = MentorAI.Search.crearCargador({ plazoMs: INDEX_TIMEOUT_MS, alCambiar: renderIfOpen });
    selection = PaletteInteraction.createSelection();
    announcer = PaletteInteraction.createAnnouncer(elements.live, { delayMs: ANNOUNCE_DELAY_MS });
    focusTrap = MentorAI.FocusTrap.create(elements.dialog, FOCUSABLE);

    wireDialog();
    elements.trigger.addEventListener("click", () => open());
    document.addEventListener("keydown", onShortcut);
  }

  MentorAI.SearchPalette = { init, open };
})();
