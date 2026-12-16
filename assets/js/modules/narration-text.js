(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const HEADING_PAUSE_MS = 700;
  const BLOCK_PAUSE_MS = 350;
  const CODE_BLOCK_ANNOUNCEMENT = "Bloque de código.";
  const EXERCISE_NOTICES = Object.freeze({ ".check": "Preguntas de repaso.", ".quiz": "Examen del curso." });
  const EXERCISE_SELECTOR = Object.keys(EXERCISE_NOTICES).join(", ");
  const READABLE_SELECTOR = `h2, h3, p, li, .code-block, ${EXERCISE_SELECTOR}`;
  const HEADING_SELECTOR = "h2, h3";
  const CODE_BLOCK_SELECTOR = ".code-block";
  const HIDDEN_FROM_ASSISTIVE_TECHNOLOGY = '[aria-hidden="true"]';
  const READ_AS_WRITTEN = (text) => text;

  function audibleText(node) {
    const copy = node.cloneNode(true);

    copy.querySelectorAll(HIDDEN_FROM_ASSISTIVE_TECHNOLOGY).forEach((hidden) => hidden.remove());

    return copy.textContent.replace(/\s+/g, " ").trim();
  }

  function chunkOf(node, pauseAfterMs) {
    return { text: audibleText(node), pauseAfterMs };
  }

  function isReadable(node) {
    return node.matches(EXERCISE_SELECTOR) || !node.closest(EXERCISE_SELECTOR);
  }

  function exerciseNotice(node) {
    return Object.entries(EXERCISE_NOTICES).find(([selector]) => node.matches(selector))?.[1];
  }

  function bodyChunk(node) {
    const notice = exerciseNotice(node);

    if (notice) return { text: notice, pauseAfterMs: BLOCK_PAUSE_MS };

    if (node.matches(CODE_BLOCK_SELECTOR)) return { text: CODE_BLOCK_ANNOUNCEMENT, pauseAfterMs: BLOCK_PAUSE_MS, isCodeNotice: true };

    return chunkOf(node, node.matches(HEADING_SELECTOR) ? HEADING_PAUSE_MS : BLOCK_PAUSE_MS);
  }

  function speechChunks(prose) {
    const title = document.querySelector(".tutorial-hero__title");
    const lead = document.querySelector(".tutorial-hero__lead");
    const hero = [title && chunkOf(title, HEADING_PAUSE_MS), lead && chunkOf(lead, BLOCK_PAUSE_MS)].filter(Boolean);
    const body = Array.from(prose.querySelectorAll(READABLE_SELECTOR)).filter(isReadable).map(bodyChunk);
    const pronounce = MentorAI.Pronunciation?.pronouncer(window.MENTORAI_PRONUNCIATION) ?? READ_AS_WRITTEN;

    return [...hero, ...body]
      .filter((chunk) => chunk.text.length > 0)
      .filter((chunk, index, all) => !(chunk.isCodeNotice && all[index - 1]?.isCodeNotice))
      .map((chunk) => ({ ...chunk, text: pronounce(chunk.text) }));
  }

  MentorAI.NarrationText = { chunks: speechChunks };
})();
