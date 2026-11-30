import * as THREE from "./vendor/three.module.min.js";
import {
  createGlowTexture,
  easeOutCubic,
  isMobile,
  prefersReducedMotion,
  randomBetween,
  resizeRenderer,
} from "./particle-utils.js";

const PALETTE = [
  new THREE.Color("#ffd36a"),
  new THREE.Color("#ffd36a"),
  new THREE.Color("#ffe8b5"),
  new THREE.Color("#fff8e8"),
  new THREE.Color("#e9d8ff"),
  new THREE.Color("#fff2c7"),
];

export function createFireworks(container, options = {}) {
  if (!container) throw new Error("Fireworks container is required.");

  const mobile = isMobile();
  const reducedMotion = options.reducedMotion ?? prefersReducedMotion();
  const config = {
    shellsPerVolley: mobile ? 3 : 4,
    particlesPerShell: mobile ? 54 : 100,
    volleyInterval: 4.8,
    burstLife: 2.15,
    maxPixelRatio: mobile ? 1.5 : 2,
    ...options,
  };

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
  camera.position.z = 12;

  const glowTexture = new THREE.CanvasTexture(createGlowTexture(64));
  glowTexture.needsUpdate = true;

  const bursts = [];
  const rockets = [];
  const pendingRockets = [];
  let active = false;
  let rafId = 0;
  let lastTime = 0;
  let elapsed = 0;
  let nextVolleyAt = 0.35;
  let dimensions = { width: 1, height: 1 };

  function resize() {
    dimensions = resizeRenderer(renderer, camera, container, config.maxPixelRatio);
    renderOnce();
  }

  function makeStaticSky() {
    const count = 42;
    const positions = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      positions[index * 3] = randomBetween(-9, 9);
      positions[index * 3 + 1] = randomBetween(-6, 8);
      positions[index * 3 + 2] = randomBetween(-2, 0);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xffe2a1,
      size: 0.08,
      map: glowTexture,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geometry, material);
    points.userData.static = true;
    scene.add(points);
  }

  if (reducedMotion) makeStaticSky();

  function createRocket(launchAt, x, targetY) {
    const color = Math.random() < 0.14 ? 0xdac6ff : 0xffe6a7;
    const spriteMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.scale.set(0.22, 0.38, 1);
    scene.add(sprite);

    const trailCount = 10;
    const trailPositions = new Float32Array(trailCount * 3);
    for (let index = 0; index < trailCount; index += 1) {
      trailPositions[index * 3] = x;
      trailPositions[index * 3 + 1] = -9 + index * 0.014;
    }
    const trailGeometry = new THREE.BufferGeometry();
    trailGeometry.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
    const trailMaterial = new THREE.PointsMaterial({
      color: 0xffcd73,
      size: 0.075,
      map: glowTexture,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const trail = new THREE.Points(trailGeometry, trailMaterial);
    scene.add(trail);

    rockets.push({
      launchAt,
      x,
      targetY,
      sprite,
      trail,
      trailPositions,
      startY: -9.2,
      startedAt: null,
      duration: randomBetween(0.82, 1.05),
      color,
    });
  }

  function queueVolley() {
    const slots = config.shellsPerVolley === 4
      ? [-3.8, -1.25, 1.25, 3.8]
      : [-2.55, 0, 2.55];
    const offsets = config.shellsPerVolley === 4 ? [0, 0.8, 1.6, 2.4] : [0, 1, 2];
    slots.forEach((slot, index) => {
      pendingRockets.push({
        launchAt: elapsed + offsets[index],
        x: slot + randomBetween(-0.35, 0.35),
        targetY: randomBetween(2.2, 5.0),
      });
    });
    nextVolleyAt = elapsed + config.volleyInterval;
  }

  function createBurst(position, preferredColor) {
    const count = config.particlesPerShell;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const palette = PALETTE;
    const main = new THREE.Color(preferredColor);

    for (let index = 0; index < count; index += 1) {
      positions[index * 3] = position.x;
      positions[index * 3 + 1] = position.y;
      positions[index * 3 + 2] = randomBetween(-0.4, 0.4);

      const random = index + 0.5;
      const phi = Math.acos(1 - (2 * random) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * index;
      const speed = randomBetween(1.8, 3.7);
      velocities[index * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[index * 3 + 1] = Math.cos(phi) * speed;
      velocities[index * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed * 0.28;

      const color = index % 10 === 0 ? palette[4] : (index % 3 === 0 ? main : palette[index % palette.length]);
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      size: mobile ? 0.13 : 0.115,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      alphaTest: 0.015,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geometry, material);
    scene.add(points);
    bursts.push({ points, velocities, age: 0, life: config.burstLife });
  }

  function explodeRocket(rocket) {
    scene.remove(rocket.sprite, rocket.trail);
    rocket.sprite.material.dispose();
    rocket.trail.geometry.dispose();
    rocket.trail.material.dispose();
    createBurst(new THREE.Vector3(rocket.x, rocket.targetY, 0), rocket.color);
  }

  function updateRocket(rocket) {
    if (rocket.startedAt === null) rocket.startedAt = elapsed;
    const progress = Math.min(1, (elapsed - rocket.startedAt) / rocket.duration);
    const eased = easeOutCubic(progress);
    const y = rocket.startY + (rocket.targetY - rocket.startY) * eased;
    const wobble = Math.sin(progress * Math.PI * 4) * 0.035 * (1 - progress);
    rocket.sprite.position.set(rocket.x + wobble, y, 0);

    const positions = rocket.trail.geometry.attributes.position.array;
    for (let index = positions.length - 3; index >= 3; index -= 3) {
      positions[index] = positions[index - 3];
      positions[index + 1] = positions[index - 2];
      positions[index + 2] = positions[index - 1];
    }
    positions[0] = rocket.sprite.position.x;
    positions[1] = y - 0.08;
    positions[2] = 0;
    rocket.trail.geometry.attributes.position.needsUpdate = true;
    rocket.trail.material.opacity = 0.58 * (1 - progress * 0.45);

    return progress >= 1;
  }

  function updateBursts(delta) {
    for (let burstIndex = bursts.length - 1; burstIndex >= 0; burstIndex -= 1) {
      const burst = bursts[burstIndex];
      burst.age += delta;
      const positions = burst.points.geometry.attributes.position.array;
      const velocities = burst.velocities;
      for (let index = 0; index < positions.length; index += 3) {
        velocities[index] *= 0.995;
        velocities[index + 1] = velocities[index + 1] * 0.995 - 1.22 * delta;
        velocities[index + 2] *= 0.995;
        positions[index] += velocities[index] * delta;
        positions[index + 1] += velocities[index + 1] * delta;
        positions[index + 2] += velocities[index + 2] * delta;
      }
      burst.points.geometry.attributes.position.needsUpdate = true;
      burst.points.material.opacity = Math.max(0, 1 - burst.age / burst.life);
      if (burst.age >= burst.life) {
        scene.remove(burst.points);
        burst.points.geometry.dispose();
        burst.points.material.dispose();
        bursts.splice(burstIndex, 1);
      }
    }
  }

  function update(delta) {
    elapsed += delta;
    if (elapsed >= nextVolleyAt) queueVolley();

    for (let index = pendingRockets.length - 1; index >= 0; index -= 1) {
      const pending = pendingRockets[index];
      if (elapsed >= pending.launchAt) {
        createRocket(pending.launchAt, pending.x, pending.targetY);
        pendingRockets.splice(index, 1);
      }
    }

    for (let index = rockets.length - 1; index >= 0; index -= 1) {
      if (elapsed < rockets[index].launchAt) continue;
      if (updateRocket(rockets[index])) {
        explodeRocket(rockets[index]);
        rockets.splice(index, 1);
      }
    }
    updateBursts(delta);
  }

  function renderOnce() {
    renderer.render(scene, camera);
  }

  function frame(now) {
    if (!active) return;
    const delta = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    update(delta);
    renderOnce();
    rafId = requestAnimationFrame(frame);
  }

  function clearDynamicObjects() {
    pendingRockets.length = 0;
    rockets.forEach((rocket) => {
      scene.remove(rocket.sprite, rocket.trail);
      rocket.sprite.material.dispose();
      rocket.trail.geometry.dispose();
      rocket.trail.material.dispose();
    });
    rockets.length = 0;
    bursts.forEach((burst) => {
      scene.remove(burst.points);
      burst.points.geometry.dispose();
      burst.points.material.dispose();
    });
    bursts.length = 0;
  }

  function setActive(nextActive) {
    if (nextActive === active) return;
    active = Boolean(nextActive);
    if (!active) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      clearDynamicObjects();
      return;
    }
    clearDynamicObjects();
    elapsed = 0;
    nextVolleyAt = 0.35;
    lastTime = performance.now();
    if (reducedMotion) {
      renderOnce();
      return;
    }
    rafId = requestAnimationFrame(frame);
  }

  function triggerVolley() {
    if (reducedMotion) return;
    queueVolley();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  function dispose() {
    setActive(false);
    resizeObserver.disconnect();
    clearDynamicObjects();
    glowTexture.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return { setActive, triggerVolley, resize, dispose };
}
