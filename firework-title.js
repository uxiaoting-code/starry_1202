import { clamp, isMobile, prefersReducedMotion, randomBetween } from "./particle-utils.js";

const GOLD = [255, 211, 112];
const WARM = [255, 247, 222];
const LAVENDER = [213, 193, 255];

export function createFireworkTitle(element, options = {}) {
  if (!element) throw new Error("Firework title element is required.");

  const lines = (element.dataset.titleLines || element.textContent || "")
    .split("|")
    .map((line) => line.trim())
    .filter(Boolean);
  const source = element.querySelector(".title-source");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: true });
  canvas.className = "firework-title-canvas";
  canvas.setAttribute("aria-hidden", "true");
  element.classList.add("is-particle-title");
  element.appendChild(canvas);

  const reducedMotion = options.reducedMotion ?? prefersReducedMotion();
  const mobile = isMobile();
  const maxParticlesPerChar = options.maxParticlesPerChar ?? (mobile ? 105 : 185);
  const revealGap = options.revealGap ?? 160;
  let active = false;
  let rafId = 0;
  let lastDraw = 0;
  let startedAt = 0;
  let forceComplete = false;
  let characterGroups = [];
  let width = 1;
  let height = 1;
  let dpr = 1;

  if (!context || reducedMotion) {
    element.classList.add("is-reduced");
    canvas.remove();
    return {
      setActive() {},
      resize() {},
      replay() {},
      finish() {},
      dispose() {},
    };
  }

  function chooseColor(index) {
    const roll = (index * 37.17 + Math.random() * 100) % 100;
    if (roll < 63) return GOLD;
    if (roll < 87) return WARM;
    return LAVENDER;
  }

  function sampleCharacter(character, font, fontSize, maskWidth, maskHeight) {
    const mask = document.createElement("canvas");
    mask.width = Math.max(1, Math.ceil(maskWidth));
    mask.height = Math.max(1, Math.ceil(maskHeight));
    const maskContext = mask.getContext("2d", { willReadFrequently: true });
    maskContext.font = font;
    maskContext.textAlign = "left";
    maskContext.textBaseline = "middle";
    maskContext.fillStyle = "#fff";
    maskContext.fillText(character, 4, mask.height / 2);
    const pixels = maskContext.getImageData(0, 0, mask.width, mask.height).data;
    const step = mobile ? 3 : 4;
    const points = [];
    for (let y = 2; y < mask.height - 2; y += step) {
      for (let x = 2; x < mask.width - 2; x += step) {
        const alpha = pixels[(y * mask.width + x) * 4 + 3];
        if (alpha > 120 && Math.random() > 0.12) points.push({ x, y });
      }
    }
    if (points.length > maxParticlesPerChar) {
      const stride = points.length / maxParticlesPerChar;
      const reduced = [];
      for (let index = 0; index < maxParticlesPerChar; index += 1) {
        reduced.push(points[Math.floor(index * stride)]);
      }
      return reduced;
    }
    return points;
  }

  function buildCharacters() {
    const style = getComputedStyle(element);
    const fontSize = parseFloat(style.fontSize) || 64;
    const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.18;
    const letterSpacing = parseFloat(style.letterSpacing) || 0;
    const font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
    const sourceRect = source.getBoundingClientRect();
    width = Math.max(1, element.clientWidth);
    height = Math.max(1, sourceRect.height || lineHeight * lines.length);
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.font = font;
    context.textBaseline = "middle";

    const totalTextHeight = lines.length * lineHeight;
    const firstLineCenter = (height - totalTextHeight) / 2 + lineHeight / 2;
    const groups = [];
    let characterIndex = 0;

    lines.forEach((line, lineIndex) => {
      const characters = Array.from(line);
      const widths = characters.map((character) => context.measureText(character).width);
      const lineWidth = widths.reduce((sum, value) => sum + value, 0) + letterSpacing * Math.max(0, characters.length - 1);
      let cursorX = (width - lineWidth) / 2;
      const centerY = firstLineCenter + lineIndex * lineHeight;

      characters.forEach((character, indexInLine) => {
        const charWidth = widths[indexInLine];
        const maskWidth = charWidth + 10;
        const maskHeight = fontSize * 1.5;
        const points = sampleCharacter(character, font, fontSize, maskWidth, maskHeight);
        const groupIndex = characterIndex;
        const particles = points.map((point, pointIndex) => {
          const targetX = cursorX + point.x - 4 + randomBetween(-0.55, 0.55);
          const targetY = centerY + point.y - maskHeight / 2 + randomBetween(-0.55, 0.55);
          const angle = randomBetween(0, Math.PI * 2);
          const radius = randomBetween(mobile ? 24 : 38, mobile ? 88 : 145);
          return {
            targetX,
            targetY,
            startX: targetX + Math.cos(angle) * radius,
            startY: targetY + Math.sin(angle) * radius,
            color: chooseColor(characterIndex * 1000 + pointIndex),
            size: randomBetween(mobile ? 1.2 : 1.4, mobile ? 2.25 : 2.7),
            phase: randomBetween(0, Math.PI * 2),
            brightness: randomBetween(0.65, 1),
          };
        });
        groups.push({
          index: groupIndex,
          centerX: cursorX + charWidth / 2,
          centerY,
          particles,
          startOffset: groupIndex * revealGap,
        });
        cursorX += charWidth + letterSpacing;
        characterIndex += 1;
      });
    });

    characterGroups = groups;
  }

  function draw(now) {
    if (!active) return;
    if (now - lastDraw < 31) {
      rafId = requestAnimationFrame(draw);
      return;
    }
    lastDraw = now;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = "lighter";
    const elapsed = forceComplete ? 100000 : now - startedAt;
    const allFormedAt = (characterGroups.length - 1) * revealGap + 780;
    const globalWobble = elapsed > allFormedAt;

    characterGroups.forEach((group) => {
      const localTime = elapsed - group.startOffset;
      if (localTime < 0) return;
      const progress = forceComplete ? 1 : clamp(localTime / 720, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const wobbleAngle = globalWobble && !forceComplete
        ? Math.sin(now * 0.0021 + group.index * 0.7) * (Math.PI / 180) * 1.2
        : 0;
      const wobbleY = globalWobble && !forceComplete ? Math.sin(now * 0.0017 + group.index * 0.48) * 1.2 : 0;
      const cos = Math.cos(wobbleAngle);
      const sin = Math.sin(wobbleAngle);

      group.particles.forEach((particle) => {
        let x = particle.startX + (particle.targetX - particle.startX) * eased;
        let y = particle.startY + (particle.targetY - particle.startY) * eased + wobbleY;
        if (wobbleAngle) {
          const dx = x - group.centerX;
          const dy = y - group.centerY;
          x = group.centerX + dx * cos - dy * sin;
          y = group.centerY + dx * sin + dy * cos + wobbleY;
        }
        const shimmer = 0.7 + Math.sin(now * 0.004 + particle.phase) * 0.3;
        const revealAlpha = forceComplete ? 1 : clamp(localTime / 180, 0, 1);
        const alpha = particle.brightness * shimmer * revealAlpha;
        context.fillStyle = `rgba(${particle.color[0]},${particle.color[1]},${particle.color[2]},${alpha})`;
        const size = particle.size * (progress < 1 ? 1.25 - progress * 0.25 : 1);
        context.fillStyle = `rgba(${particle.color[0]},${particle.color[1]},${particle.color[2]},${alpha * 0.16})`;
        context.fillRect(x - size * 1.4, y - size * 1.4, size * 2.8, size * 2.8);
        context.fillStyle = `rgba(${particle.color[0]},${particle.color[1]},${particle.color[2]},${alpha})`;
        context.fillRect(x - size / 2, y - size / 2, size, size);
        if ((particle.phase * 100) % 11 < 0.8 && progress > 0.7) {
          context.fillStyle = `rgba(255,248,220,${alpha * 0.48})`;
          context.fillRect(x - size * 2.1, y - 0.45, size * 4.2, 0.9);
          context.fillRect(x - 0.45, y - size * 2.1, 0.9, size * 4.2);
        }
      });
    });
    context.globalCompositeOperation = "source-over";
    rafId = requestAnimationFrame(draw);
  }

  function replay() {
    if (reducedMotion) return;
    cancelAnimationFrame(rafId);
    forceComplete = false;
    startedAt = performance.now();
    lastDraw = 0;
    if (active) rafId = requestAnimationFrame(draw);
  }

  function setActive(nextActive) {
    const next = Boolean(nextActive);
    if (next === active) return;
    active = next;
    if (!active) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      return;
    }
    replay();
  }

  function finish() {
    forceComplete = true;
    lastDraw = 0;
    if (active) {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(draw);
    }
  }

  function resize() {
    const wasActive = active;
    const shouldComplete = forceComplete;
    cancelAnimationFrame(rafId);
    buildCharacters();
    if (wasActive) {
      active = false;
      setActive(true);
      if (shouldComplete) finish();
    }
  }

  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, 140);
  };
  window.addEventListener("resize", onResize);
  buildCharacters();

  return {
    setActive,
    resize,
    replay,
    finish,
    dispose() {
      active = false;
      cancelAnimationFrame(rafId);
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      canvas.remove();
    },
  };
}
