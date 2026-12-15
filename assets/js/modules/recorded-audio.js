(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const RECORDINGS_DATA = "audios";
  const WAIT_TIMEOUT_MS = 8000;
  const INTERRUPTED_BY_THE_READER = "AbortError";

  function ignoreMissingRecordings() {}

  function prepare() {
    MentorAI.loadData?.([RECORDINGS_DATA]).catch(ignoreMissingRecordings);
  }

  function recordingFor(slug) {
    if (!window.navigator.onLine) return null;

    return window.MENTORAI_RECORDED_AUDIO?.lessons?.[slug] ?? null;
  }

  function play(recording, { panel, onEnd, onFail }) {
    const audio = new window.Audio();
    let isSettled = false;
    let isPlaying = false;
    let isHeldPaused = false;
    let waitTimer = null;
    let pendingSeekRatio = null;

    const playedRatio = () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration : 0);

    const clearWaitTimer = () => {
      window.clearTimeout(waitTimer);
      waitTimer = null;
    };

    const release = () => {
      isSettled = true;
      clearWaitTimer();
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };

    const fail = () => {
      if (isSettled) return;

      const ratio = playedRatio();

      release();
      onFail(ratio, isHeldPaused);
    };

    const failIfStillWaiting = () => {
      waitTimer = null;

      if (isPlaying || audio.paused) return;

      fail();
    };

    const armWaitTimer = () => {
      if (waitTimer !== null) return;

      waitTimer = window.setTimeout(failIfStillWaiting, WAIT_TIMEOUT_MS);
    };

    const failUnlessInterrupted = (error) => {
      if (error?.name === INTERRUPTED_BY_THE_READER) return;

      fail();
    };

    const showHeldPaused = (isPausedNow) => {
      if (isSettled) return;

      isHeldPaused = isPausedNow;
      panel.showPaused(isPausedNow);
    };

    const startPlaying = () => {
      if (!isPlaying) armWaitTimer();

      audio.play().catch(failUnlessInterrupted);
    };

    const applyPendingSeek = () => {
      if (pendingSeekRatio === null || !Number.isFinite(audio.duration)) return;

      audio.currentTime = pendingSeekRatio * audio.duration;
      pendingSeekRatio = null;
    };

    audio.addEventListener("playing", () => {
      isPlaying = true;
      clearWaitTimer();
    });
    audio.addEventListener("waiting", () => {
      isPlaying = false;
      armWaitTimer();
    });
    audio.addEventListener("pause", () => {
      isPlaying = false;
      showHeldPaused(true);
    });
    audio.addEventListener("play", () => showHeldPaused(false));
    audio.addEventListener("loadedmetadata", applyPendingSeek);
    audio.addEventListener("timeupdate", () => panel.showProgress(playedRatio()));
    audio.addEventListener("error", fail);
    audio.addEventListener("ended", () => {
      if (isSettled) return;

      release();
      onEnd();
    });

    audio.preload = "auto";
    audio.src = recording.url;
    startPlaying();

    const resume = () => {
      startPlaying();
      showHeldPaused(false);
    };

    return {
      toggle() {
        if (!audio.paused) {
          audio.pause();
          showHeldPaused(true);
          return;
        }

        resume();
      },
      seek(ratio) {
        pendingSeekRatio = ratio;
        applyPendingSeek();
        resume();
      },
      stop: release,
    };
  }

  MentorAI.RecordedAudio = { prepare, recordingFor, play };
})();
