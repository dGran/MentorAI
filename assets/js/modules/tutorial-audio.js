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
  const PRONUNCIATION_DATA = "pronunciacion";
  const SPEECH_LANGUAGE = "es-ES";
  const SPEECH_RATE = 1;
  const QUEUE_DROPPED_ERRORS = new Set(["interrupted", "canceled"]);
  const ENGINE_DEAF_AFTER_CANCEL_MS = 150;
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

  function buildAudioButton(prose) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tutorial-action";

    let panel = null;
    let recordedPlayer = null;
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
    let engineListensAt = 0;

    const setIdle = () => {
      button.classList.remove("is-playing");
      button.innerHTML = `${MentorAI.AudioPanel.icons.play}<span>Escuchar</span>`;
    };

    const setPlaying = () => {
      button.classList.add("is-playing");
      button.innerHTML = `${MentorAI.AudioPanel.icons.stop}<span>Detener</span>`;
    };

    const renderPercent = () => {
      if (!panel) return;

      panel.showProgress(totalChars ? (completedChars + currentChars) / totalChars : 0);
    };

    const renderToggle = () => {
      if (!panel) return;

      panel.showPaused(isPaused);
    };

    const engineDeafForMs = () => engineListensAt - window.performance.now();

    const cancelEngine = () => {
      if (window.speechSynthesis.speaking) engineListensAt = window.performance.now() + ENGINE_DEAF_AFTER_CANCEL_MS;

      window.speechSynthesis.cancel();
    };

    const stop = () => {
      recordedPlayer?.stop();
      recordedPlayer = null;
      playToken += 1;
      cancelEngine();

      if (isPaused) window.speechSynthesis.resume();

      utterancesInEngine.clear();
      completedChars = 0;
      currentChars = 0;
      isPaused = false;
      pendingIndex = null;
      isQueuedInBackground = false;
      setIdle();

      panel?.remove();
      panel = null;
    };

    const speakChunk = (index, token) => {
      if (token !== playToken || isQueuedInBackground) return;

      if (isPaused) {
        pendingIndex = index;
        return;
      }

      const deafForMs = engineDeafForMs();

      if (deafForMs > 0) {
        window.setTimeout(() => speakChunk(index, token), deafForMs);
        return;
      }

      sendChunk(index, token);
    };

    const queueRemainingInBackground = () => {
      if (!panel || recordedPlayer || isPaused || isQueuedInBackground) return;

      const deafForMs = engineDeafForMs();

      if (deafForMs > 0) {
        window.setTimeout(queueRemainingInBackground, deafForMs);
        return;
      }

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

      cancelEngine();

      if (isPaused) window.speechSynthesis.resume();

      utterancesInEngine.clear();
      nextIndex = startIndex;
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

    const readAloud = (startRatio) => {
      chunks = speechChunks(prose);

      if (chunks.length === 0) return;

      offsets = [];
      totalChars = 0;

      for (const { text } of chunks) {
        offsets.push(totalChars);
        totalChars += text.length;
      }

      panel = MentorAI.AudioPanel.create({
        onToggle: togglePause,
        onClose: stop,
        onSeek: seekToRatio,
      });

      seekToRatio(startRatio);
      setPlaying();
      renderToggle();
    };

    const fallBackToSystemVoice = (ratio) => {
      recordedPlayer = null;
      panel.remove();
      panel = null;
      readAloud(ratio);

      if (!panel) stop();
    };

    const playRecording = (recording) => {
      panel = MentorAI.AudioPanel.create({
        onToggle: () => recordedPlayer.toggle(),
        onClose: stop,
        onSeek: (ratio) => recordedPlayer.seek(ratio),
      });
      recordedPlayer = MentorAI.RecordedAudio.play(recording, {
        panel,
        onEnd: stop,
        onFail: fallBackToSystemVoice,
      });
      panel.showPaused(false);
      setPlaying();
    };

    const play = () => {
      const recording = MentorAI.RecordedAudio?.recordingFor(MentorAI.currentTutorialSlug?.());

      if (recording) {
        playRecording(recording);
        return;
      }

      readAloud(0);
    };

    setIdle();
    MentorAI.loadData?.([PRONUNCIATION_DATA]).catch(readWithoutPronunciation);
    MentorAI.RecordedAudio?.prepare();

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
    isSupported: () => "speechSynthesis" in window && Boolean(MentorAI.AudioPanel),
    build: buildAudioButton,
    textChunks: speechChunks,
  };
})();
