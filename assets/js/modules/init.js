/* ============================================================
   MentorAI — Arranque
   Va el último en cada página: orquesta los módulos de window.MentorAI.
   Cada init hace early-return si su contenedor no está, así que el mismo
   conjunto de scripts sirve para todas las páginas.
   ============================================================ */

(function () {
  "use strict";

  const MentorAI = window.MentorAI;

  const ejecutarAislado = (paso) => {
    try {
      paso();
    } catch (error) {
      console.error(error);
    }
  };

  const initLessonQuestions = () => {
    ejecutarAislado(() => MentorAI.initChecks());
    ejecutarAislado(() => MentorAI.initQuiz());
  };

  document.addEventListener("DOMContentLoaded", () => {
    [
      () => MentorAI.initTheme(),
      () => MentorAI.initSkipLink(),
      () => MentorAI.initMobileNav(),
      () => MentorAI.initNavSection(),
      () => MentorAI.initReadingProgress(),
      () => MentorAI.initScrollSpy(),
      () => MentorAI.initCopyButtons(),

      () => MentorAI.Catalog.render(),
      () => MentorAI.Courses.render(),
      () => MentorAI.Courses.renderCoursePage(),

      () => MentorAI.Paths?.render(),

      () => MentorAI.ExamenRuta?.render(),

      () => MentorAI.Repaso?.init(),
      () => MentorAI.Repaso?.renderHome(),
      () => MentorAI.Repaso?.renderPage(),
      () => MentorAI.Exams?.renderHome(),

      () => MentorAI.Home.render(),
      () => MentorAI.Home.renderPaths(),
      () => MentorAI.Home.initPaletteButton(),
      () => MentorAI.initHeroStat(),

      () => MentorAI.initTutorialPage(),
      () => MentorAI.loadLessonData(initLessonQuestions),
      () => MentorAI.initYear(),
      () => MentorAI.SyntaxHighlighter.run(),
      () => MentorAI.initHighlights?.(),
      () => MentorAI.renderHighlightsPage?.(),
      () => MentorAI.Perfil?.injectNavLink?.(),
      () => MentorAI.Perfil?.renderPage?.(),

      () => MentorAI.Offline?.init(),
      () => MentorAI.Offline?.initCourseButtons(),
      () => MentorAI.Offline?.initOfflinePage(),

      () => MentorAI.Sync?.init(),

      () => MentorAI.SearchPalette.init(),
    ].forEach(ejecutarAislado);
  });

  window.addEventListener("load", () => {
    document.documentElement.classList.add("smooth-scroll");
  });
})();
