import { createFireworks } from "./fireworks.js";
import { createFireworkTitle } from "./firework-title.js";
import { createPhotoGalleries } from "./photo-gallery.js";
import { createCakeParticles, createStarScene } from "./particles.js";
import { clamp, isMobile, prefersReducedMotion, randomBetween } from "./particle-utils.js";

const SECRET_CODE = atob("MTIwMg==");
const reduceMotion = prefersReducedMotion();
const card = document.querySelector("#card");
const scenes = Array.from(document.querySelectorAll(".scene"));
const nav = document.querySelector("#scene-nav");
const controls = document.querySelector("#story-controls");
const sceneCount = document.querySelector("#scene-count");
const prevButton = document.querySelector("#prev-scene");
const nextButton = document.querySelector("#next-scene");
const skipButton = document.querySelector("#skip-reveal");
const unlockForm = document.querySelector("#unlock-form");
const secretInput = document.querySelector("#secret");
const unlockMessage = document.querySelector("#unlock-message");
const musicToggle = document.querySelector("#music-toggle");
const musicNeeded = document.querySelector("#music-needed");
const webglNote = document.querySelector("#webgl-note");

let currentIndex = 0;
let unlocked = false;
let revealRun = 0;
let revealBusy = false;
let page7SoundPlayed = false;
let endingRevealTimer = 0;
let endingRevealRun = 0;
let endingRevealBusy = false;

let photoGalleries = null;
const fireworkTitles = new Map();

function createCoverSparks() {
  const layer = document.querySelector("#cover-sparks");
  if (!layer) return;
  for (let index = 0; index < 16; index += 1) {
    const spark = document.createElement("i");
    spark.className = "cover-spark";
    spark.style.setProperty("--x", `${4 + Math.random() * 92}%`);
    spark.style.setProperty("--y", `${10 + Math.random() * 76}%`);
    spark.style.setProperty("--spark-size", `${1.5 + Math.random() * 3.2}px`);
    spark.style.setProperty("--spark-duration", `${3.2 + Math.random() * 4.5}s`);
    spark.style.setProperty("--spark-delay", `${Math.random() * -7}s`);
    layer.appendChild(spark);
  }
}

function initializeVisualModules() {
  document.querySelectorAll("[data-firework-title]").forEach((element) => {
    const scene = element.closest(".scene");
    if (!scene) return;
    fireworkTitles.set(scene.id, createFireworkTitle(element, { reducedMotion: reduceMotion }));
  });
  photoGalleries = createPhotoGalleries();
  createCoverSparks();
}

const storyConfig = [
  { id: "unlock", nav: "暗号" },
  { id: "birthday", nav: "生日" },
  { id: "meeting", nav: "初见" },
  { id: "joy", nav: "开心" },
  { id: "health", nav: "健康" },
  { id: "exam", nav: "考研" },
  { id: "cute", nav: "Cute" },
  { id: "ending", nav: "续篇" },
];

function makePageStars() {
  const count = isMobile() ? 20 : 30;
  scenes.forEach((section) => {
    const layer = document.createElement("div");
    layer.className = "scene-stars";
    layer.setAttribute("aria-hidden", "true");
    for (let index = 0; index < count; index += 1) {
      const star = document.createElement("span");
      star.className = "page-star";
      star.style.setProperty("--x", `${randomBetween(1, 99).toFixed(2)}%`);
      star.style.setProperty("--y", `${randomBetween(1, 99).toFixed(2)}%`);
      star.style.setProperty("--size", `${randomBetween(0.7, 2.1).toFixed(2)}px`);
      star.style.setProperty("--alpha", randomBetween(0.22, 0.74).toFixed(2));
      star.style.setProperty("--pulse", `${randomBetween(2.8, 7).toFixed(2)}s`);
      star.style.setProperty("--delay", `${randomBetween(-6, 0).toFixed(2)}s`);
      if (index % 8 === 0) star.style.setProperty("--star-color", "#d7c9ff");
      else if (index % 11 === 0) star.style.setProperty("--star-color", "#bfe8ff");
      layer.appendChild(star);
    }
    section.prepend(layer);
  });
}

