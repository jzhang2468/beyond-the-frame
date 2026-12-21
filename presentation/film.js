(() => {
  "use strict";

  const filmButton = document.getElementById("film-open");
  if (!filmButton) return;

  const launch = document.getElementById("launch");
  const stage = document.getElementById("stage");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const filmLength = 20;
  let filmSource;
  let timedPosition = 0;
  let timedPlaying = false;
  let skipped = false;

  const dialog = document.createElement("dialog");
  dialog.id = "film-dialog";
  dialog.className = "film-dialog";
  dialog.setAttribute("aria-labelledby", "film-title");
  dialog.setAttribute("aria-describedby", "film-description");
  dialog.innerHTML = `
    <header class="film-header">
      <h2 id="film-title">Beyond the Frame <span>· Launch film</span></h2>
      <button class="film-button film-dismiss" type="button" aria-label="Close film" autofocus>×</button>
    </header>
    <div class="film-viewport">
      <video class="film-video" aria-label="Beyond the Frame launch film" controls playsinline preload="none"></video>
      <p class="film-message" role="status" hidden>The film could not be loaded.</p>
    </div>
    <p class="film-description" id="film-description">A twenty-second film with music and interface sounds. The app previews a museum route, recognizes The Starry Night, and highlights a brushstroke. The phone lowers to reveal the original painting.</p>`;
  document.body.append(dialog);

  const timed = document.createElement("div");
  timed.id = "film-timed";
  timed.className = "film-timed";
  timed.setAttribute("role", "group");
  timed.setAttribute("aria-label", "Launch film");
  timed.hidden = true;
  timed.innerHTML = `
    <video class="film-video" aria-label="Beyond the Frame launch film" playsinline preload="none" muted></video>
    <div class="film-actions">
      <button class="film-button film-sound" type="button">Unmute</button>
      <button class="film-button film-skip" type="button">Skip film</button>
    </div>`;
  stage.append(timed);

  const manualVideo = dialog.querySelector("video");
  const timedVideo = timed.querySelector("video");
  const closeButton = dialog.querySelector(".film-dismiss");
  const soundButton = timed.querySelector(".film-sound");
  const message = dialog.querySelector(".film-message");

  function getFilmSource() {
    if (filmSource) return filmSource;
    const embedded = document.getElementById("btf-embedded-film");
    if (embedded) {
      const decoded = atob(embedded.textContent.trim());
      const bytes = Uint8Array.from(decoded, (char) => char.charCodeAt(0));
      filmSource = URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
      embedded.remove();
    } else {
      filmSource = "./assets/beyond-the-frame-film.mp4";
    }
    return filmSource;
  }

  function loadFilm(video) {
    if (!video.hasAttribute("src")) video.src = getFilmSource();
  }

  document.getElementById("play").addEventListener("click", (event) => {
    if (reducedMotion.matches || event.currentTarget.getAttribute("aria-pressed") !== "true") return;
    timedVideo.preload = "auto";
    loadFilm(timedVideo);
  });

  function revealMockup() {
    launch.classList.remove("film-reveal");
    if (!reducedMotion.matches) requestAnimationFrame(() => launch.classList.add("film-reveal"));
  }

  function closeTimed(showMockup) {
    if (timed.hidden) return;
    const restoreFocus = timed.contains(document.activeElement);
    timed.hidden = true;
    timedVideo.pause();
    timedPlaying = false;
    if (!launch.hidden && launch.getAttribute("aria-hidden") !== "true") {
      launch.inert = false;
      if (showMockup) revealMockup();
      if (restoreFocus) filmButton.focus({ preventScroll: true });
    }
  }

  function advanceTimed() {
    if (timed.hidden || !timedPlaying) return;
    if (timedVideo.paused) {
      timedVideo.play().catch(() => {
        if (timedPlaying && timedVideo.paused) {
          skipped = true;
          closeTimed(true);
        }
      });
    }
  }

  function openTimed(position) {
    loadFilm(timedVideo);
    timedVideo.muted = true;
    soundButton.textContent = "Unmute";
    timed.hidden = false;
    launch.inert = true;
    if (timedVideo.readyState > 0) timedVideo.currentTime = position;
  }

  timedVideo.addEventListener("loadedmetadata", () => {
    if (!timed.hidden) timedVideo.currentTime = timedPosition;
  });
  timedVideo.addEventListener("error", () => {
    skipped = true;
    closeTimed(true);
  });

  document.addEventListener("btf:launch-clock", ({ detail }) => {
    const { active, position, playing } = detail;
    if (!active) {
      skipped = false;
      closeTimed(false);
      return;
    }
    timedPosition = position;
    if (position >= filmLength || skipped || reducedMotion.matches || dialog.open) {
      closeTimed(true);
      return;
    }
    if (!playing) {
      timedPlaying = false;
      timedVideo.pause();
      return;
    }
    if (timed.hidden) openTimed(position);
    if (!timedPlaying) {
      timedPlaying = true;
      advanceTimed();
    } else if (timedVideo.readyState >= 2 && !timedVideo.seeking && !timedVideo.paused && Math.abs(timedVideo.currentTime - position) > 0.8) {
      timedVideo.currentTime = position;
    }
  });

  soundButton.addEventListener("click", () => {
    timedVideo.muted = !timedVideo.muted;
    soundButton.textContent = timedVideo.muted ? "Unmute" : "Mute";
  });

  timed.querySelector(".film-skip").addEventListener("click", () => {
    skipped = true;
    closeTimed(true);
  });

  filmButton.addEventListener("click", () => {
    closeTimed(false);
    loadFilm(manualVideo);
    if (manualVideo.readyState > 0) manualVideo.currentTime = 0;
    manualVideo.muted = false;
    message.hidden = !manualVideo.error;
    dialog.showModal();
    manualVideo.play().catch(() => {
      if (manualVideo.error) message.hidden = false;
    });
  });

  closeButton.addEventListener("click", () => dialog.close());
  manualVideo.addEventListener("ended", () => dialog.close());
  manualVideo.addEventListener("error", () => { message.hidden = false; });
  dialog.addEventListener("close", () => {
    manualVideo.pause();
    revealMockup();
    if (!launch.hidden && !launch.inert) filmButton.focus({ preventScroll: true });
  });
})();
