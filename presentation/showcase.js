(() => {
  "use strict";

  const story = window.BTF_STORY;
  const slides = Array.from(document.querySelectorAll("[data-scene]"));
  const stage = document.getElementById("stage");
  const deck = document.getElementById("presentation");
  const timeline = document.getElementById("timeline");
  const playButton = document.getElementById("play");
  const playLabel = document.getElementById("play-label");
  const clock = document.getElementById("clock");
  const notes = document.getElementById("notes-panel");
  const notesToggle = document.getElementById("notes-toggle");
  const next = document.getElementById("next");
  const previous = document.getElementById("previous");
  const fullscreen = document.getElementById("fullscreen");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const names = ["Opening", "Field notes", "The question", "Plan a visit", "Look closer", "With friends", "Live test", "App launch"];
  const formats = {
    field: { slide: 1, thresholds: [0.54] },
    plan: { slide: 3, thresholds: [0.34, 0.69] },
    look: { slide: 4, thresholds: [0.33, 0.75] },
    social: { slide: 5, thresholds: [0.34, 0.70] }
  };
  const states = { field: 0, plan: 0, look: 0, social: 0 };
  const chapterStarts = [];
  const chapterButtons = [];
  const launchIndex = slides.findIndex((slide) => slide.id === "launch");
  let total = 0;
  let index = 0;
  let elapsed = 0;
  let playing = false;
  let origin = 0;
  let frame = 0;
  let activeGeneration = 0;
  let wasInLaunch = false;
  let lastLaunchMark;

  const formatTime = (time) => {
    const seconds = Math.max(0, Math.floor(time));
    return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  };

  slides.forEach((slide, position) => {
    const chapter = story.scenes[position];
    const button = document.createElement("button");
    const rail = document.createElement("span");
    const name = document.createElement("span");
    chapterStarts.push(total);
    total += chapter.durationSeconds;
    button.type = "button";
    button.style.setProperty("--share", String(chapter.durationSeconds));
    button.setAttribute("aria-label", names[position] + " at " + formatTime(chapterStarts[position]));
    button.setAttribute("aria-controls", slide.id);
    rail.className = "timeline-rail";
    rail.setAttribute("aria-hidden", "true");
    name.className = "chapter-name";
    name.textContent = names[position];
    button.append(rail, name);
    button.addEventListener("click", () => jump(position));
    timeline.append(button);
    chapterButtons.push(button);
  });

  function updateNotes() {
    const chapter = story.scenes[index];
    document.getElementById("notes-time").textContent = chapter.time + " · " + names[index];
    document.getElementById("notes-title").textContent = chapter.title;
    document.getElementById("notes-copy").textContent = chapter.voiceover;
    document.getElementById("notes-source").href = story.sourceDeck.split("?")[0] + "#slide=id." + chapter.sourceSlides[0];
  }

  function paintTime() {
    clock.textContent = formatTime(elapsed) + " / " + formatTime(total);
    chapterButtons.forEach((button, i) => {
      const progress = Math.max(0, Math.min(1, (elapsed - chapterStarts[i]) / story.scenes[i].durationSeconds));
      button.style.setProperty("--rail-progress", progress.toFixed(4));
    });
  }

  function syncLaunch(force = false) {
    const active = index === launchIndex;
    if (!active && !wasInLaunch) return;
    wasInLaunch = active;
    const position = active ? elapsed - chapterStarts[launchIndex] : 0;
    const mark = Math.floor(position * 4);
    if (!force && mark === lastLaunchMark) return;
    lastLaunchMark = mark;
    document.dispatchEvent(new CustomEvent("btf:launch-clock", {
      detail: { active, position, playing }
    }));
  }

  function updateNavigation() {
    chapterButtons.forEach((button, position) => {
      if (position === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    document.getElementById("current-scene").textContent = names[index];
    previous.disabled = index === 0;
    next.disabled = index === slides.length - 1;
    updateNotes();
    paintTime();
    syncLaunch(true);
  }

  function pulse(element, className) {
    element.classList.remove(className);
    requestAnimationFrame(() => requestAnimationFrame(() => element.classList.add(className)));
  }

  function setStep(group, number, animate = true) {
    const control = document.querySelector('[data-steps="' + group + '"]');
    const buttons = Array.from(control.querySelectorAll("button"));
    const value = Math.min(Math.max(number, 0), buttons.length - 1);
    const changed = states[group] !== value;
    states[group] = value;
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === value)));
    if (group === "field") {
      const image = document.getElementById("field-photo");
      const still = value === 0 ? "field-label.webp" : "field-together.webp";
      if (changed) {
        image.src = window.BTF_ASSETS?.[still] ?? "./assets/" + still;
        image.alt = value === 0 ? "Gallery visitor near artworks and wall labels." : "Visitors together in the Art Institute’s gallery.";
        if (animate && !reducedMotion.matches) pulse(image, "revealing");
      }
      document.getElementById("field-caption").textContent = value === 0
        ? "The information was there. Many people I observed walked past it."
        : "People of different ages can arrive with different questions about the same work.";
      return;
    }
    const device = document.querySelector('[data-device="' + group + '"]');
    const rig = document.getElementById(group + "-rig");
    rig.dataset.mode = String(value);
    Array.from(device.children).forEach((image, i) => {
      image.classList.toggle("is-current", i === value);
      image.setAttribute("aria-hidden", String(i !== value));
    });
    if (group === "plan") {
      document.getElementById("plan-label").textContent = [
        "20 minutes, your own route", "Two paintings on Floor 5", "Find Gallery 501"
      ][value];
      Array.from(rig.querySelectorAll(".stage-progress i")).forEach((mark, i) => mark.classList.toggle("is-complete", i <= value));
    } else if (group === "look") {
      document.getElementById("look-label").textContent = [
        "Frame the painting", "Follow the brushwork", "Look at the original again"
      ][value];
      if (changed && animate && value === 1 && !reducedMotion.matches) pulse(rig, "scan-pulse");
    }
    if (changed && animate && !reducedMotion.matches) pulse(device, "swap");
  }

  function playSubsteps() {
    const group = Object.keys(formats).find((key) => formats[key].slide === index);
    if (!group) return;
    const fraction = (elapsed - chapterStarts[index]) / story.scenes[index].durationSeconds;
    const current = formats[group].thresholds.filter((threshold) => fraction >= threshold).length;
    if (current !== states[group]) setStep(group, current);
  }

  function showScene(position, immediate = false) {
    const newIndex = Math.min(slides.length - 1, Math.max(0, position));
    const old = slides[index];
    const incoming = slides[newIndex];
    const changed = newIndex !== index;
    const generation = ++activeGeneration;
    index = newIndex;
    if (changed && !immediate) {
      if (old.contains(document.activeElement)) {
        chapterButtons[index].focus({ preventScroll: true });
      }
      old.inert = true;
      old.setAttribute("aria-hidden", "true");
      old.classList.remove("is-active");
      old.classList.add("is-out");
      incoming.hidden = false;
      incoming.inert = false;
      incoming.removeAttribute("aria-hidden");
      incoming.classList.remove("is-out");
      incoming.scrollTop = 0;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (activeGeneration === generation) incoming.classList.add("is-active");
      }));
      pulse(stage.querySelector(".transition-light"), "reveal");
      setTimeout(() => {
        if (slides[index] !== old) {
          old.hidden = true;
          old.classList.remove("is-out");
        }
      }, reducedMotion.matches ? 20 : 700);
    } else {
      slides.forEach((slide, i) => {
        const visible = i === index;
        slide.hidden = !visible;
        slide.inert = !visible;
        slide.classList.toggle("is-active", visible);
        slide.classList.remove("is-out");
        if (visible) slide.removeAttribute("aria-hidden");
        else slide.setAttribute("aria-hidden", "true");
      });
    }
    try {
      const hash = "#" + incoming.id;
      if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
    } catch {}
    updateNavigation();
  }

  function jump(position) {
    const newIndex = Math.min(slides.length - 1, Math.max(0, position));
    if (index === newIndex && elapsed < total) return;
    elapsed = chapterStarts[newIndex];
    if (playing) origin = performance.now() - elapsed * 1000;
    const group = Object.keys(formats).find((key) => formats[key].slide === newIndex);
    if (group) setStep(group, 0, false);
    showScene(newIndex);
    refreshPlayButton();
  }

  function refreshPlayButton() {
    deck.classList.toggle("is-playing", playing);
    playButton.setAttribute("aria-pressed", String(playing));
    playLabel.textContent = playing ? "Pause" : elapsed >= total ? "Replay 5:00" : elapsed > 0 ? "Play from here" : "Play 5:00";
    syncLaunch(true);
  }

  function tick(now) {
    if (!playing) return;
    elapsed = Math.min(total, (now - origin) / 1000);
    let destination = index;
    while (destination < slides.length - 1 && elapsed >= chapterStarts[destination + 1]) destination++;
    if (destination !== index) showScene(destination);
    playSubsteps();
    paintTime();
    syncLaunch();
    if (elapsed >= total) {
      playing = false;
      frame = 0;
      refreshPlayButton();
    } else {
      frame = requestAnimationFrame(tick);
    }
  }

  function togglePlayback() {
    if (playing) {
      playing = false;
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      if (elapsed >= total) {
        elapsed = 0;
        showScene(0);
      }
      origin = performance.now() - elapsed * 1000;
      playing = true;
      frame = requestAnimationFrame(tick);
    }
    refreshPlayButton();
  }

  function toggleNotes(force) {
    const open = typeof force === "boolean" ? force : notes.hidden;
    notes.hidden = !open;
    notesToggle.setAttribute("aria-expanded", String(open));
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else if (document.documentElement.webkitRequestFullscreen) document.documentElement.webkitRequestFullscreen();
    } catch {
      fullscreen.title = "Use your browser’s full-screen command";
    }
  }

  document.addEventListener("fullscreenchange", () => {
    const label = document.fullscreenElement ? "Exit full screen" : "Enter full screen";
    fullscreen.setAttribute("aria-label", label);
    fullscreen.title = label + " (F)";
  });

  Array.from(document.querySelectorAll("[data-jump]")).forEach((button) => button.addEventListener("click", () => jump(Number(button.dataset.jump))));
  Array.from(document.querySelectorAll("[data-steps] button")).forEach((button) => {
    button.addEventListener("click", () => setStep(button.closest("[data-steps]").dataset.steps, Number(button.dataset.step)));
  });
  previous.addEventListener("click", () => jump(index - 1));
  next.addEventListener("click", () => jump(index + 1));
  playButton.addEventListener("click", togglePlayback);
  notesToggle.addEventListener("click", () => toggleNotes());
  document.getElementById("notes-close").addEventListener("click", () => {
    toggleNotes(false);
    notesToggle.focus();
  });
  fullscreen.addEventListener("click", toggleFullscreen);

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.repeat) return;
    if (document.querySelector("#film-dialog[open]")) return;
    if (event.target instanceof HTMLElement && event.target.closest("#film-timed") && event.key === " ") return;
    if (event.target instanceof HTMLElement && event.target.matches("input, textarea, select, [contenteditable]")) return;
    const key = event.key.toLowerCase();
    if (key === "arrowright" || key === "pagedown") { event.preventDefault(); jump(index + 1); }
    else if (key === "arrowleft" || key === "pageup") { event.preventDefault(); jump(index - 1); }
    else if (key === "home") { event.preventDefault(); jump(0); }
    else if (key === "end") { event.preventDefault(); jump(slides.length - 1); }
    else if (key === "n") toggleNotes();
    else if (key === "f") toggleFullscreen();
    else if (key === "escape" && !notes.hidden) toggleNotes(false);
    else if (key === " " && !(event.target instanceof HTMLElement && event.target.closest("button, a"))) { event.preventDefault(); jump(index + 1); }
  });

  if (window.matchMedia("(pointer:fine)").matches && !reducedMotion.matches) {
    document.querySelectorAll(".opening-visual, .launch-visual").forEach((visual) => {
      visual.addEventListener("pointermove", (event) => {
        const box = visual.getBoundingClientRect();
        visual.style.setProperty("--tilt-x", (-(event.clientY - box.top - box.height / 2) / box.height * 4).toFixed(2) + "deg");
        visual.style.setProperty("--tilt-y", ((event.clientX - box.left - box.width / 2) / box.width * 4).toFixed(2) + "deg");
      });
      visual.addEventListener("pointerleave", () => {
        visual.style.removeProperty("--tilt-x");
        visual.style.removeProperty("--tilt-y");
      });
    });
  }

  Object.keys(states).forEach((group) => setStep(group, 0, false));
  const requested = slides.findIndex((slide) => "#" + slide.id === window.location.hash);
  const initial = Math.max(0, requested);
  elapsed = chapterStarts[initial];
  showScene(initial, true);
  refreshPlayButton();
})();