makePageStars();

function makeNav() {
  const fragment = document.createDocumentFragment();
  storyConfig.forEach((scene, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "nav-dot";
    button.dataset.index = String(index);
    button.setAttribute("aria-label", `前往${scene.nav}`);
    const label = document.createElement("span");
    label.textContent = scene.nav;
    button.appendChild(label);
    button.addEventListener("click", () => goToScene(index));
    fragment.appendChild(button);
  });
  nav.appendChild(fragment);
}

makeNav();

let sceneScrollFrame = 0;
let suppressSceneObserver = false;

function goToScene(index, behavior = reduceMotion ? "auto" : "smooth") {
  if (!unlocked || index < 0 || index >= scenes.length) return;
  const target = scenes[index].offsetTop;
  cancelAnimationFrame(sceneScrollFrame);
  const start = card.scrollTop;
  const distance = target - start;
  card.style.scrollSnapType = "none";
  suppressSceneObserver = true;

  const settle = () => {
    card.scrollTop = target;
    card.style.scrollSnapType = "";
    suppressSceneObserver = false;
    activateScene(index);
  };

  if (behavior === "auto" || reduceMotion || Math.abs(distance) < 2) {
    card.scrollTop = target;
    requestAnimationFrame(settle);
    return;
  }

  const duration = clamp(Math.abs(distance) * 0.48, 360, 720);
  const started = performance.now();
  const step = (now) => {
    const progress = clamp((now - started) / duration, 0, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    card.scrollTop = start + distance * eased;
    if (progress < 1) {
      sceneScrollFrame = requestAnimationFrame(step);
    } else {
      settle();
    }
  };
  sceneScrollFrame = requestAnimationFrame(step);
}

function updateNavigation(index) {
  nav.querySelectorAll(".nav-dot").forEach((dot, dotIndex) => {
    dot.classList.toggle("is-active", dotIndex === index);
    dot.setAttribute("aria-current", dotIndex === index ? "step" : "false");
  });
  sceneCount.textContent = `${String(index + 1).padStart(2, "0")} / ${String(scenes.length).padStart(2, "0")}`;
  prevButton.disabled = index <= 1;
  nextButton.hidden = index >= scenes.length - 1;
  skipButton.hidden = index === 0;
}

let starScene = null;
try {
  starScene = createStarScene(document.querySelector("#star-canvas"), { reducedMotion: reduceMotion });
} catch (error) {
  console.warn("Star WebGL fallback:", error);
  document.querySelector("#star-canvas").hidden = true;
  webglNote.hidden = false;
}

let cakeScene = null;
try {
  cakeScene = createCakeParticles(
    document.querySelector("#cake-canvas"),
    document.querySelector("#blow-candles"),
    { reducedMotion: reduceMotion },
  );
} catch (error) {
  console.warn("Cake particle fallback:", error);
  const cakeCanvas = document.querySelector("#cake-canvas");
  cakeCanvas.hidden = true;
}
/* Music and sound */
const CHORUS_START_SECONDS = 67;
const bgm = document.querySelector("#bgm");
bgm.loop = false;
bgm.volume = 0.24;

let musicMuted = false;
let audioContext = null;
let musicStarted = false;
let endingExperienceActive = false;
let endingExperienceToken = 0;

try {
  musicMuted = localStorage.getItem("starry-1202-muted") === "true";
} catch (error) {
  musicMuted = false;
}

function updateMusicButton() {
  const playing = musicStarted && !musicMuted && !bgm.paused;
  musicToggle.setAttribute("aria-pressed", String(playing));
  musicToggle.setAttribute("aria-label", playing ? "关闭背景音乐" : "打开背景音乐");
  musicToggle.textContent = musicMuted || !playing ? "🔇" : "🔊";
}

async function startMusic() {
  if (musicMuted) {
    updateMusicButton();
    return;
  }
  try {
    bgm.currentTime = 0;
    await bgm.play();
    musicStarted = true;
    musicNeeded.hidden = true;
    updateMusicButton();
  } catch (error) {
    musicNeeded.hidden = false;
    updateMusicButton();
  }
}

function resumeMusicIfNeeded() {
  if (!unlocked || musicMuted || document.hidden || !musicStarted || bgm.ended) return;
  if (!bgm.paused) return;
  bgm.play().then(() => {
    musicNeeded.hidden = true;
    updateMusicButton();
  }).catch(() => {
    musicNeeded.hidden = false;
    updateMusicButton();
  });
}

bgm.addEventListener("waiting", () => window.setTimeout(resumeMusicIfNeeded, 450));
bgm.addEventListener("stalled", () => window.setTimeout(resumeMusicIfNeeded, 650));
bgm.addEventListener("pause", () => window.setTimeout(resumeMusicIfNeeded, 180));
window.setInterval(resumeMusicIfNeeded, 2000);

function toggleMusic() {
  if (!musicMuted && musicStarted) {
    musicMuted = true;
    bgm.pause();
  } else {
    musicMuted = false;
    musicStarted = true;
    if (currentIndex === 7) bgm.currentTime = CHORUS_START_SECONDS;
    bgm.play().then(() => { musicNeeded.hidden = true; }).catch(() => { musicNeeded.hidden = false; });
  }
  try { localStorage.setItem("starry-1202-muted", String(musicMuted)); } catch (error) { /* no-op */ }
  updateMusicButton();
}

musicToggle.addEventListener("click", toggleMusic);
musicNeeded.addEventListener("click", () => {
  musicMuted = false;
  try { localStorage.setItem("starry-1202-muted", "false"); } catch (error) { /* no-op */ }
  if (currentIndex === 7) startEndingExperience(true);
  else startMusic();
});

function startEndingExperience(force = false) {
  if (!unlocked || currentIndex !== 7 || document.hidden) return;
  if (endingExperienceActive && !force) return;
  endingExperienceActive = true;
  const token = ++endingExperienceToken;
  let fireworksStarted = false;
  let fallbackTimer = 0;

  const beginFireworks = () => {
    if (fireworksStarted || token !== endingExperienceToken) return;
    fireworksStarted = true;
    clearTimeout(fallbackTimer);
    fireworks?.setActive(true);
  };

  try {
    bgm.currentTime = CHORUS_START_SECONDS;
  } catch (error) {
    beginFireworks();
  }

  if (musicMuted) {
    beginFireworks();
    updateMusicButton();
    return;
  }

  const onSeeked = () => beginFireworks();
  bgm.addEventListener("seeked", onSeeked, { once: true });
  bgm.play().then(() => {
    musicStarted = true;
    musicNeeded.hidden = true;
    updateMusicButton();
  }).catch(() => {
    musicNeeded.hidden = false;
    beginFireworks();
    updateMusicButton();
  });
  fallbackTimer = window.setTimeout(beginFireworks, 320);
}

function stopEndingExperience() {
  endingExperienceActive = false;
  endingExperienceToken += 1;
  fireworks?.setActive(false);
}
function ensureAudioContext() {
  if (!audioContext) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    audioContext = new Context();
  }
  if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
  return audioContext;
}

