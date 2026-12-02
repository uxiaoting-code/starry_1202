import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { clamp, isMobile, randomBetween, resizeRenderer } from "./particle-utils.js";
class StarScene {
  constructor(canvas, options = {}) {
    this.reducedMotion = options.reducedMotion ?? false;
    this.canvas = canvas;
    this.active = false;
    this.rafId = 0;
    this.lastTime = 0;
    this.time = 0;
    this.morph = 0;
    this.morphing = false;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 50);
    this.camera.position.z = 8;
    this.points = null;
    this.basePositions = null;
    this.heartPositions = null;
    this.pixelRatio = 1;
    this.createStars();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement);
    this.resize();
  }

  createStars() {
    const count = isMobile() ? 1600 : 3600;
    const positions = new Float32Array(count * 3);
    const target = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let index = 0; index < count; index += 1) {
      const angle = randomBetween(0, Math.PI * 2);
      const radius = randomBetween(0, Math.PI);
      const distance = randomBetween(3.5, 11);
      positions[index * 3] = Math.sin(radius) * Math.cos(angle) * distance;
      positions[index * 3 + 1] = Math.cos(radius) * distance * 0.8;
      positions[index * 3 + 2] = randomBetween(-9, 2);
      sizes[index] = randomBetween(1.1, 4.3);
      phases[index] = randomBetween(0, Math.PI * 2);
      const heartT = randomBetween(0, Math.PI * 2);
      const fill = Math.sqrt(randomBetween(0.15, 1));
      target[index * 3] = 0.23 * 16 * Math.pow(Math.sin(heartT), 3) * fill + randomBetween(-0.025, 0.025);
      target[index * 3 + 1] = 0.2 * (13 * Math.cos(heartT) - 5 * Math.cos(2 * heartT) - 2 * Math.cos(3 * heartT) - Math.cos(4 * heartT)) * fill;
      target[index * 3 + 2] = randomBetween(-0.65, 0.65);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions.slice(), 3));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.16 + aPhase) * 0.032;
          p.y += cos(uTime * 0.13 + aPhase * 1.4) * 0.038;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = aSize * uPixelRatio * (17.0 / max(1.0, -mvPosition.z));
          vAlpha = 0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * 1.15 + aPhase * 3.0));
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = distance(gl_PointCoord, vec2(0.5));
          if (d > 0.5) discard;
          float glow = smoothstep(0.5, 0.0, d);
          vec3 color = mix(vec3(0.73, 0.67, 1.0), vec3(1.0, 0.93, 0.73), 0.48);
          gl_FragColor = vec4(color, glow * vAlpha);
        }
      `,
    });
    this.points = new THREE.Points(geometry, this.material);
    this.scene.add(this.points);
    this.basePositions = positions;
    this.heartPositions = target;
  }

  resize() {
    const parent = this.canvas.parentElement;
    const result = resizeRenderer(this.renderer, this.camera, parent, isMobile() ? 1.5 : 2);
    this.pixelRatio = result.pixelRatio;
    this.material.uniforms.uPixelRatio.value = result.pixelRatio;
    this.render();
  }

  morphHeart() {
    if (this.morphing) return;
    this.morphing = true;
    this.morph = 0;
    if (this.reducedMotion) this.render();
    else this.start();
  }

  setActive(active) {
    this.active = Boolean(active);
    if (!this.active) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      return;
    }
    this.lastTime = performance.now();
    if (!this.rafId) this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  start() { this.setActive(true); }

  update(delta) {
    this.time += delta;
    this.material.uniforms.uTime.value = this.time;
    if (this.morphing && this.morph < 1) {
      this.morph = Math.min(1, this.morph + delta / 1.75);
      const eased = this.morph * this.morph * (3 - 2 * this.morph);
      const position = this.points.geometry.attributes.position.array;
      for (let index = 0; index < position.length; index += 1) {
        const start = this.basePositions[index];
        const target = this.heartPositions[index];
        position[index] = start + (target - start) * eased;
      }
      this.points.geometry.attributes.position.needsUpdate = true;
    }
    if (this.morphing) this.points.rotation.y = Math.sin(this.time * 0.7) * 0.11;
  }

  loop(now) {
    if (!this.active) return;
    const delta = Math.min(0.05, (now - this.lastTime) / 1000 || 0);
    this.lastTime = now;
    this.update(delta);
    this.render();
    this.rafId = requestAnimationFrame((nextNow) => this.loop(nextNow));
  }

  render() { this.renderer.render(this.scene, this.camera); }

  dispose() {
    this.setActive(false);
    this.resizeObserver.disconnect();
    this.points.geometry.dispose();
    this.material.dispose();
    this.renderer.dispose();
  }
}
export function createStarScene(canvas, options = {}) {
  return new StarScene(canvas, options);
}

export function createCakeParticles(canvas, button, options = {}) {
  return new CakeParticleScene(canvas, button, options);
}

class CakeParticleScene {
  constructor(canvas, button, options = {}) {
    this.canvas = canvas;
    this.button = button;
    this.context = canvas.getContext("2d", { alpha: true });
    this.reducedMotion = options.reducedMotion ?? false;
    this.active = false;
    this.rafId = 0;
    this.lastTime = 0;
    this.time = 0;
    this.startedAt = 0;
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.cakeParticles = [];
    this.flameGroups = [];
    this.bursts = [];
    this.extinguished = 0;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement);
    this.button.addEventListener("click", () => this.extinguishNext());
    this.resize();
  }

  pickColor(index) {
    const colors = [
      [255, 219, 126],
      [255, 244, 215],
      [205, 180, 255],
      [159, 121, 255],
    ];
    return colors[index % colors.length];
  }

  addParticle(x, y, kind = "cake", colorIndex = 0) {
    const color = this.pickColor(colorIndex);
    this.cakeParticles.push({
      baseX: x,
      baseY: y,
      x: x + randomBetween(-50, 50),
      y: y + randomBetween(-40, 40),
      phase: randomBetween(0, Math.PI * 2),
      size: randomBetween(1.1, 2.6),
      color,
      kind,
    });
  }

  buildCake() {
    this.cakeParticles = [];
    this.flameGroups = [];
    const width = this.width;
    const height = this.height;
    const cx = width / 2;
    const scale = Math.min(width / 360, height / 300);
    const lowerY = height * 0.63;
    const lowerWidth = Math.min(width * 0.8, 290 * scale);
    const lowerHeight = Math.min(height * 0.27, 115 * scale);
    const upperY = height * 0.48;
    const upperWidth = lowerWidth * 0.62;
    const upperHeight = lowerHeight * 0.55;

    for (let index = 0; index < 470; index += 1) {
      const angle = randomBetween(0, Math.PI * 2);
      const radius = Math.sqrt(Math.random());
      const x = cx + Math.cos(angle) * radius * lowerWidth * 0.5;
      const y = lowerY + Math.sin(angle) * radius * lowerHeight * 0.5;
      this.addParticle(x, y, "cake", index % 7 === 0 ? 1 : 3);
    }
    for (let index = 0; index < 250; index += 1) {
      const angle = randomBetween(0, Math.PI * 2);
      const radius = Math.sqrt(Math.random());
      const x = cx + Math.cos(angle) * radius * upperWidth * 0.5;
      const y = upperY + Math.sin(angle) * radius * upperHeight * 0.48;
      this.addParticle(x, y, "cake", index % 4 === 0 ? 0 : 3);
    }

    for (let index = 0; index < 110; index += 1) {
      const angle = (index / 110) * Math.PI * 2;
      const wav = Math.sin(angle * 7) * lowerHeight * 0.035;
      this.addParticle(cx + Math.cos(angle) * lowerWidth * 0.51, lowerY + Math.sin(angle) * lowerHeight * 0.48 + wav, "icing", 1);
    }
    for (let index = 0; index < 80; index += 1) {
      const angle = (index / 80) * Math.PI * 2;
      this.addParticle(cx + Math.cos(angle) * upperWidth * 0.52, upperY - upperHeight * 0.52 + Math.sin(angle) * upperHeight * 0.13, "icing", 1);
    }

    const candleXs = [-0.17, 0, 0.17];
    candleXs.forEach((offset, candleIndex) => {
      const candleX = cx + offset * upperWidth;
      const candleTop = height * 0.2;
      const candleBottom = upperY - upperHeight * 0.48;
      for (let index = 0; index < 28; index += 1) {
        this.addParticle(candleX + randomBetween(-1.2, 1.2), randomBetween(candleTop, candleBottom), "candle", 1);
      }
      const flame = [];
      for (let index = 0; index < 38; index += 1) {
        const angle = randomBetween(0, Math.PI * 2);
        const radius = Math.sqrt(Math.random()) * 8 * scale;
        flame.push({
          baseX: candleX + Math.cos(angle) * radius,
          baseY: candleTop - 7 * scale + Math.sin(angle) * radius * 1.45,
          phase: randomBetween(0, Math.PI * 2),
          size: randomBetween(1.3, 2.7),
          color: index % 4 === 0 ? [255, 249, 225] : [255, 177, 70],
        });
      }
      this.flameGroups.push({ candleIndex, particles: flame, extinguishedAt: -1 });
    });

    for (let index = 0; index < 26; index += 1) {
      const angle = randomBetween(0, Math.PI * 2);
      this.addParticle(cx + Math.cos(angle) * lowerWidth * 0.55, lowerY + Math.sin(angle) * lowerHeight * 0.6, "star", index);
    }

    this.updateButton();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, isMobile() ? 1.5 : 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.context.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.buildCake();
    this.render(performance.now());
  }

  updateButton() {
    if (!this.button) return;
    if (this.extinguished >= 3) {
      this.button.classList.add("is-done");
      this.button.disabled = true;
      this.button.innerHTML = '<span aria-hidden="true">✦</span> 愿望已经替你收好啦';
    } else {
      this.button.classList.remove("is-done");
      this.button.disabled = false;
      this.button.innerHTML = `<span aria-hidden="true">✦</span> 点这里吹蜡烛许愿 · 还剩 ${3 - this.extinguished} 根`;
    }
  }

  extinguishNext() {
    const group = this.flameGroups.find((item) => item.extinguishedAt < 0);
    if (!group) return;
    group.extinguishedAt = this.time;
    this.extinguished += 1;
    for (let index = 0; index < 80; index += 1) {
      const angle = randomBetween(0, Math.PI * 2);
      const speed = randomBetween(0.7, 2.6);
      this.bursts.push({
        x: this.width / 2,
        y: this.height * 0.2,
        vx: Math.cos(angle) * speed,
        vy: randomBetween(-2.7, -0.7),
        age: 0,
        life: randomBetween(1.2, 2.2),
        color: this.pickColor(index),
        size: randomBetween(1.1, 2.4),
      });
    }
    this.updateButton();
    this.render(performance.now());
  }

  setActive(active) {
    const next = Boolean(active);
    if (next === this.active) return;
    this.active = next;
    if (!next) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      return;
    }
    this.startedAt = performance.now();
    this.lastTime = performance.now();
    if (this.reducedMotion) {
      this.render(this.lastTime);
    } else {
      this.rafId = requestAnimationFrame((now) => this.loop(now));
    }
  }

  loop(now) {
    if (!this.active) return;
    const delta = Math.min(0.05, (now - this.lastTime) / 1000 || 0);
    this.lastTime = now;
    this.time += delta;
    this.render(now);
    this.rafId = requestAnimationFrame((nextNow) => this.loop(nextNow));
  }

  render(now) {
    const ctx = this.context;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = "lighter";
    const formProgress = this.reducedMotion ? 1 : clamp((now - this.startedAt) / 1100, 0, 1);
    const eased = 1 - Math.pow(1 - formProgress, 3);

    this.cakeParticles.forEach((particle) => {
      const x = particle.x + (particle.baseX - particle.x) * eased + Math.sin(this.time * 0.9 + particle.phase) * 0.45;
      const y = particle.y + (particle.baseY - particle.y) * eased + Math.cos(this.time * 0.8 + particle.phase) * 0.5;
      const shimmer = 0.64 + 0.36 * Math.sin(this.time * 2.2 + particle.phase);
      ctx.fillStyle = `rgba(${particle.color[0]},${particle.color[1]},${particle.color[2]},${shimmer})`;
      ctx.fillRect(x, y, particle.size, particle.size);
      if (particle.kind === "star") {
        ctx.fillStyle = "rgba(255,246,211,0.72)";
        ctx.fillRect(x - particle.size * 2, y - 0.35, particle.size * 5, 0.7);
        ctx.fillRect(x - 0.35, y - particle.size * 2, 0.7, particle.size * 5);
      }
    });

    this.flameGroups.forEach((group) => {
      const extinguishProgress = group.extinguishedAt < 0 ? 0 : clamp((this.time - group.extinguishedAt) / 0.55, 0, 1);
      const opacity = 1 - extinguishProgress;
      if (opacity <= 0) return;
      group.particles.forEach((particle) => {
        const x = particle.baseX + Math.sin(this.time * 7 + particle.phase) * 2.2;
        const y = particle.baseY + Math.cos(this.time * 8 + particle.phase) * 2.4 - extinguishProgress * 10;
        ctx.fillStyle = `rgba(${particle.color[0]},${particle.color[1]},${particle.color[2]},${opacity})`;
        ctx.fillRect(x, y, particle.size, particle.size * 1.7);
      });
    });

    for (let index = this.bursts.length - 1; index >= 0; index -= 1) {
      const burst = this.bursts[index];
      burst.age += 1 / 60;
      burst.vy += 0.045;
      burst.x += burst.vx;
      burst.y += burst.vy;
      const alpha = Math.max(0, 1 - burst.age / burst.life);
      ctx.fillStyle = `rgba(${burst.color[0]},${burst.color[1]},${burst.color[2]},${alpha})`;
      ctx.fillRect(burst.x, burst.y, burst.size, burst.size);
      if (burst.age >= burst.life) this.bursts.splice(index, 1);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  dispose() {
    this.setActive(false);
    this.resizeObserver.disconnect();
  }
}
