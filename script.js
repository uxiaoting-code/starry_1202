import * as THREE from "./vendor/three.module.min.js";
import { createFireworks } from "./fireworks.js";
import { createFireworkTitle } from "./firework-title.js";
import { createPhotoGalleries } from "./photo-gallery.js";
import {
  clamp,
  createGlowTexture,
  easeOutCubic,
  isMobile,
  prefersReducedMotion,
  randomBetween,
  resizeRenderer,
} from "./particle-utils.js";

const SECRET_HASH = "da26b77becf8bcc17aa4e59a0205d8910373e5a25e0d7993fd5b2856c21ecdbb";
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

class StarScene {
  constructor(canvas) {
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
    if (reduceMotion) this.render();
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

let starScene = null;
try {
  starScene = new StarScene(document.querySelector("#star-canvas"));
} catch (error) {
  console.warn("Star WebGL fallback:", error);
  document.querySelector("#star-canvas").hidden = true;
  webglNote.hidden = false;
}
class CakeScene {
  constructor(canvas, button) {
    this.canvas = canvas;
    this.button = button;
    this.active = false;
    this.rafId = 0;
    this.lastTime = 0;
    this.time = 0;
    this.extinguished = 0;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.camera.position.set(0, 2.4, 10.6);
    this.camera.lookAt(0, 0.65, 0);
    this.root = new THREE.Group();
    this.root.position.y = -0.55;
    this.root.scale.setScalar(0.88);
    this.scene.add(this.root);
    this.flames = [];
    this.candleTargets = [];
    this.bursts = [];
    this.glowTexture = new THREE.CanvasTexture(createGlowTexture(64));
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.buildLights();
    this.buildCake();
    this.bindInteraction();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement);
    this.resize();
  }

  buildLights() {
    this.scene.add(new THREE.AmbientLight(0x9d88c7, 1.65));
    const key = new THREE.DirectionalLight(0xfff1d0, 2.5);
    key.position.set(4, 7, 6);
    this.scene.add(key);
    const violet = new THREE.PointLight(0x9a64ff, 14, 12, 2);
    violet.position.set(-3, 2, 4);
    this.scene.add(violet);
    const gold = new THREE.PointLight(0xffc36e, 8, 10, 2);
    gold.position.set(3, 3, 3);
    this.scene.add(gold);
  }

  makeStarShape(radius = 0.16) {
    const shape = new THREE.Shape();
    const points = 10;
    for (let index = 0; index < points; index += 1) {
      const angle = -Math.PI / 2 + (index * Math.PI) / 5;
      const r = index % 2 === 0 ? radius : radius * 0.43;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (index === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1 });
  }

  buildCake() {
    const lowerMaterial = new THREE.MeshStandardMaterial({ color: 0x6e43ca, roughness: 0.3, metalness: 0.18, emissive: 0x27105f, emissiveIntensity: 0.72 });
    const upperMaterial = new THREE.MeshStandardMaterial({ color: 0x9b7af0, roughness: 0.36, metalness: 0.12, emissive: 0x3c2380, emissiveIntensity: 0.64 });
    const icingMaterial = new THREE.MeshStandardMaterial({ color: 0xe6dbff, roughness: 0.48, metalness: 0.06, emissive: 0x6d4caf, emissiveIntensity: 0.2 });
    const plateMaterial = new THREE.MeshStandardMaterial({ color: 0x392757, roughness: 0.25, metalness: 0.6 });

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.78, 0.12, 64), plateMaterial);
    plate.position.y = -0.75;
    this.root.add(plate);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.48, 0.72, 64), lowerMaterial);
    lower.position.y = -0.32;
    this.root.add(lower);

    const icing = new THREE.Mesh(new THREE.TorusGeometry(1.33, 0.075, 12, 64), icingMaterial);
    icing.rotation.x = Math.PI / 2;
    icing.position.y = 0.045;
    this.root.add(icing);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.12, 0.58, 64), upperMaterial);
    upper.position.y = 0.35;
    this.root.add(upper);

    const upperIcing = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.068, 12, 64), icingMaterial);
    upperIcing.rotation.x = Math.PI / 2;
    upperIcing.position.y = 0.66;
    this.root.add(upperIcing);

    const starGeometry = this.makeStarShape(0.13);
    const starMaterials = [
      new THREE.MeshStandardMaterial({ color: 0xffdc82, emissive: 0xc76b21, emissiveIntensity: 0.65, metalness: 0.4, roughness: 0.34 }),
      new THREE.MeshStandardMaterial({ color: 0xe9dbff, emissive: 0x8a68e5, emissiveIntensity: 0.7, metalness: 0.25, roughness: 0.38 }),
    ];
    for (let index = 0; index < 18; index += 1) {
      const angle = (index / 18) * Math.PI * 2;
      const star = new THREE.Mesh(starGeometry, starMaterials[index % 2]);
      const level = index % 3;
      const radius = level === 0 ? 1.38 : 1.02;
      star.position.set(Math.cos(angle) * radius, -0.55 + level * 0.46, Math.sin(angle) * radius);
      star.rotation.set(0, -angle + Math.PI / 2, angle * 0.2);
      star.scale.setScalar(level === 0 ? 1.05 : 0.8);
      this.root.add(star);
    }

    const candleMaterial = new THREE.MeshStandardMaterial({ color: 0xfff4d3, roughness: 0.5 });
    const candlePositions = [-0.54, 0, 0.54];
    candlePositions.forEach((x, index) => {
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.72, 18), candleMaterial);
      candle.position.set(x, 1.15, index === 1 ? -0.02 : 0.02);
      this.root.add(candle);
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.079, 0.012, 6, 18), new THREE.MeshStandardMaterial({ color: 0xd6c6f2, emissive: 0x5c38a8, emissiveIntensity: 0.3 }));
      stripe.rotation.x = Math.PI / 2;
      stripe.position.copy(candle.position);
      stripe.position.y += 0.09;
      this.root.add(stripe);

      const flameMaterial = new THREE.SpriteMaterial({ map: this.glowTexture, color: 0xffd37a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const flame = new THREE.Sprite(flameMaterial);
      flame.position.set(x, 1.62, 0.02);
      flame.scale.set(0.26, 0.42, 1);
      flame.userData.baseY = flame.position.y;
      flame.userData.phase = index * 1.7;
      flame.userData.extinguishTime = -1;
      this.root.add(flame);
      this.flames.push(flame);

      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.9, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      hit.position.set(x, 1.15, 0);
      hit.userData.candleIndex = index;
      this.root.add(hit);
      this.candleTargets.push(hit);
    });

    const topGlow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 48), new THREE.MeshBasicMaterial({ color: 0xf1d4ff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
    topGlow.rotation.x = -Math.PI / 2;
    topGlow.position.y = 0.67;
    this.root.add(topGlow);
  }

  bindInteraction() {
    this.canvas.addEventListener("pointerdown", (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const intersections = this.raycaster.intersectObjects(this.candleTargets, false);
      if (intersections.length) this.extinguish(intersections[0].object.userData.candleIndex);
    });
    this.button.addEventListener("click", () => {
      const nextIndex = this.flames.findIndex((flame) => flame.userData.extinguishTime < 0);
      if (nextIndex >= 0) this.extinguish(nextIndex);
    });
  }

  extinguish(index) {
    const flame = this.flames[index];
    if (!flame || flame.userData.extinguishTime >= 0) return;
    flame.userData.extinguishTime = this.time;
    this.extinguished += 1;
    this.createBurst();
    if (this.extinguished >= 3) {
      this.button.classList.add("is-done");
      this.button.innerHTML = '<span aria-hidden="true">✦</span> 愿望已经替你收好啦';
      this.button.disabled = true;
    } else {
      this.button.innerHTML = `<span aria-hidden="true">✦</span> 再吹灭 ${3 - this.extinguished} 根蜡烛`;
    }
    this.render();
  }

  createBurst() {
    const count = isMobile() ? 54 : 90;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const palette = [new THREE.Color(0xffd878), new THREE.Color(0xfff4d2), new THREE.Color(0xd7b8ff), new THREE.Color(0x90bbff)];
    for (let index = 0; index < count; index += 1) {
      positions[index * 3] = randomBetween(-0.08, 0.08);
      positions[index * 3 + 1] = 0.85;
      positions[index * 3 + 2] = randomBetween(-0.08, 0.08);
      const angle = randomBetween(0, Math.PI * 2);
      const speed = randomBetween(0.6, 2.2);
      velocities[index * 3] = Math.cos(angle) * speed;
      velocities[index * 3 + 1] = randomBetween(0.6, 2.4);
      velocities[index * 3 + 2] = Math.sin(angle) * speed * 0.4;
      const color = palette[index % palette.length];
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({ size: 0.07, map: this.glowTexture, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    const points = new THREE.Points(geometry, material);
    this.root.add(points);
    this.bursts.push({ points, velocities, age: 0, life: 2.35 });
    if (reduceMotion) {
      this.render();
      window.setTimeout(() => {
        this.root.remove(points);
        geometry.dispose();
        material.dispose();
        this.bursts = this.bursts.filter((burst) => burst.points !== points);
      }, 900);
    }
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

  update(delta) {
    this.time += delta;
    if (!reduceMotion) this.root.rotation.y += delta * 0.24;
    this.flames.forEach((flame) => {
      if (flame.userData.extinguishTime >= 0) {
        const progress = clamp((this.time - flame.userData.extinguishTime) / 0.38, 0, 1);
        const scale = 1 - easeOutCubic(progress);
        flame.scale.set(0.26 * scale, 0.42 * scale, 1);
        flame.position.y += delta * 0.35;
        flame.material.opacity = scale;
        if (progress >= 1) flame.visible = false;
      } else if (!reduceMotion) {
        const flicker = 1 + Math.sin(this.time * 13 + flame.userData.phase) * 0.1;
        flame.scale.set(0.26 * flicker, 0.42 * flicker, 1);
        flame.position.y = flame.userData.baseY + Math.sin(this.time * 5 + flame.userData.phase) * 0.025;
      }
    });
    for (let index = this.bursts.length - 1; index >= 0; index -= 1) {
      const burst = this.bursts[index];
      burst.age += delta;
      const positions = burst.points.geometry.attributes.position.array;
      for (let particle = 0; particle < positions.length; particle += 3) {
        burst.velocities[particle + 1] -= 1.25 * delta;
        positions[particle] += burst.velocities[particle] * delta;
        positions[particle + 1] += burst.velocities[particle + 1] * delta;
        positions[particle + 2] += burst.velocities[particle + 2] * delta;
      }
      burst.points.geometry.attributes.position.needsUpdate = true;
      burst.points.material.opacity = Math.max(0, 1 - burst.age / burst.life);
      if (burst.age >= burst.life) {
        this.root.remove(burst.points);
        burst.points.geometry.dispose();
        burst.points.material.dispose();
        this.bursts.splice(index, 1);
      }
    }
  }

  loop(now) {
    if (!this.active) return;
    const delta = Math.min(0.05, (now - this.lastTime) / 1000 || 0);
    this.lastTime = now;
    this.update(delta);
    this.render();
    this.rafId = requestAnimationFrame((nextNow) => this.loop(nextNow));
  }

  resize() {
    const parent = this.canvas.parentElement;
    resizeRenderer(this.renderer, this.camera, parent, isMobile() ? 1.5 : 2);
    this.render();
  }

  render() { this.renderer.render(this.scene, this.camera); }
}

let cakeScene = null;
try {
  cakeScene = new CakeScene(document.querySelector("#cake-canvas"), document.querySelector("#blow-candles"));
} catch (error) {
  console.warn("Cake WebGL fallback:", error);
  const cakeCanvas = document.querySelector("#cake-canvas");
  cakeCanvas.hidden = true;
  const fallback = document.createElement("div");
  fallback.className = "cake-fallback";
  fallback.innerHTML = '<div class="cake-fallback-cake"><span class="fallback-flame">✦</span><i>21</i></div><p>愿星光替你点亮蛋糕</p>';
  cakeCanvas.parentElement.appendChild(fallback);
}

/* Music and sound */
const bgm = new Audio("assets/audio/bgm.wav");
const endingBgm = new Audio("assets/audio/pop-ending.wav");
bgm.loop = true;
bgm.preload = "auto";
bgm.volume = 0.2;
endingBgm.loop = true;
endingBgm.preload = "auto";
endingBgm.volume = 0;

let musicMuted = false;
let audioContext = null;
let musicStarted = false;
let endingMusicActive = false;
const fadeTokens = new WeakMap();

try {
  musicMuted = localStorage.getItem("starry-1202-muted") === "true";
} catch (error) {
  musicMuted = false;
}

function currentTrack() {
  return endingMusicActive ? endingBgm : bgm;
}

function updateMusicButton() {
  const track = currentTrack();
  const playing = musicStarted && !musicMuted && !track.paused;
  musicToggle.setAttribute("aria-pressed", String(playing));
  musicToggle.setAttribute("aria-label", playing ? "关闭背景音乐" : "打开背景音乐");
}

function stopAudioFade(audio) {
  fadeTokens.set(audio, (fadeTokens.get(audio) || 0) + 1);
}

function fadeAudio(audio, targetVolume, duration = 700, onComplete = null) {
  stopAudioFade(audio);
  const token = fadeTokens.get(audio);
  const from = audio.volume;
  const started = performance.now();
  const step = (now) => {
    if (fadeTokens.get(audio) !== token) return;
    const progress = clamp((now - started) / duration, 0, 1);
    audio.volume = from + (targetVolume - from) * progress;
    if (progress < 1) {
      requestAnimationFrame(step);
    } else if (onComplete) {
      onComplete();
    }
  };
  requestAnimationFrame(step);
}

async function startMusic() {
  if (musicMuted) {
    updateMusicButton();
    return;
  }
  const track = currentTrack();
  try {
    await track.play();
    musicStarted = true;
    fadeAudio(track, endingMusicActive ? 0.28 : 0.2, 900);
    musicNeeded.hidden = true;
    updateMusicButton();
  } catch (error) {
    musicNeeded.hidden = false;
    updateMusicButton();
  }
}

function switchToEndingMusic() {
  endingMusicActive = true;
  if (!musicStarted || musicMuted) {
    updateMusicButton();
    return;
  }
  endingBgm.currentTime = 0;
  endingBgm.play().then(() => {
    musicNeeded.hidden = true;
    fadeAudio(endingBgm, 0.28, 950);
    fadeAudio(bgm, 0, 700, () => {
      if (endingMusicActive) bgm.pause();
    });
    updateMusicButton();
  }).catch(() => {
    musicNeeded.hidden = false;
    updateMusicButton();
  });
}

function switchToStoryMusic() {
  endingMusicActive = false;
  if (!musicStarted || musicMuted) {
    updateMusicButton();
    return;
  }
  bgm.play().then(() => {
    musicNeeded.hidden = true;
    fadeAudio(bgm, 0.2, 850);
    fadeAudio(endingBgm, 0, 650, () => {
      if (!endingMusicActive) endingBgm.pause();
    });
    updateMusicButton();
  }).catch(() => {
    musicNeeded.hidden = false;
    updateMusicButton();
  });
}

function switchMusicForScene(index) {
  if (index === 7) switchToEndingMusic();
  else switchToStoryMusic();
}

function toggleMusic() {
  if (!musicMuted && musicStarted) {
    musicMuted = true;
    stopAudioFade(bgm);
    stopAudioFade(endingBgm);
    bgm.pause();
    endingBgm.pause();
  } else {
    musicMuted = false;
    musicStarted = true;
    const track = currentTrack();
    stopAudioFade(track);
    track.volume = endingMusicActive ? 0.28 : 0.2;
    track.play().then(() => { musicNeeded.hidden = true; }).catch(() => { musicNeeded.hidden = false; });
  }
  try { localStorage.setItem("starry-1202-muted", String(musicMuted)); } catch (error) { /* no-op */ }
  updateMusicButton();
}

musicToggle.addEventListener("click", toggleMusic);
musicNeeded.addEventListener("click", () => {
  musicMuted = false;
  try { localStorage.setItem("starry-1202-muted", "false"); } catch (error) { /* no-op */ }
  startMusic();
});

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

/* Optional future voice files: add data-voice="assets/audio/vo_02.mp3" to a scene. */
const activeVoices = new Map();
function playOptionalVoice(section) {
  const source = section.dataset.voice;
  if (!source || activeVoices.has(section.id)) return;
  const voice = new Audio(source);
  activeVoices.set(section.id, voice);
  if (!musicMuted) bgm.volume = 0.07;
  voice.addEventListener("ended", () => {
    if (!musicMuted) bgm.volume = 0.2;
  }, { once: true });
  voice.addEventListener("error", () => {
    if (!musicMuted) bgm.volume = 0.2;
  }, { once: true });
  voice.play().catch(() => {
    if (!musicMuted) bgm.volume = 0.2;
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
  fireworks?.setActive(pageVisible && unlocked && currentIndex === 7);
  fireworkTitles.forEach((controller, sceneId) => {
    controller.setActive(pageVisible && unlocked && sceneId === currentSceneId);
  });
  photoGalleries?.setActive(pageVisible && unlocked && currentIndex > 0 ? currentSceneId : null);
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
  if (unlocked) switchMusicForScene(index);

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
async function hashSecret(value) {
  if (!window.crypto?.subtle) return null;
  const bytes = new TextEncoder().encode(value);
  const digest = await window.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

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

unlockForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (unlocked) return;
  const value = secretInput.value.replace(/\D/g, "");
  if (value.length !== 4) {
    showWrongSecret();
    return;
  }
  try {
    const digest = await hashSecret(value);
    if (digest === SECRET_HASH) {
      completeUnlock();
    } else {
      showWrongSecret();
    }
  } catch (error) {
    console.warn("Could not verify secret:", error);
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

document.addEventListener("visibilitychange", syncWebglScenes);
window.addEventListener("beforeunload", () => {
  starScene?.dispose();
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