function playComicSound() {
  if (page7SoundPlayed) return;
  const context = ensureAudioContext();
  if (!context) return;
  page7SoundPlayed = true;
  const now = context.currentTime;
  const master = context.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.13, now + 0.02);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  master.connect(context.destination);

  const oscillator = context.createOscillator();
  oscillator.type = "sawtooth";
  oscillator.frequency.setValueAtTime(64, now);
  oscillator.frequency.exponentialRampToValueAtTime(38, now + 0.45);
  const lowpass = context.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 190;
  oscillator.connect(lowpass).connect(master);
  oscillator.start(now);
  oscillator.stop(now + 0.58);

  const length = Math.floor(context.sampleRate * 0.35);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
  const noise = context.createBufferSource();
  noise.buffer = buffer;
  const noiseGain = context.createGain();
  noiseGain.gain.setValueAtTime(0.05, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
  const noiseFilter = context.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 260;
  noise.connect(noiseFilter).connect(noiseGain).connect(context.destination);
  noise.start(now);
}
/* Reveal text */
function wrapCharacters(element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const fragmentFor = (text) => {
    const fragment = document.createDocumentFragment();
    Array.from(text.replace(/\s+/g, " ")).forEach((character) => {
      const span = document.createElement("span");
      span.className = character === " " ? "char space" : "char";
      span.textContent = character;
      fragment.appendChild(span);
    });
    return fragment;
  };
  nodes.forEach((node) => {
    const value = node.nodeValue || "";
    if (!value.trim()) {
      const spaces = value.replace(/\s+/g, " ");
      if (!spaces) return;
      node.parentNode.replaceChild(fragmentFor(spaces), node);
      return;
    }
    node.parentNode.replaceChild(fragmentFor(value), node);
  });
}

