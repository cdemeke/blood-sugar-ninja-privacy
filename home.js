"use strict";

// Enable each platform only after its US listing is public. Regenerate the matching
// QR asset if a destination changes.
const stores = {
  apple: { name: "App Store", live: false, url: "https://apps.apple.com/us/app/id6772038196" },
  play: {
    name: "Google Play",
    live: false,
    url: "https://play.google.com/store/apps/details?id=com.bloodsugarninja.android",
  },
};

const $ = (selector) => document.querySelector(selector);
const all = (selector) => Array.from(document.querySelectorAll(selector));

function setupDownloads() {
  const dialog = $("dialog");
  const active = Object.keys(stores).filter((id) => stores[id].live);
  const pending = Object.keys(stores).filter((id) => !stores[id].live);
  const pendingNames = pending.map((id) => (id === "apple" ? "the App Store" : "Google Play")).join(" or ");
  const scan = $("[data-scan]");
  const mast = $(".mast");
  const badges = $(".install .stores");

  // Without scripting the badges jump to the inline status instead.
  $("#release").hidden = true;

  function openStores() {
    $("video").pause();
    dialog.showModal();
  }

  $("#store-title").textContent = active.length ? "Get the game" : "US release";
  if (pending.length) {
    $(".status").textContent =
      "Blood Sugar Ninja isn't available on " + pendingNames + " yet. Check back here for the US release.";
  }
  for (const link of all("[data-store]")) {
    const store = stores[link.dataset.store];
    if (store.live) {
      link.href = store.url;
      if (badges.contains(link)) $("dialog .stores").append(link.cloneNode(true));
    } else {
      link.setAttribute("aria-label", store.name + " release information");
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", (event) => {
        event.preventDefault();
        openStores();
      });
    }
  }

  // All codes are static first-party assets. Before launch, scan to open this page on a phone.
  for (const id of active.length ? active : ["website"]) {
    const figure = document.createElement("figure");
    const code = document.createElement("img");
    code.src = "assets/stores/" + id + "-qr.png";
    code.alt = "";
    const label = document.createElement("figcaption");
    label.textContent = stores[id]?.name || "Open this page on your phone";
    figure.append(code, label);
    $(".codes").append(figure);
  }
  scan.hidden = false;
  scan.onclick = $(".cta").onclick = openStores;
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      dialog.close();
  });
  function syncHeader() {
    mast.classList.toggle(
      "past",
      badges.getBoundingClientRect().bottom <= mast.getBoundingClientRect().bottom,
    );
  }
  window.addEventListener("scroll", syncHeader, { passive: true });
  window.addEventListener("pageshow", syncHeader);
  window.addEventListener("resize", syncHeader);
  if ("ResizeObserver" in window) new ResizeObserver(syncHeader).observe($("main"));
  syncHeader();
}

