(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const DATA_GLOBALS = {
    quizzes: "MENTORAI_QUIZZES",
    checks: "MENTORAI_CHECKS",
    pronunciacion: "MENTORAI_PRONUNCIATION",
    audios: "MENTORAI_RECORDED_AUDIO",
    videos: "MENTORAI_LESSON_VIDEOS",
    presentaciones: "MENTORAI_LESSON_SLIDES",
  };

  const MODULE_GLOBALS = {
    "audio-panel": "AudioPanel",
    "narration-text": "NarrationText",
    "recorded-audio": "RecordedAudio",
    "lesson-slides": "LessonSlides",
    "slide-render": "SlideRender",
    "slides-viewer": "SlidesViewer",
  };

  const pending = {};

  function inject(src) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement("script");

      tag.src = src;
      tag.onload = () => resolve();
      tag.onerror = () => {
        tag.remove();
        reject(new Error(`no se pudo cargar ${src}`));
      };
      document.head.appendChild(tag);
    });
  }

  function injectOnce(src) {
    pending[src] ??= inject(src).catch((error) => {
      delete pending[src];
      throw error;
    });

    return pending[src];
  }

  function loadDataFile(name) {
    if (window[DATA_GLOBALS[name]]) return Promise.resolve();

    return injectOnce(`${MentorAI.basePath()}tutorials/${name}.js`);
  }

  function loadModule(name) {
    if (MentorAI[MODULE_GLOBALS[name]]) return Promise.resolve();

    return injectOnce(`${MentorAI.basePath()}assets/js/modules/${name}.js`);
  }

  MentorAI.loadData = (names) => Promise.all(names.map(loadDataFile));
  MentorAI.loadModules = (names) => Promise.all(names.map(loadModule));
  MentorAI.loadScript = (relativePath) => injectOnce(`${MentorAI.basePath()}${relativePath}`);

  MentorAI.examSummary = (courseSlug) => {
    const quiz = window.MENTORAI_QUIZZES?.[courseSlug];

    if (quiz?.questions?.length) {
      return { total: quiz.questions.length, passingScore: quiz.passingScore ?? null };
    }

    return window.MENTORAI_QUIZ_SUMMARY?.[courseSlug] ?? null;
  };
})();