function prepareReveals() {
  document.querySelectorAll("[data-reveal]").forEach((element) => {
    if (!element.dataset.prepared) {
      wrapCharacters(element);
      element.dataset.prepared = "true";
    }
  });
}

prepareReveals();

function finishRevealForCurrent() {
  const section = scenes[currentIndex];
  if (!section) return;
  revealRun += 1;
  section.querySelectorAll(".char:not(.is-revealed)").forEach((character) => {
    character.style.transitionDelay = "0ms";
    character.classList.add("is-revealed");
  });
  fireworkTitles.get(section.id)?.finish();
  revealBusy = false;
  nextButton.disabled = false;
}

function revealScene(section) {
  if (!section || section.dataset.revealed === "true") {
    revealBusy = false;
    nextButton.disabled = false;
    return;
  }
  section.dataset.revealed = "true";
  const elements = Array.from(section.querySelectorAll("[data-reveal]"));
  if (!elements.length) return;
  const token = ++revealRun;
  revealBusy = true;
  nextButton.disabled = true;
  let totalDelay = 0;

  elements.forEach((element, elementIndex) => {
    const characters = Array.from(element.querySelectorAll(".char"));
    const isTitle = element.dataset.reveal === "title";
    const step = reduceMotion ? 0 : isTitle ? 180 : 58;
    const entranceDelay = reduceMotion ? 0 : totalDelay;
    characters.forEach((character, index) => {
      character.style.transitionDelay = `${entranceDelay + index * step}ms`;
      character.classList.add("is-revealed");
    });
    totalDelay += characters.length * step + (elementIndex === 0 ? 360 : 220);
  });

  const complete = () => {
    if (token !== revealRun) return;
    revealBusy = false;
    nextButton.disabled = false;
  };
  if (reduceMotion) complete();
  else window.setTimeout(complete, totalDelay + 450);
}

function finishRevealNow() {
  if (currentIndex === 7 && endingRevealBusy) {
    finishEndingRevealNow();
    return;
  }
  fireworkTitles.get(scenes[currentIndex]?.id)?.finish();
  if (!revealBusy) return;
  finishRevealForCurrent();
}

/* Ending horizontal scroll reveal */
const endingTitleMask = document.querySelector(".ending-title-mask");
const endingTitle = document.querySelector(".ending-title");
const endingScrollTitle = document.querySelector("#ending-scroll-title");

function prepareEndingTitle() {
  const fullText = endingScrollTitle.textContent.trim();
  endingScrollTitle.textContent = "";
  Array.from(fullText).forEach((character) => {
    const span = document.createElement("span");
    span.className = character === "." ? "ending-char is-dot" : "ending-char";
    span.textContent = character;
    endingScrollTitle.appendChild(span);
  });
}
prepareEndingTitle();

