(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const PRONUNCIATION_DATA = "pronunciacion";
  const MODULES_OLDER_SAVED_LESSONS_LACK = Object.freeze(["audio-panel", "narration-text", "recorded-audio"]);
  const SPEECH_LANGUAGE = "es-ES";
  const SPEECH_RATE = 1;
  const QUEUE_DROPPED_ERRORS = new Set(["interrupted", "canceled"]);
  const ENGINE_DEAF_AFTER_CANCEL_MS = 150;

  function speechChunks(prose) {
    return MentorAI.NarrationText.chunks(prose);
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

    const icon = (name) => MentorAI.AudioPanel?.icons[name] ?? "";

    const setIdle = () => {
      button.classList.remove("is-playing");
      button.innerHTML = `${icon("play")}<span>Escuchar</span>`;
    };

    const setPlaying = () => {
      button.classList.add("is-playing");
      button.innerHTML = `${icon("stop")}<span>Detener</span>`;
    };

    const loadMissingModules = () => MentorAI.loadModules?.(MODULES_OLDER_SAVED_LESSONS_LACK) ?? Promise.resolve();

    const hasEveryModule = () => Boolean(MentorAI.AudioPanel && MentorAI.NarrationText);

    const hideNarrator = () => {
      button.hidden = true;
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

    const indexAtRatio = (ratio) => {
      const targetChar = Math.max(0, Math.min(1, ratio)) * totalChars;

      return Math.max(0, offsets.findLastIndex((offset) => offset <= targetChar));
    };

    const seekToRatio = (ratio) => {
      if (chunks.length === 0) return;

      speakFrom(indexAtRatio(ratio));
    };

    const waitPausedAt = (index) => {
      playToken += 1;
      isPaused = true;
      pendingIndex = index;
      completedChars = offsets[index];
      currentChars = 0;
      renderPercent();
      renderToggle();
    };

    const readAloud = (startRatio, shouldStartPaused = false) => {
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

      setPlaying();

      if (shouldStartPaused) {
        waitPausedAt(indexAtRatio(startRatio));
        return;
      }

      seekToRatio(startRatio);
      renderToggle();
    };

    const fallBackToSystemVoice = (ratio, wasPaused) => {
      recordedPlayer = null;
      panel.remove();
      panel = null;
      readAloud(ratio, wasPaused);

      if (!panel) {
        stop();
        return;
      }

      if (document.hidden) queueRemainingInBackground();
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
      if (!hasEveryModule()) {
        loadMissingModules().then(() => hasEveryModule() && play(), hideNarrator);
        return;
      }

      const recording = MentorAI.RecordedAudio?.recordingFor(MentorAI.currentTutorialSlug?.());

      if (recording) {
        playRecording(recording);
        return;
      }

      readAloud(0);
    };

    setIdle();
    loadMissingModules().then(() => {
      MentorAI.RecordedAudio?.prepare();

      if (!panel) setIdle();
    }, hideNarrator);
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
    isSupported: () => "speechSynthesis" in window,
    build: buildAudioButton,
    textChunks: speechChunks,
  };
})();
