(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const VIDEOS_DATA = "videos";
  const SECONDS_PER_MINUTE = 60;
  const SUBTITLES_KIND = "subtitles";
  const SUBTITLES_LABEL = "Español";
  const SUBTITLES_LANGUAGE = "es";
  const TRACK_SHOWING = "showing";
  const TRACK_HIDDEN = "hidden";

  function ignoreMissingVideos() {}

  function keepWithoutSubtitles() {}

  function videoFor(slug) {
    if (!window.navigator.onLine) return null;

    return window.MENTORAI_LESSON_VIDEOS?.lessons?.[slug] ?? null;
  }

  function minutesOf(seconds) {
    return Math.max(1, Math.round(seconds / SECONDS_PER_MINUTE));
  }

  function lessonTitle() {
    return document.querySelector(".tutorial-hero__title")?.textContent.trim() ?? "";
  }

  function buildPlayer(video) {
    const player = document.createElement("video");
    player.className = "lesson-video__player";
    player.controls = true;
    player.preload = "metadata";
    player.setAttribute("playsinline", "");
    player.setAttribute("aria-label", `Vídeo de la lección: ${lessonTitle()}`);
    player.src = video.url;

    return player;
  }

  function buildSubtitlesToggle() {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "lesson-video__subtitles";
    toggle.textContent = "Subtítulos";
    toggle.setAttribute("aria-pressed", "false");
    toggle.hidden = true;

    return toggle;
  }

  function buildCaption(video, toggle) {
    const caption = document.createElement("figcaption");
    caption.className = "lesson-video__caption";

    const label = document.createElement("span");
    label.textContent = `Vídeo de la lección · ${minutesOf(video.seconds)} min`;

    caption.append(label, toggle);

    return caption;
  }

  function addSubtitles(player, toggle, cues) {
    const track = player.addTextTrack(SUBTITLES_KIND, SUBTITLES_LABEL, SUBTITLES_LANGUAGE);

    cues.forEach(([start, end, text]) => track.addCue(new window.VTTCue(start, end, text)));
    track.mode = TRACK_HIDDEN;
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      const isShowing = track.mode !== TRACK_SHOWING;

      track.mode = isShowing ? TRACK_SHOWING : TRACK_HIDDEN;
      toggle.setAttribute("aria-pressed", String(isShowing));
    });
  }

  function loadSubtitles(slug, video, player, toggle) {
    if (!video.subtitles || !("VTTCue" in window)) return;

    MentorAI.loadScript?.(video.subtitles)
      .then(() => {
        const cues = window.MENTORAI_SUBTITLES?.[slug];

        if (cues?.length) addSubtitles(player, toggle, cues);
      })
      .catch(keepWithoutSubtitles);
  }

  function show(prose, slug) {
    const video = videoFor(slug);

    if (!video) return;

    const figure = document.createElement("figure");
    figure.className = "lesson-video";

    const player = buildPlayer(video);
    const toggle = buildSubtitlesToggle();

    player.addEventListener("error", () => figure.remove());
    figure.append(player, buildCaption(video, toggle));
    prose.prepend(figure);
    loadSubtitles(slug, video, player, toggle);
  }

  function build(prose, slug) {
    if (!window.navigator.onLine) return;

    MentorAI.loadData?.([VIDEOS_DATA]).then(() => show(prose, slug), ignoreMissingVideos);
  }

  MentorAI.LessonVideo = { build };
})();
