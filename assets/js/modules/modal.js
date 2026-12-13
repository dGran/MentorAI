(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const LOCKED_OVERFLOW = "hidden";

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

  MentorAI.FocusTrap = { create };
  MentorAI.ScrollLock = { lock, release };
})();
