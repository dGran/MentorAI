(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const THEME_KEY = "academia-theme";
  const BACKGROUND_TOKEN = "--bg";
  const THEME_COLOR_SELECTOR = 'meta[name="theme-color"]';
  const TOGGLE_SELECTOR = ".theme-toggle, .nav-drawer__theme-toggle";
  const LIGHT = "light";
  const DARK = "dark";
  const SYSTEM = "system";

  const NEXT_MODE = { [LIGHT]: DARK, [DARK]: SYSTEM, [SYSTEM]: LIGHT };

  const TOGGLE_LABEL = {
    [LIGHT]: "Tema claro. Cambiar a oscuro",
    [DARK]: "Tema oscuro. Cambiar a seguir al sistema",
    [SYSTEM]: "Tema del sistema. Cambiar a claro",
  };

  const TOGGLE_ICON = {
    [LIGHT]:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>',
    [DARK]:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    [SYSTEM]:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  };

  const systemDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  let activeMode = readStoredMode();

  function readStoredMode() {
    try {
      const stored = localStorage.getItem(THEME_KEY);

      if (stored === LIGHT || stored === DARK) return stored;
    } catch {
      return SYSTEM;
    }

    return SYSTEM;
  }

  function saveActiveMode() {
    try {
      if (activeMode === SYSTEM) {
        localStorage.removeItem(THEME_KEY);
        return;
      }

      localStorage.setItem(THEME_KEY, activeMode);
    } catch {
      return;
    }
  }

  function resolvedTheme() {
    if (activeMode !== SYSTEM) return activeMode;

    return systemDarkQuery.matches ? DARK : LIGHT;
  }

  function syncBrowserBarColor(root) {
    const background = getComputedStyle(root).getPropertyValue(BACKGROUND_TOKEN).trim();

    if (!background) return;

    document.querySelectorAll(THEME_COLOR_SELECTOR).forEach((meta) => {
      meta.content = background;
    });
  }

  function renderToggle(button) {
    button.innerHTML = TOGGLE_ICON[activeMode];
    button.setAttribute("aria-label", TOGGLE_LABEL[activeMode]);
    button.title = TOGGLE_LABEL[activeMode];
  }

  function paint() {
    const root = document.documentElement;

    root.classList.add("theme-switching");
    root.setAttribute("data-theme", resolvedTheme());
    syncBrowserBarColor(root);
    document.querySelectorAll(TOGGLE_SELECTOR).forEach(renderToggle);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
  }

  function cycle() {
    activeMode = NEXT_MODE[activeMode];
    saveActiveMode();
    paint();
  }

  function followSystemChange() {
    if (activeMode !== SYSTEM) return;

    paint();
  }

  function initTheme() {
    paint();
    document.querySelector(".theme-toggle")?.addEventListener("click", cycle);
    systemDarkQuery.addEventListener("change", followSystemChange);
  }

  MentorAI.Theme = { cycle, renderToggle };
  MentorAI.initTheme = initTheme;

  paint();
})();
