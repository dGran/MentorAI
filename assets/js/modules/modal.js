(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const LOCKED_OVERFLOW = "hidden";
  const OPEN_CLASS = "is-open";
  const KEYS = { ESCAPE: "Escape", TAB: "Tab" };

  const isRendered = (element) => element.getClientRects().length > 0;

  function create(container, selector) {
    const focusables = () => [...container.querySelectorAll(selector)].filter(isRendered);

    return {
      handleTab(event) {
        const items = focusables();
        const first = items[0];
        const last = items.at(-1);

        if (!first) return;

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
          return;
        }

        if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      },
    };
  }

  const owners = new Set();
  let overflowBeforeLock = "";

  function lock(owner) {
    if (owners.has(owner)) return;

    if (owners.size === 0) overflowBeforeLock = document.body.style.overflow;

    owners.add(owner);
    document.body.style.overflow = LOCKED_OVERFLOW;
  }

  function release(owner) {
    if (!owners.delete(owner)) return;

    if (owners.size === 0) document.body.style.overflow = overflowBeforeLock;
  }

  function createDrawer({ panel, opener, backdrop = null, closers = [], focusable, initialFocus = () => panel.querySelector(focusable) }) {
    const focusTrap = create(panel, focusable);
    const isOpen = () => panel.classList.contains(OPEN_CLASS);

    function show(shouldOpen) {
      panel.classList.toggle(OPEN_CLASS, shouldOpen);
      backdrop?.classList.toggle(OPEN_CLASS, shouldOpen);
      panel.inert = !shouldOpen;
      opener.setAttribute("aria-expanded", String(shouldOpen));
    }

    function open() {
      show(true);
      lock(panel);
      requestAnimationFrame(() => initialFocus()?.focus());
    }

    function close() {
      if (!isOpen()) return;

      show(false);
      release(panel);
      opener.focus();
    }

    show(false);
    opener.addEventListener("click", open);
    backdrop?.addEventListener("click", close);
    closers.forEach((closer) => closer.addEventListener("click", close));
    document.addEventListener("keydown", (event) => {
      if (!isOpen()) return;

      if (event.key === KEYS.ESCAPE) {
        event.preventDefault();
        close();
        return;
      }

      if (event.key === KEYS.TAB) focusTrap.handleTab(event);
    });

    return { open, close, isOpen };
  }

  MentorAI.FocusTrap = { create };
  MentorAI.ScrollLock = { lock, release };
  MentorAI.Drawer = { create: createDrawer };
})();