function stopEndingReveal(reset = true) {
  endingRevealRun += 1;
  clearTimeout(endingRevealTimer);
  endingRevealBusy = false;
  if (!reset) return;
  endingTitleMask.classList.remove("is-ready");
  endingTitle.classList.remove("is-drifting");
  endingScrollTitle.querySelectorAll(".ending-char").forEach((character) => {
    character.style.transitionDelay = "0ms";
    character.classList.remove("is-revealed");
  });
}

function finishEndingRevealNow() {
  endingRevealRun += 1;
  clearTimeout(endingRevealTimer);
  endingScrollTitle.querySelectorAll(".ending-char").forEach((character) => {
    character.style.transitionDelay = "0ms";
    character.classList.add("is-revealed");
  });
  endingTitleMask.classList.add("is-ready");
  endingTitle.classList.add("is-drifting");
  endingRevealBusy = false;
}

function startEndingReveal() {
  stopEndingReveal();
  const token = endingRevealRun;
  if (reduceMotion) {
    finishEndingRevealNow();
    return;
  }
  endingRevealBusy = true;
  const characters = Array.from(endingScrollTitle.querySelectorAll(".ending-char"));
  characters.forEach((character) => {
    character.style.transitionDelay = "0ms";
    character.classList.remove("is-revealed");
  });
  let index = 0;
  const revealNext = () => {
    if (token !== endingRevealRun) return;
    const character = characters[index];
    if (character) character.classList.add("is-revealed");
    index += 1;
    if (index < characters.length) {
      endingRevealTimer = window.setTimeout(revealNext, 105);
    } else {
      endingTitleMask.classList.add("is-ready");
      endingRevealTimer = window.setTimeout(() => {
        if (token !== endingRevealRun) return;
        endingTitle.classList.add("is-drifting");
        endingRevealBusy = false;
      }, 1100);
    }
  };
  endingRevealTimer = window.setTimeout(revealNext, 280);
}

/* Optional future voice files: add data-voice="audio/vo_02.mp3" to a scene. */
const activeVoices = new Map();
function playOptionalVoice(section) {
  const source = section.dataset.voice;
  if (!source || activeVoices.has(section.id)) return;
  const voice = new Audio(source);
  activeVoices.set(section.id, voice);
  if (!musicMuted) bgm.volume = 0.07;
  voice.addEventListener("ended", () => {
    if (!musicMuted) bgm.volume = 0.24;
  }, { once: true });
  voice.addEventListener("error", () => {
    if (!musicMuted) bgm.volume = 0.24;
  }, { once: true });
  voice.play().catch(() => {
    if (!musicMuted) bgm.volume = 0.24;
  });
}

/* Fireworks */
let fireworks = null;
try {
  fireworks = createFireworks(document.querySelector("#fireworks-layer"), { reducedMotion: reduceMotion });
} catch (error) {
  console.warn("Fireworks WebGL fallback:", error);
}

function syncWebglScenes() {
  const pageVisible = !document.hidden;
  const currentSceneId = scenes[currentIndex]?.id;
  starScene?.setActive(pageVisible && unlocked && currentIndex === 0);
  cakeScene?.setActive(pageVisible && unlocked && currentIndex === 1);
  fireworkTitles.forEach((controller, sceneId) => {
    controller.setActive(pageVisible && unlocked && sceneId === currentSceneId);
  });
  photoGalleries?.setActive(pageVisible && unlocked && currentIndex > 0 ? currentSceneId : null);
  if (pageVisible && unlocked && currentIndex === 7) startEndingExperience();
  else stopEndingExperience();
}

let activationToken = 0;
function activateScene(index) {
  if (index === currentIndex && scenes[index].classList.contains("is-visible")) {
    syncWebglScenes();
    return;
  }
  currentIndex = index;
  const token = ++activationToken;
  scenes.forEach((section, sectionIndex) => {
    const isCurrent = sectionIndex === index;
    section.classList.toggle("is-visible", isCurrent);
    section.inert = !isCurrent;
    section.setAttribute("aria-hidden", String(!isCurrent));
  });
  updateNavigation(index);
  controls.hidden = !unlocked || index === 0;
  nav.hidden = !unlocked;

  revealBusy = false;
  if (unlocked && index > 0) revealScene(scenes[index]);

  if (index === 7) startEndingReveal();
  else stopEndingReveal();
if (unlocked && index === 6 && !page7SoundPlayed) playComicSound();
  if (unlocked && index > 0) playOptionalVoice(scenes[index]);

  syncWebglScenes();
  if (token !== activationToken) return;
}

