/* ============================================================
   MentorAI — Núcleo: progreso de lectura, scrollspy, copiar, año
   Sin dependencias. Funciona por file://. Parte de window.MentorAI.
   ============================================================ */

(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const SAVE_EVERY_MS = 600;

  MentorAI.basePath = () => (window.location.pathname.includes("/tutorials/") ? "../" : "./");

  /* ---------- Iconos ---------- */

  const BURGER_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';
  const CLOSE_NAV_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  /* ---------- Barra de progreso de lectura ---------- */

  function initReadingProgress() {
    const bar = document.querySelector(".reading-progress");

    if (!bar) return;

    const slug = MentorAI.currentTutorialSlug();
    let lastSaved = 0;

    const update = () => {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      const progress = height > 0 ? (window.scrollY / height) * 100 : 0;

      bar.style.width = `${progress}%`;

      const now = Date.now();

      if (now - lastSaved > SAVE_EVERY_MS) {
        MentorAI.Reading.save(slug, progress);
        lastSaved = now;
      }
    };

    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ---------- Scrollspy del índice ---------- */

  function initScrollSpy() {
    const links = [...document.querySelectorAll(".toc__list a")];

    if (links.length === 0) return;

    const sections = links
      .map((link) => document.getElementById(link.getAttribute("href").slice(1)))
      .filter(Boolean);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;

          for (const link of links) {
            link.classList.toggle("is-active", link.getAttribute("href") === `#${entry.target.id}`);
          }
        }
      },
      { rootMargin: "-80px 0px -70% 0px", threshold: 0 }
    );

    for (const section of sections) {
      observer.observe(section);
    }
  }

  /* ---------- Copiar bloques de código ---------- */

  function copyToClipboard(text) {
    if (navigator.clipboard?.writeText) {
      return navigator.clipboard.writeText(text);
    }

    return Promise.reject(new Error("sin clipboard API"));
  }

  /* El portapapeles moderno exige contexto seguro, y por file:// no lo hay:
     de ahí el camino alternativo con execCommand. */
  function copyLegacy(text) {
    const area = document.createElement("textarea");

    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();

    try {
      document.execCommand("copy");
    } finally {
      area.remove();
    }
  }

  function initCopyButtons() {
    for (const button of document.querySelectorAll(".copy-btn")) {
      button.addEventListener("click", () => {
        const code = button.closest(".code-block")?.querySelector("code");

        if (!code) return;

        const label = button.querySelector(".copy-btn__label");
        const text = code.innerText;

        const feedback = () => {
          button.classList.add("is-copied");

          if (label) label.textContent = "Copiado";

          setTimeout(() => {
            button.classList.remove("is-copied");

            if (label) label.textContent = "Copiar";
          }, 1800);
        };

        copyToClipboard(text)
          .then(feedback)
          .catch(() => {
            try {
              copyLegacy(text);
              feedback();
            } catch {
              /* el navegador no permitió copiar */
            }
          });
      });
    }
  }

  /* ---------- Año del footer ---------- */

  function initYear() {
    const el = document.querySelector("[data-year]");

    if (el) el.textContent = new Date().getFullYear();
  }

  /* ---------- Menú lateral en móvil ---------- */

  const PAGES = [
    { id: "index", label: "Inicio" },
    { id: "rutas", label: "Rutas" },
    { id: "cursos", label: "Cursos" },
    { id: "articulos", label: "Artículos" },
    { id: "repaso", label: "Repaso" },
    { id: "perfil", label: "Perfil" },
    { id: "offline", label: "Sin conexión" },
  ];

  const DRAWER_ID = "nav-drawer";
  const LESSONS_FOLDER = "/tutorials/";
  const COURSES_SECTION = "cursos";
  const ARTICLES_SECTION = "articulos";
  const SECTION_OF_PAGE = { curso: COURSES_SECTION };
  const SECTION_LINKS = ".nav__actions .nav__link, .nav-drawer__link";

  function currentPageId() {
    const { pathname } = window.location;

    return pathname.slice(pathname.lastIndexOf("/") + 1).replace(/\.html$/, "");
  }

  function currentSectionId() {
    const page = currentPageId();

    if (SECTION_OF_PAGE[page]) return SECTION_OF_PAGE[page];

    if (!window.location.pathname.includes(LESSONS_FOLDER)) return null;

    return MentorAI.TutorialNav?.courseOfSlug(page) ? COURSES_SECTION : ARTICLES_SECTION;
  }

  function initNavSection() {
    const section = currentSectionId();

    if (!section) return;

    const sectionFile = `${section}.html`;

    for (const link of document.querySelectorAll(SECTION_LINKS)) {
      const href = link.getAttribute("href") ?? "";

      if (href.slice(href.lastIndexOf("/") + 1) === sectionFile) link.classList.add("is-active");
    }
  }

  function initMobileNav() {
    const navActions = document.querySelector(".nav__actions");

    if (!navActions || navActions.querySelector(".nav__burger")) return;

    const page = currentPageId();
    const isRoot = page === "" || page === "index";
    const prefix = MentorAI.basePath();

    const enlaces = PAGES.map(({ id, label }) => {
      const isCurrent = id === page || (isRoot && id === "index");
      const className = isCurrent ? "nav-drawer__link is-active" : "nav-drawer__link";
      const ariaCurrent = isCurrent ? ' aria-current="page"' : "";

      return `<a class="${className}"${ariaCurrent} href="${prefix}${id}.html">${label}</a>`;
    }).join("");

    const burger = document.createElement("button");
    burger.className = "icon-btn nav__burger";
    burger.setAttribute("aria-label", "Menú");
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-controls", DRAWER_ID);
    burger.innerHTML = BURGER_SVG;
    navActions.appendChild(burger);

    const backdrop = document.createElement("div");
    backdrop.className = "nav-drawer-backdrop";

    const drawer = document.createElement("div");
    drawer.className = "nav-drawer";
    drawer.id = DRAWER_ID;
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    drawer.setAttribute("aria-label", "Menú de navegación");
    drawer.inert = true;
    drawer.innerHTML = `<div class="nav-drawer__head">
        <span class="nav-drawer__title">MentorAI</span>
        <div class="nav-drawer__head-actions">
          <button class="icon-btn nav-drawer__theme-toggle"></button>
          <button class="icon-btn nav-drawer__close" aria-label="Cerrar">${CLOSE_NAV_SVG}</button>
        </div>
      </div>
      <nav class="nav-drawer__links">${enlaces}</nav>`;

    document.body.append(backdrop, drawer);

    const focusables = () => [...drawer.querySelectorAll("a[href], button")];

    const setOpen = (isOpen) => {
      drawer.classList.toggle("is-open", isOpen);
      backdrop.classList.toggle("is-open", isOpen);
      drawer.inert = !isOpen;
      burger.setAttribute("aria-expanded", String(isOpen));
      document.body.style.overflow = isOpen ? "hidden" : "";

      if (isOpen) {
        requestAnimationFrame(() => drawer.querySelector(".nav-drawer__link")?.focus());
        return;
      }

      burger.focus();
    };

    const isOpen = () => drawer.classList.contains("is-open");

    const keepFocusInside = (event) => {
      const items = focusables();
      const first = items[0];
      const last = items[items.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
        return;
      }

      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    burger.addEventListener("click", () => setOpen(true));
    backdrop.addEventListener("click", () => setOpen(false));
    drawer.querySelector(".nav-drawer__close").addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (event) => {
      if (!isOpen()) return;

      if (event.key === "Escape") {
        setOpen(false);
        return;
      }

      if (event.key === "Tab") keepFocusInside(event);
    });

    const themeToggle = drawer.querySelector(".nav-drawer__theme-toggle");

    MentorAI.Theme.renderToggle(themeToggle);
    themeToggle.addEventListener("click", MentorAI.Theme.cycle);
  }

  /* ---------- Saltar al contenido ----------
     Se inyecta desde aquí, como el enlace de "Repaso" en la navegación,
     para no tener que tocar los HTML del catálogo. */

  function initSkipLink() {
    const destino = document.querySelector("main") ?? document.querySelector("header.nav + *");

    if (!destino || document.querySelector(".skip-link")) return;

    if (!destino.id) destino.id = "contenido";

    destino.setAttribute("tabindex", "-1");

    const enlace = document.createElement("a");

    enlace.className = "skip-link";
    enlace.href = `#${destino.id}`;
    enlace.textContent = "Saltar al contenido";
    document.body.prepend(enlace);
  }

  /* ---------- API pública ---------- */

  Object.assign(MentorAI, {
    initReadingProgress,
    initScrollSpy,
    initCopyButtons,
    initYear,
    initMobileNav,
    initNavSection,
    initSkipLink,
  });
})();
