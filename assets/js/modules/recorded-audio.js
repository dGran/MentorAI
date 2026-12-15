(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const RECORDINGS_DATA = "audios";
  const START_TIMEOUT_MS = 8000;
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
    let hasStarted = false;
    let startTimer = null;

    const playedRatio = () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration : 0);

    const release = () => {
      isSettled = true;
      window.clearTimeout(startTimer);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };

    const fail = () => {
      if (isSettled) return;

      const ratio = playedRatio();

      release();
      onFail(ratio);
    };

    const failIfNotStarted = () => {
      if (hasStarted || audio.paused) return;

      fail();
    };

    const failUnlessInterrupted = (error) => {
      if (error?.name === INTERRUPTED_BY_THE_READER) return;

      fail();
    };

    const startPlaying = () => {
      window.clearTimeout(startTimer);

      if (!hasStarted) startTimer = window.setTimeout(failIfNotStarted, START_TIMEOUT_MS);

      audio.play().catch(failUnlessInterrupted);
    };

    audio.addEventListener("playing", () => {
      hasStarted = true;
    });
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
      panel.showPaused(false);
    };

    return {
      toggle() {
        if (!audio.paused) {
          audio.pause();
          panel.showPaused(true);
          return;
        }

        resume();
      },
      seek(ratio) {
        if (Number.isFinite(audio.duration)) audio.currentTime = ratio * audio.duration;

        resume();
      },
      stop: release,
    };
  }

  MentorAI.RecordedAudio = { prepare, recordingFor, play };
})();
