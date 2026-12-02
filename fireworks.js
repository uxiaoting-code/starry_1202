import { clamp, isMobile, prefersReducedMotion, randomBetween } from "./particle-utils.js";

const FIREWORK_COLORS = [
  [255, 92, 118],
  [255, 172, 64],
  [255, 225, 86],
  [91, 235, 141],
  [85, 224, 255],
  [104, 139, 255],
  [185, 115, 255],
  [255, 132, 209],
  [255, 205, 235],
];

function rgba(color, alpha) {
  return `rgba(${color[0]},${color[1]},${color[2]},${alpha})`;
}

export function createFireworks(container, options = {}) {
  if (!container) throw new Error("Fireworks container is required.");

  const mobile = isMobile();
  const reducedMotion = options.reducedMotion ?? prefersReducedMotion();
  const config = {
    maxParticles: mobile ? 2600 : 4200,
    maxDpr: mobile ? 1.5 : 2,
    primaryMin: mobile ? 64 : 90,
    primaryMax: mobile ? 100 : 140,
    secondaryMin: 18,
    secondaryMax: 32,
    secondaryChance: 0.15,
    starCount: mobile ? 90 : 150,
    ...options,
  };

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);
  const context = canvas.getContext("2d", { alpha: true, desynchronized: true });
  if (!context) throw new Error("Canvas 2D is unavailable.");

  let width = 1;
  let height = 1;
  let dpr = 1;
  let scale = 1;
  let active = false;
  let rafId = 0;
  let previousTime = 0;
  let ambientTime = 0;
  let launchCooldown = 0.4;
  let stars = [];
  const rockets = [];
  const particles = [];

  class Particle {
    constructor(x, y, color, angle, speed, isChild = false) {
      this.x = x;
      this.y = y;
      this.color = color;
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      this.maxLife = randomBetween(50, 100);
      this.life = this.maxLife;
      this.size = isChild ? randomBetween(0.7, 1.6) * scale : randomBetween(1.5, 3.1) * scale;
      this.friction = 0.96;
      this.isChild = isChild;
      this.flicker = Math.random() < 0.3;
      this.explodeOnDeath = !isChild && Math.random() < config.secondaryChance;
    }

    update(step) {
      this.vy += 0.08 * scale * step;
      this.x += this.vx * step;
      this.y += this.vy * step;
      this.vx *= Math.pow(this.friction, step);
      this.vy *= Math.pow(this.friction, step);
      this.life -= step;
      if (this.size > 0.2) this.size -= 0.02 * scale * step;
    }

    draw() {
      if (this.life <= 0) return;
      const lifeRatio = clamp(this.life / this.maxLife, 0, 1);
      let alpha = 255 * lifeRatio;
      if (this.flicker && Math.random() < 0.1) alpha = 50;
      const radius = Math.max(0.7, this.size);
      context.beginPath();
      context.fillStyle = rgba(this.color, alpha / 255);
      context.arc(this.x, this.y, radius, 0, Math.PI * 2);
      context.fill();
      if (radius > 1.2) {
        context.beginPath();
        context.fillStyle = `rgba(255,255,248,${(alpha / 255) * 0.82})`;
        context.arc(this.x, this.y, Math.max(0.55, radius * 0.42), 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  class Rocket {
    constructor(x, targetY, color) {
      this.x = x;
      this.y = height + 12 * scale;
      this.targetY = targetY;
      this.vy = randomBetween(-12, -9) * scale;
      this.color = color;
      this.speed = randomBetween(1.2, 2.4) * scale;
    }

    update(step) {
      this.y += this.vy * step;
      this.vy += 0.15 * scale * step;
      if (Math.random() < 0.5 * step && particles.length < config.maxParticles) {
        const angle = randomBetween(Math.PI / 2 - 0.34, Math.PI / 2 + 0.34);
        const trailColor = [255, Math.floor(randomBetween(155, 255)), 65];
        particles.push(new Particle(this.x, this.y, trailColor, angle, this.speed, true));
      }
    }

    draw() {
      context.beginPath();
      context.fillStyle = "rgba(255,244,196,0.95)";
      context.arc(this.x, this.y, 2.2 * scale, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.fillStyle = rgba(this.color, 0.85);
      context.arc(this.x, this.y, 1.1 * scale, 0, Math.PI * 2);
      context.fill();
    }

    exploded() {
      return this.y <= this.targetY || this.vy >= 0;
    }
  }

  function makeStars() {
    stars = Array.from({ length: config.starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: randomBetween(0.55, 1.85) * Math.min(1.35, scale),
      alpha: randomBetween(0.22, 0.8),
      phase: Math.random() * Math.PI * 2,
      drift: randomBetween(0.08, 0.24),
      warm: Math.random() < 0.24,
    }));
  }

  function drawStarField(time) {
    context.save();
    context.globalCompositeOperation = "lighter";
    stars.forEach((star) => {
      const twinkle = 0.58 + 0.42 * Math.sin(time * star.drift + star.phase);
      const alpha = star.alpha * twinkle;
      const x = (star.x + Math.sin(time * 0.08 + star.phase) * 1.4 + width) % width;
      const y = (star.y - time * 0.8 + height * 10) % height;
      context.beginPath();
      context.fillStyle = star.warm ? `rgba(255,232,181,${alpha})` : `rgba(216,207,255,${alpha})`;
      context.arc(x, y, star.size, 0, Math.PI * 2);
      context.fill();
      if (star.size > 1.35) {
        context.strokeStyle = `rgba(255,248,220,${alpha * 0.4})`;
        context.lineWidth = 0.7;
        context.beginPath();
        context.moveTo(x - star.size * 2.4, y);
        context.lineTo(x + star.size * 2.4, y);
        context.moveTo(x, y - star.size * 2.4);
        context.lineTo(x, y + star.size * 2.4);
        context.stroke();
      }
    });
    context.restore();
  }

  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, config.maxDpr);
    scale = clamp(Math.min(width, height) / 700, 0.64, 1.35);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeStars();
    renderStatic();
  }

  function shiftedColor(base) {
    return base.map((value) => clamp(value + Math.floor(randomBetween(-42, 42)), 0, 255));
  }

  function explode(x, y, baseColor, secondary = false) {
    if (particles.length >= config.maxParticles) return;
    const min = secondary ? config.secondaryMin : config.primaryMin;
    const max = secondary ? config.secondaryMax : config.primaryMax;
    const count = Math.floor(randomBetween(min, max + 1));
    const available = Math.max(0, config.maxParticles - particles.length);
    for (let index = 0; index < Math.min(count, available); index += 1) {
      const angle = Math.random() * Math.PI * 2;
      let speed = secondary ? randomBetween(1.2, 4.2) : randomBetween(3.1, 8.0);
      speed *= scale;
      const particle = new Particle(x, y, shiftedColor(baseColor), angle, speed, secondary);
      if (secondary) particle.explodeOnDeath = false;
      particles.push(particle);
    }
  }

  function launchRocket(x = randomBetween(width * 0.1, width * 0.9), targetY = randomBetween(height * 0.12, height * 0.46)) {
    const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
    rockets.push(new Rocket(x, targetY, color));
  }

  function triggerVolley() {
    if (reducedMotion) return;
    const amount = isMobile() ? 2 : 3;
    for (let index = 0; index < amount; index += 1) {
      const delay = index * randomBetween(120, 260);
      window.setTimeout(() => {
        if (active) launchRocket(randomBetween(width * 0.12, width * 0.88));
      }, delay);
    }
  }

  function update(step) {
    ambientTime += step / 60;
    launchCooldown -= step / 60;
    if (launchCooldown <= 0 && particles.length < config.maxParticles * 0.72) {
      launchRocket();
      launchCooldown = randomBetween(mobile ? 0.9 : 0.55, mobile ? 1.8 : 1.35);
    }

    for (let index = rockets.length - 1; index >= 0; index -= 1) {
      const rocket = rockets[index];
      rocket.update(step);
      if (rocket.exploded()) {
        explode(rocket.x, rocket.y, rocket.color);
        rockets.splice(index, 1);
      }
    }

    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.update(step);
      if (particle.life <= 0) {
        if (particle.explodeOnDeath) explode(particle.x, particle.y, particle.color, true);
        particles.splice(index, 1);
      }
    }
  }

  function draw() {
    context.save();
    context.globalCompositeOperation = "destination-out";
    context.fillStyle = "rgba(0,0,0,0.18)";
    context.fillRect(0, 0, width, height);
    context.restore();

    drawStarField(ambientTime);
    context.save();
    context.globalCompositeOperation = "lighter";
    rockets.forEach((rocket) => rocket.draw());
    particles.forEach((particle) => particle.draw());
    context.restore();
  }

  function renderStatic() {
    context.clearRect(0, 0, width, height);
    drawStarField(0);
    if (reducedMotion) {
      context.save();
      context.globalCompositeOperation = "lighter";
      for (let index = 0; index < 18; index += 1) {
        context.beginPath();
        context.fillStyle = `rgba(255,219,145,${randomBetween(0.25, 0.65)})`;
        context.arc(randomBetween(width * 0.15, width * 0.85), randomBetween(height * 0.12, height * 0.44), randomBetween(0.8, 1.8), 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }
  }

  function frame(now) {
    if (!active) return;
    const delta = Math.min(0.05, (now - previousTime) / 1000 || 0);
    previousTime = now;
    update(Math.min(2.6, delta * 60));
    draw();
    rafId = requestAnimationFrame(frame);
  }

  function setActive(nextActive) {
    const next = Boolean(nextActive);
    if (next === active) return;
    active = next;
    if (!active) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      rockets.length = 0;
      particles.length = 0;
      context.clearRect(0, 0, width, height);
      drawStarField(0);
      return;
    }
    previousTime = performance.now();
    launchCooldown = 0.25;
    if (!reducedMotion) {
      triggerVolley();
      rafId = requestAnimationFrame(frame);
    } else {
      renderStatic();
    }
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  function dispose() {
    setActive(false);
    resizeObserver.disconnect();
    canvas.remove();
  }

  return { setActive, triggerVolley, resize, dispose };
}
