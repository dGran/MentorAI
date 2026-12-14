(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const PLAY_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
  const STOP_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  const PAUSE_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/></svg>';
  const CLOSE_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

  const HEADING_PAUSE_MS = 700;
  const BLOCK_PAUSE_MS = 350;
  const CODE_BLOCK_ANNOUNCEMENT = "Bloque de código.";
  const READABLE_SELECTOR = "h2, h3, p, li, .code-block";
  const HEADING_SELECTOR = "h2, h3";
  const CODE_BLOCK_SELECTOR = ".code-block";
  const HIDDEN_FROM_ASSISTIVE_TECHNOLOGY = '[aria-hidden="true"]';
  const PRONUNCIATION_DATA = "pronunciacion";
  const WORD_CHARACTERS = "\\p{L}\\p{N}_";
  const IDENTIFIER_JOINERS = ".:/\\-";
  const IDENTIFIER_PREFIXES = "$>";
  const FILE_EXTENSION_MARK = ".";
  const SPEECH_LANGUAGE = "es-ES";
  const SPEECH_RATE = 1;
  const QUEUE_DROPPED_ERRORS = new Set(["interrupted", "canceled"]);

  function escapeForRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function pronouncer(dictionary) {
    const terms = Object.keys(dictionary ?? {}).sort((first, second) => second.length - first.length);

    if (terms.length === 0) return (text) => text;

    const start = `(^|[^${WORD_CHARACTERS}${IDENTIFIER_JOINERS}${IDENTIFIER_PREFIXES}])`;
    const end = `(?![${WORD_CHARACTERS}]|[${IDENTIFIER_JOINERS}][${WORD_CHARACTERS}])`;
    const extensions = terms.filter((term) => term.startsWith(FILE_EXTENSION_MARK));
    const anyTerm = `${start}(${terms.map(escapeForRegExp).join("|")})${end}`;
    const extensionEnd = `(?![${WORD_CHARACTERS}])`;
    const extensionAfterFileName = `([${WORD_CHARACTERS}])(${extensions.map(escapeForRegExp).join("|")})${extensionEnd}`;
    const alternatives = extensions.length === 0 ? [anyTerm] : [anyTerm, extensionAfterFileName];
    const pattern = new RegExp(alternatives.join("|"), "gu");

    return (text) =>
      text.replace(pattern, (match, before, term, fileName, extension) =>
        term === undefined ? `${fileName} ${dictionary[extension]}` : before + dictionary[term],
      );
  }

  function audibleText(node) {
    const copy = node.cloneNode(true);

    copy.querySelectorAll(HIDDEN_FROM_ASSISTIVE_TECHNOLOGY).forEach((hidden) => hidden.remove());

    return copy.textContent.replace(/\s+/g, " ").trim();
  }

  function chunkOf(node, pauseAfterMs) {
    return { text: audibleText(node), pauseAfterMs };
  }

  function bodyChunk(node) {
    if (node.matches(CODE_BLOCK_SELECTOR)) return { text: CODE_BLOCK_ANNOUNCEMENT, pauseAfterMs: BLOCK_PAUSE_MS, isCodeNotice: true };

    return chunkOf(node, node.matches(HEADING_SELECTOR) ? HEADING_PAUSE_MS : BLOCK_PAUSE_MS);
  }

  function speechChunks(prose) {
    const title = document.querySelector(".tutorial-hero__title");
    const lead = document.querySelector(".tutorial-hero__lead");
    const hero = [title && chunkOf(title, HEADING_PAUSE_MS), lead && chunkOf(lead, BLOCK_PAUSE_MS)].filter(Boolean);
    const body = Array.from(prose.querySelectorAll(READABLE_SELECTOR)).map(bodyChunk);
    const pronounce = pronouncer(window.MENTORAI_PRONUNCIATION);

    return [...hero, ...body]
      .filter((chunk) => chunk.text.length > 0)
      .filter((chunk, index, all) => !(chunk.isCodeNotice && all[index - 1]?.isCodeNotice))
      .map((chunk) => ({ ...chunk, text: pronounce(chunk.text) }));
  }

  function readWithoutPronunciation() {}

  function pickSpanishVoice() {
    return window.speechSynthesis
      .getVoices()
      .find((voice) => voice.lang?.toLowerCase().startsWith("es"));
  }

  function buildUtterance(text) {
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickSpanishVoice();
    utterance.lang = SPEECH_LANGUAGE;
    utterance.rate = SPEECH_RATE;

    if (voice) utterance.voice = voice;

    return utterance;
  }

  function createPanel({ onToggle, onClose, onSeek }) {
    const panel = document.createElement("div");
    panel.className = "audio-bar";

    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "audio-bar__toggle";

    const meta = document.createElement("div");
    meta.className = "audio-bar__meta";
    meta.innerHTML = `
      <div class="audio-bar__label">
        <span class="audio-bar__status">Escuchando</span>
        <span class="audio-bar__percent">0%</span>
      </div>
      <button type="button" class="audio-bar__track" aria-label="Avanzar o retroceder"><span></span></button>`;

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "audio-bar__close";
    closeButton.setAttribute("aria-label", "Cerrar");
    closeButton.innerHTML = CLOSE_SVG;

    panel.append(toggleButton, meta, closeButton);
    document.body.appendChild(panel);

    const trackButton = meta.querySelector(".audio-bar__track");

    toggleButton.addEventListener("click", onToggle);
    closeButton.addEventListener("click", onClose);
    trackButton.addEventListener("click", (event) => {
      const rect = trackButton.getBoundingClientRect();

      if (rect.width === 0) return;

      onSeek((event.clientX - rect.left) / rect.width);
    });

    return {
      el: panel,
      toggleButton,
      trackButton,
      barFill: trackButton.querySelector("span"),
      statusLabel: meta.querySelector(".audio-bar__status"),
      percentLabel: meta.querySelector(".audio-bar__percent"),
    };
  }

  function buildAudioButton(prose) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tutorial-action";

    let panel = null;
    let chunks = [];
    let offsets = [];
    let totalChars = 0;
    let completedChars = 0;
    let currentChars = 0;
    let isPaused = false;
    let pendingIndex = null;
    let nextIndex = 0;
    let isQueuedInBackground = false;
    const utterancesInEngine = new Map();
    let playToken = 0;

    const setIdle = () => {
      button.classList.remove("is-playing");
      button.innerHTML = `${PLAY_SVG}<span>Escuchar</span>`;
    };

    const setPlaying = () => {
      button.classList.add("is-playing");
      button.innerHTML = `${STOP_SVG}<span>Detener</span>`;
    };

    const renderPercent = () => {
      if (!panel) return;

      const ratio = totalChars
        ? Math.min(1, (completedChars + currentChars) / totalChars)
        : 0;
      const percent = Math.round(ratio * 100);

      panel.barFill.style.width = `${percent}%`;
      panel.percentLabel.textContent = `${percent}%`;
    };

    const renderToggle = () => {
      if (!panel) return;

      panel.toggleButton.innerHTML = isPaused
        ? `${PLAY_SVG}<span>Reanudar</span>`
        : `${PAUSE_SVG}<span>Pausa</span>`;
      panel.statusLabel.textContent = isPaused ? "Pausado" : "Escuchando";
    };

    const stop = () => {
      playToken += 1;
      window.speechSynthesis.cancel();

      if (isPaused) window.speechSynthesis.resume();

      utterancesInEngine.clear();
      completedChars = 0;
      currentChars = 0;
      isPaused = false;
      pendingIndex = null;
      isQueuedInBackground = false;
      setIdle();

      panel?.el.remove();
      panel = null;
    };

    const speakChunk = (index, token) => {
      if (token !== playToken || isQueuedInBackground) return;

      if (isPaused) {
        pendingIndex = index;
        return;
      }

      sendChunk(index, token);
    };

    const queueRemainingInBackground = () => {
      if (!panel || isPaused || isQueuedInBackground) return;

      isQueuedInBackground = true;

      for (let index = nextIndex; index < chunks.length; index += 1) {
        sendChunk(index, playToken);
      }
    };

    const sendChunk = (index, token) => {
      const { text } = chunks[index];
      const utterance = buildUtterance(text);
      let isSettled = false;
      const settle = (hasLostQueue) => {
        if (isSettled) return;

        isSettled = true;
        utterancesInEngine.delete(utterance);

        if (hasLostQueue && isQueuedInBackground) {
          pauseAtLostSentence(index, token);
          return;
        }

        advanceAfter(index, token);
      };

      utterance.onboundary = (event) => {
        if (token !== playToken) return;

        currentChars = Math.min(event.charIndex || 0, text.length);
        renderPercent();
      };
      utterance.onend = () => settle(false);
      utterance.onerror = (event) => settle(QUEUE_DROPPED_ERRORS.has(event?.error));
      utterancesInEngine.set(utterance, index);
      nextIndex = index + 1;
      window.speechSynthesis.speak(utterance);
    };

    const advanceAfter = (index, token) => {
      if (token !== playToken) return;

      const { text, pauseAfterMs } = chunks[index];
      completedChars = offsets[index] + text.length;
      currentChars = 0;
      renderPercent();

      if (index === chunks.length - 1) {
        stop();
        return;
      }

      if (isQueuedInBackground) return;

      window.setTimeout(() => speakChunk(index + 1, token), pauseAfterMs);
    };

    const pauseAtLostSentence = (index, token) => {
      if (token !== playToken) return;

      const firstUnfinishedIndex = Math.min(index, ...utterancesInEngine.values());

      playToken += 1;
      window.speechSynthesis.cancel();
      utterancesInEngine.clear();
      isQueuedInBackground = false;
      isPaused = true;
      pendingIndex = firstUnfinishedIndex;
      renderToggle();
    };

    const togglePause = () => {
      isPaused = !isPaused;
      renderToggle();

      if (isPaused) {
        window.speechSynthesis.pause();
        return;
      }

      window.speechSynthesis.resume();

      if (pendingIndex === null) return;

      const index = pendingIndex;
      pendingIndex = null;
      speakChunk(index, playToken);
    };

    const speakFrom = (startIndex) => {
      const token = (playToken += 1);

      window.speechSynthesis.cancel();

      if (isPaused) window.speechSynthesis.resume();

      utterancesInEngine.clear();
      completedChars = offsets[startIndex] ?? 0;
      currentChars = 0;
      isPaused = false;
      pendingIndex = null;
      isQueuedInBackground = false;
      renderPercent();
      renderToggle();
      speakChunk(startIndex, token);
    };

    const seekToRatio = (ratio) => {
      if (chunks.length === 0) return;

      const targetChar = Math.max(0, Math.min(1, ratio)) * totalChars;
      const index = offsets.findLastIndex((offset) => offset <= targetChar);

      speakFrom(Math.max(0, index));
    };

    const play = () => {
      chunks = speechChunks(prose);

      if (chunks.length === 0) return;

      offsets = [];
      totalChars = 0;

      for (const { text } of chunks) {
        offsets.push(totalChars);
        totalChars += text.length;
      }

      panel = createPanel({
        onToggle: togglePause,
        onClose: stop,
        onSeek: seekToRatio,
      });

      speakFrom(0);
      setPlaying();
      renderToggle();
    };

    setIdle();
    MentorAI.loadData?.([PRONUNCIATION_DATA]).catch(readWithoutPronunciation);

    button.addEventListener("click", () => {
      if (button.classList.contains("is-playing")) {
        stop();
        return;
      }

      play();
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) queueRemainingInBackground();
    });
    window.addEventListener("pagehide", stop);

    return button;
  }

  MentorAI.TutorialAudio = {
    isSupported: () => "speechSynthesis" in window,
    build: buildAudioButton,
  };
})();
