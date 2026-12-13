(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const COMMAND_KEY = "k";
  const SLASH_KEY = "/";
  const EDITABLE = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";
  const COMMANDS = { NEXT: "next", PREVIOUS: "previous", ACTIVATE: "activate" };
  const INPUT_COMMANDS = { ArrowDown: COMMANDS.NEXT, ArrowUp: COMMANDS.PREVIOUS, Enter: COMMANDS.ACTIVATE };
  const STEPS = { [COMMANDS.NEXT]: 1, [COMMANDS.PREVIOUS]: -1 };
  const INERT = "[inert]";

  function nextIndex(current, step, count) {
    if (count === 0) return -1;

    if (current < 0) return step > 0 ? 0 : count - 1;

    return (current + step + count) % count;
  }

  function createSelection() {
    let rows = [];
    let selectedId = null;

    const positionOf = (id) => rows.findIndex((row) => row.id === id);
    const index = () => positionOf(selectedId);

    return {
      index,
      positionOf,
      selected: () => rows[index()] ?? null,
      rowAt: (position) => rows[position] ?? null,
      replace(nextRows, { isPreselected }) {
        rows = nextRows;

        if (index() < 0) selectedId = isPreselected ? rows[0]?.id ?? null : null;
      },
      clear() {
        selectedId = null;
      },
      move(step) {
        selectedId = rows[nextIndex(index(), step, rows.length)]?.id ?? null;
      },
      selectAt(position) {
        selectedId = rows[position]?.id ?? selectedId;
      },
    };
  }

  function isShortcut(event) {
    if (event.defaultPrevented || event.altKey) return false;

    const hasCommand = event.ctrlKey || event.metaKey;
    const isCommandK = hasCommand && !event.shiftKey && String(event.key ?? "").toLowerCase() === COMMAND_KEY;
    const isSlash = !hasCommand && event.key === SLASH_KEY && !event.target?.closest?.(EDITABLE);

    return isCommandK || isSlash;
  }

  const inputCommand = (event) => (event.isComposing ? null : INPUT_COMMANDS[event.key] ?? null);

  function createAnnouncer(
    region,
    { delayMs, schedule = (callback, delay) => window.setTimeout(callback, delay), cancel = (timer) => window.clearTimeout(timer) }
  ) {
    let timer = null;

    const stop = () => {
      if (timer !== null) cancel(timer);

      timer = null;
    };

    return {
      say(message) {
        stop();
        timer = schedule(() => {
          timer = null;

          if (region.textContent !== message) region.textContent = message;
        }, delayMs);
      },
      silence() {
        stop();
        region.textContent = "";
      },
    };
  }

  function focusTargetOnClose(previous, fallback, page) {
    const isStillUsable =
      Boolean(previous) && previous !== page && previous.isConnected && previous.getClientRects().length > 0 && !previous.closest(INERT);

    return isStillUsable ? previous : fallback;
  }

  MentorAI.PaletteInteraction = {
    COMMANDS,
    STEPS,
    nextIndex,
    createSelection,
    isShortcut,
    inputCommand,
    createAnnouncer,
    focusTargetOnClose,
  };
})();
