(function () {
  "use strict";

  const MentorAI = (window.MentorAI = window.MentorAI || {});

  const PERCENT_SCALE = 100;
  const ICON_ATTRIBUTES =
    'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const ICONS = Object.freeze({
    play: `<svg ${ICON_ATTRIBUTES}><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
    stop: `<svg ${ICON_ATTRIBUTES}><rect x="6" y="6" width="12" height="12" rx="2"/></svg>`,
    pause: `<svg ${ICON_ATTRIBUTES}><line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/></svg>`,
    close: `<svg ${ICON_ATTRIBUTES}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  });

  function create({ onToggle, onClose, onSeek }) {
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
    closeButton.innerHTML = ICONS.close;

    panel.append(toggleButton, meta, closeButton);
    document.body.appendChild(panel);

    const trackButton = meta.querySelector(".audio-bar__track");
    const barFill = trackButton.querySelector("span");
    const statusLabel = meta.querySelector(".audio-bar__status");
    const percentLabel = meta.querySelector(".audio-bar__percent");

    toggleButton.addEventListener("click", onToggle);
    closeButton.addEventListener("click", onClose);
    trackButton.addEventListener("click", (event) => {
      const trackBounds = trackButton.getBoundingClientRect();

      if (trackBounds.width === 0) return;

      onSeek((event.clientX - trackBounds.left) / trackBounds.width);
    });

    return {
      showProgress(ratio) {
        const percent = Math.round(Math.max(0, Math.min(1, ratio)) * PERCENT_SCALE);

        barFill.style.width = `${percent}%`;
        percentLabel.textContent = `${percent}%`;
      },
      showPaused(isPaused) {
        toggleButton.innerHTML = isPaused ? `${ICONS.play}<span>Reanudar</span>` : `${ICONS.pause}<span>Pausa</span>`;
        statusLabel.textContent = isPaused ? "Pausado" : "Escuchando";
      },
      remove() {
        panel.remove();
      },
    };
  }

  MentorAI.AudioPanel = { icons: ICONS, create };
})();