function setupCarousel() {
  const reel = $(".reel");
  const slides = all(".reel .phone");
  const dots = all(".dots button");
  const middle = Math.floor(slides.length / 2);
  let current = middle;
  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((el, i) => {
      const step = ((i - current + slides.length + middle) % slides.length) - middle;
      const previous = Number(el.style.getPropertyValue("--step"));
      el.classList.toggle("wrap-edge", Math.abs(previous - step) > middle);
      el.style.setProperty("--step", step);
      el.style.setProperty("--distance", Math.abs(step));
      el.toggleAttribute("data-edge", Math.abs(step) === middle);
      el.setAttribute("aria-pressed", i === current);
      el.tabIndex = i === current ? 0 : -1;
      dots[i].setAttribute("aria-current", i === current);
    });
    $(".tour-nav h2").textContent = slides[current].getAttribute("aria-label");
  }
  $(".before").onclick = () => show(current - 1);
  $(".after").onclick = () => show(current + 1);
  $(".screens").onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    show(current + (e.key === "ArrowLeft" ? -1 : 1));
    if (reel.contains(e.target)) slides[current].focus({ preventScroll: true });
    if (e.target.closest(".dots")) dots[current].focus({ preventScroll: true });
  };
  let start,
    moved = false;
  reel.onpointerdown = (e) => {
    if (e.isPrimary === false || e.button !== 0) return;
    start = e;
    moved = false;
    e.target.setPointerCapture?.(e.pointerId);
  };
  reel.onpointermove = (e) => {
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.clientX;
    if (Math.abs(dx) > Math.abs(e.clientY - start.clientY)) {
      reel.classList.add("dragging");
      reel.style.setProperty("--drag", Math.max(-42, Math.min(42, dx * 0.32)) + "px");
    }
  };
  function release(e) {
    if (!start || e.pointerId !== start.pointerId) return;
    const dx = e.clientX - start.clientX,
      dy = e.clientY - start.clientY;
    start = null;
    reel.classList.remove("dragging");
    reel.style.removeProperty("--drag");
    moved = Math.max(Math.abs(dx), Math.abs(dy)) > 10;
    if (e.type === "pointerup" && Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy))
      show(current + (dx < 0 ? 1 : -1));
  }
  reel.onpointercancel = reel.onpointerup = release;
  slides.forEach((el, i) => {
    el.onclick = (e) => {
      if (!moved || !e.detail) show(i);
    };
    dots[i].onclick = () => show(i);
  });
  show(current);

  $(".tour-nav").hidden = false;
}

function setupFilm() {
  const player = $(".player");
  const video = $("video");
  const play = $("[data-play]");
  const sound = $("[data-sound]");
  const center = $(".center-play");
  const seek = $(".media-bar input");
  const expand = $(".expand");
  const desktop = matchMedia(
    "(min-width: 761px) and (hover: hover) and (prefers-reduced-motion: no-preference)",
  );

  function sync() {
    center.hidden = !video.paused;
    play.classList.toggle("active", !video.paused);
    play.setAttribute("aria-label", video.paused ? "Play video" : "Pause video");
    sound.classList.toggle("active", !video.muted);
    sound.setAttribute("aria-label", video.muted ? "Turn sound on" : "Mute video");
  }
  function metadata() {
    if (!Number.isFinite(video.duration)) return;
    seek.max = video.duration;
    seek.disabled = false;
  }
  function start() {
    video.play().catch(sync);
  }
  let started = false;
  function toggle() {
    started = true;
    if (video.paused) start();
    else video.pause();
  }
  function fallback() {
    $(".media-bar").hidden = center.hidden = true;
    video.controls = true;
    $("#transcript").classList.remove("sr");
  }
  if (video.error) return fallback();

  video.addEventListener("error", fallback);
  video.addEventListener("loadedmetadata", metadata);
  video.addEventListener("timeupdate", () => {
    seek.value = video.currentTime;
  });
  for (const event of ["play", "pause", "volumechange"]) video.addEventListener(event, sync);
  seek.oninput = () => {
    video.currentTime = Number(seek.value);
  };
  video.onclick = center.onclick = play.onclick = toggle;
  sound.onclick = () => {
    video.muted = !video.muted;
  };
  expand.hidden = !player.requestFullscreen && !video.webkitEnterFullscreen;
  expand.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (player.requestFullscreen) await player.requestFullscreen();
      else video.webkitEnterFullscreen();
    } catch {
      // If full screen is blocked, keep the inline controls usable.
      expand.hidden = true;
    }
  };
  document.addEventListener("fullscreenchange", () => {
    expand.setAttribute("aria-label", document.fullscreenElement ? "Exit full screen" : "Full screen");
  });

  // A single muted start on desktop. Never override a visitor's pause.
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) video.pause();
        else if (
          entry.intersectionRatio >= 0.45 &&
          desktop.matches &&
          !started &&
          !document.hidden &&
          !$("dialog").open &&
          video.muted
        ) {
          started = true;
          start();
        }
      },
      { threshold: [0, 0.45] },
    ).observe(video);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) video.pause();
  });
  video.controls = false;
  $(".media-bar").hidden = false;
  metadata();
  sync();
}

setupDownloads();
setupCarousel();
setupFilm();