const sceneObserver = new IntersectionObserver((entries) => {
  if (!unlocked || suppressSceneObserver) return;
  let best = null;
  entries.forEach((entry) => {
    if (!best || entry.intersectionRatio > best.intersectionRatio) best = entry;
  });
  if (!best || best.intersectionRatio < 0.48) return;
  const index = scenes.indexOf(best.target);
  if (index >= 0) activateScene(index);
}, { root: card, threshold: [0.2, 0.48, 0.7, 1] });

scenes.forEach((section) => sceneObserver.observe(section));

/* Unlock sequence */

function showWrongSecret() {
  const field = document.querySelector(".secret-field");
  field.classList.remove("is-shaking");
  void field.offsetWidth;
  field.classList.add("is-shaking");
  unlockMessage.className = "unlock-message is-error";
  unlockMessage.textContent = "星星说，这个暗号不对。";
  secretInput.select();
  window.setTimeout(() => field.classList.remove("is-shaking"), 420);
}

function completeUnlock() {
  unlocked = true;
  document.body.dataset.unlocked = "true";
  document.body.classList.remove("is-locked");
  unlockMessage.className = "unlock-message is-success";
  unlockMessage.textContent = "找到你了。";
  secretInput.value = "";
  secretInput.disabled = true;
  unlockForm.querySelector("button").disabled = true;
  ensureAudioContext();
  startMusic();
  starScene?.morphHeart();
  nav.hidden = false;

  const delay = reduceMotion ? 300 : 1950;
  window.setTimeout(() => {
    goToScene(1, reduceMotion ? "auto" : "smooth");
  }, delay);
}

unlockForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (unlocked) return;
  const value = secretInput.value.replace(/\D/g, "");
  if (value.length !== 4) {
    showWrongSecret();
    return;
  }
  if (value === SECRET_CODE) {
    completeUnlock();
  } else {
    showWrongSecret();
  }
});

/* Navigation and visibility */
prevButton.addEventListener("click", () => goToScene(Math.max(1, currentIndex - 1)));
nextButton.addEventListener("click", () => goToScene(Math.min(scenes.length - 1, currentIndex + 1)));
skipButton.addEventListener("click", finishRevealNow);
document.querySelector("#replay-card").addEventListener("click", () => goToScene(0));
document.querySelector(".wordmark").addEventListener("click", (event) => {
  event.preventDefault();
  if (unlocked) goToScene(0);
});

document.addEventListener("keydown", (event) => {
  if (!unlocked || event.target instanceof HTMLInputElement) return;
  if (["ArrowDown", "PageDown", "ArrowRight"].includes(event.key)) {
    event.preventDefault();
    goToScene(Math.min(scenes.length - 1, currentIndex + 1));
  } else if (["ArrowUp", "PageUp", "ArrowLeft"].includes(event.key)) {
    event.preventDefault();
    goToScene(Math.max(1, currentIndex - 1));
  }
});

document.addEventListener("visibilitychange", () => {
  syncWebglScenes();
  if (!document.hidden) window.setTimeout(resumeMusicIfNeeded, 150);
});
window.addEventListener("beforeunload", () => {
  starScene?.dispose();
  cakeScene?.dispose();
  fireworks?.dispose();
  photoGalleries?.dispose();
  fireworkTitles.forEach((controller) => controller.dispose());
});

initializeVisualModules();
scenes.forEach((section, sectionIndex) => {
  if (sectionIndex > 0) {
    section.inert = true;
    section.setAttribute("aria-hidden", "true");
  }
});
updateNavigation(0);
starScene?.setActive(true);
updateMusicButton();
if (!musicMuted) musicNeeded.hidden = true;
