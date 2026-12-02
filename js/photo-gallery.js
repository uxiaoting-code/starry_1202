const SCENE_LABELS = {
  birthday: "生日回忆",
  meeting: "初次见面",
  joy: "天天开心",
  health: "身体健康",
  exam: "考研加油",
  cute: "Cute",
};

const SLOT_COUNTS = {
  birthday: 6,
  meeting: 2,
  joy: 4,
  health: 3,
  exam: 3,
  cute: 4,
};

export const PHOTO_SLOTS = Object.fromEntries(
  Object.entries(SLOT_COUNTS).map(([sceneId, count]) => [
    sceneId,
    Array.from({ length: count }, (_, index) => ({
      sceneId,
      index,
      src: `images/${sceneId}-${String(index + 1).padStart(2, "0")}.webp`,
      alt: `${SCENE_LABELS[sceneId]}图片 ${index + 1}`,
    })),
  ]),
);

export function createPhotoGalleries() {
  const dialog = document.querySelector("#photo-lightbox");
  const dialogImage = document.querySelector("#lightbox-image");
  const dialogPlaceholder = document.querySelector("#lightbox-placeholder");
  const dialogCaption = document.querySelector("#lightbox-caption");
  const closeButton = document.querySelector("#lightbox-close");
  const previousButton = document.querySelector("#lightbox-prev");
  const nextButton = document.querySelector("#lightbox-next");
  const galleries = new Map();
  const timers = new Map();
  let activeSceneId = null;
  let currentSceneId = null;
  let currentIndex = 0;
  let lastTrigger = null;

  const sparkPositions = [
    [7, 11], [18, 4], [34, 8], [52, 3], [70, 8], [88, 5], [95, 18],
    [96, 42], [93, 68], [97, 88], [82, 95], [62, 91], [42, 96], [22, 92],
    [5, 88], [3, 66], [4, 42], [8, 25],
  ];

  function createSpark() {
    const spark = document.createElement("i");
    const position = sparkPositions[Math.floor(Math.random() * sparkPositions.length)];
    spark.className = "frame-spark";
    spark.style.left = `${position[0]}%`;
    spark.style.top = `${position[1]}%`;
    spark.style.setProperty("--spark-delay", `${Math.random() * -4}s`);
    spark.style.setProperty("--spark-duration", `${2.4 + Math.random() * 2.8}s`);
    spark.style.setProperty("--spark-size", `${2 + Math.random() * 2.4}px`);
    return spark;
  }

  function makeCard(sceneId, item) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "photo-card";
    button.dataset.scene = sceneId;
    button.dataset.index = String(item.index);
    button.style.setProperty("--photo-index", String(item.index));
    button.setAttribute("aria-label", `查看${item.alt}`);
    const float = document.createElement("span");
    float.className = "photo-float";
    const frame = document.createElement("span");
    frame.className = "star-frame";
    const img = document.createElement("img");
    img.alt = item.alt;
    img.loading = "lazy";
    img.decoding = "async";
    img.fetchPriority = "low";
    const fallback = document.createElement("span");
    fallback.className = "photo-placeholder";
    fallback.innerHTML = `<b>✦</b><span>${item.alt}</span><small>等待放入图片</small>`;
    img.addEventListener("error", () => {
      img.hidden = true;
      fallback.hidden = false;
      button.classList.add("is-missing");
      button.disabled = true;
      button.setAttribute("aria-label", `${item.alt}尚未放入`);
    }, { once: true });
    img.addEventListener("load", () => {
      fallback.hidden = true;
      button.classList.remove("is-missing");
      const aspect = img.naturalWidth / img.naturalHeight;
      button.style.setProperty("--photo-aspect", aspect.toFixed(6));
      button.dataset.orientation = aspect > 1.08 ? "landscape" : aspect < 0.92 ? "portrait" : "square";
    }, { once: true });
    fallback.hidden = false;
    frame.append(img, fallback);
    img.src = item.src;
    if (img.complete && img.naturalWidth === 0) {
      img.dispatchEvent(new Event("error"));
    }
    for (let index = 0; index < 6; index += 1) frame.appendChild(createSpark());
    float.appendChild(frame);
    button.appendChild(float);
    button.addEventListener("click", () => openLightbox(sceneId, item.index, button));
    return button;
  }

  function updateLightbox() {
    const items = PHOTO_SLOTS[currentSceneId] || [];
    const item = items[currentIndex];
    if (!item) return;
    const card = galleries.get(currentSceneId)?.items[currentIndex];
    const imageAvailable = card && !card.classList.contains("is-missing");
    dialogImage.hidden = !imageAvailable;
    dialogPlaceholder.hidden = imageAvailable;
    if (imageAvailable) {
      dialogImage.src = item.src;
      dialogImage.alt = item.alt;
    } else {
      dialogImage.removeAttribute("src");
      dialogImage.alt = "";
    }
    dialogCaption.textContent = `${String(currentIndex + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")} · ${item.alt}`;
    previousButton.disabled = currentIndex <= 0;
    nextButton.disabled = currentIndex >= items.length - 1;
  }

  function openLightbox(sceneId, index, trigger) {
    currentSceneId = sceneId;
    currentIndex = index;
    lastTrigger = trigger;
    updateLightbox();
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    closeButton.focus();
  }

  function closeLightbox() {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
    if (lastTrigger) lastTrigger.focus();
  }

  function moveLightbox(direction) {
    const items = PHOTO_SLOTS[currentSceneId] || [];
    currentIndex = Math.max(0, Math.min(items.length - 1, currentIndex + direction));
    updateLightbox();
  }

  closeButton.addEventListener("click", closeLightbox);
  previousButton.addEventListener("click", () => moveLightbox(-1));
  nextButton.addEventListener("click", () => moveLightbox(1));
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeLightbox();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveLightbox(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      moveLightbox(1);
    }
  });

  document.querySelectorAll(".photo-collage[data-gallery]").forEach((container) => {
    const sceneId = container.dataset.gallery;
    const items = PHOTO_SLOTS[sceneId] || [];
    const cards = items.map((item) => makeCard(sceneId, item));
    container.classList.add(`photo-collage--${items.length}`);
    container.style.setProperty("--photo-count", String(items.length));
    cards.forEach((card) => container.appendChild(card));
    galleries.set(sceneId, { container, items: cards });
  });

  function clearTimers(sceneId) {
    (timers.get(sceneId) || []).forEach((timer) => clearTimeout(timer));
    timers.set(sceneId, []);
  }

  function reveal(sceneId) {
    const gallery = galleries.get(sceneId);
    if (!gallery) return;
    clearTimers(sceneId);
    gallery.items.forEach((card) => card.classList.remove("is-revealed"));
    const nextTimers = gallery.items.map((card, index) => window.setTimeout(() => {
      card.classList.add("is-revealed");
    }, 180 + index * 120));
    timers.set(sceneId, nextTimers);
  }

  function setActive(sceneId) {
    if (sceneId === activeSceneId) return;
    activeSceneId = sceneId;
    galleries.forEach((gallery, id) => {
      if (id !== sceneId) {
        clearTimers(id);
        gallery.container.classList.remove("is-active");
      } else {
        gallery.container.classList.add("is-active");
        reveal(id);
      }
    });
  }

  return {
    setActive,
    reveal,
    openLightbox,
    dispose() {
      timers.forEach((sceneTimers) => sceneTimers.forEach((timer) => clearTimeout(timer)));
    },
  };
}
