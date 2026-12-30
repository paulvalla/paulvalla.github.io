import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const DEFAULT_TILT_X = 0.22;
const DEFAULT_ROT_Y = -0.28;
const MAX_TILT_X = 0.62;
const DEFAULT_Z = 8.6;
const MIN_Z = 5.4;
const MAX_Z = 24.0;

function normalizeDegrees(rad) {
  const raw = (rad * RAD_TO_DEG) % 360;
  return (raw + 360) % 360;
}

function shortestAngleDelta(from, to) {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Creates the minimal interactive Three.js wheel assembly.
 * Returns controls for navigation, resizing, reset, and cleanup.
 */
export function createWheelScene(canvas, { slots = [], onAngleChange, onReady } = {}) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 45);
  const cameraTargetZ = { value: DEFAULT_Z };
  camera.position.set(0, 0, cameraTargetZ.value);

  // Procedural studio reflections — no external HDR assets required
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.6;

  // Lighting: warm key, cool rim, quiet ambient fill
  const hemiLight = new THREE.HemisphereLight(0xf3eee6, 0x1a1816, 0.6);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
  keyLight.position.set(5.5, 4.2, 6.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x9fb0c4, 1.45);
  rimLight.position.set(-6.0, -1.8, -3.5);
  scene.add(rimLight);

  const bottomLight = new THREE.DirectionalLight(0x6e6253, 0.5);
  bottomLight.position.set(0.0, -5.0, 2.0);
  scene.add(bottomLight);

  // Hierarchy:
  // rigGroup    -> subtle pointer parallax
  // wheelGroup  -> 3D tilt/orbit via drag + stationary 12 o'clock datum mark
  // dialGroup   -> Z-axis dial rotation for scroll & sector snapping
  const rigGroup = new THREE.Group();
  scene.add(rigGroup);

  const wheelGroup = new THREE.Group();
  wheelGroup.rotation.x = DEFAULT_TILT_X;
  wheelGroup.rotation.y = DEFAULT_ROT_Y;
  rigGroup.add(wheelGroup);

  const dialGroup = new THREE.Group();
  wheelGroup.add(dialGroup);

  const disposables = [];
  const trackGeo = (g) => {
    disposables.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposables.push(m);
    return m;
  };

  // Materials
  const bodyMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c2925,
      metalness: 0.9,
      roughness: 0.34,
    })
  );

  const rimMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2b29c,
      metalness: 0.92,
      roughness: 0.27,
    })
  );

  const subtleWireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7b746a,
      metalness: 0.85,
      roughness: 0.4,
      transparent: true,
      opacity: 0.68,
    })
  );

  const hairlineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xefede8,
      transparent: true,
      opacity: 0.16,
    })
  );

  const tickMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6ddd0,
      metalness: 0.78,
      roughness: 0.32,
    })
  );

  const markerIdleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f877b,
      metalness: 0.85,
      roughness: 0.3,
      emissive: 0x000000,
    })
  );

  // Primary machined outer wheel
  const outerTorusGeo = trackGeo(new THREE.TorusGeometry(2.0, 0.056, 32, 160));
  const outerRing = new THREE.Mesh(outerTorusGeo, bodyMetalMat);
  wheelGroup.add(outerRing);

  // Twin slender bevel/lip rings framing the outer wheel
  const lipGeo = trackGeo(new THREE.TorusGeometry(2.0, 0.011, 16, 160));
  const frontLip = new THREE.Mesh(lipGeo, rimMetalMat);
  frontLip.position.z = 0.058;
  wheelGroup.add(frontLip);

  const backLip = new THREE.Mesh(lipGeo, rimMetalMat);
  backLip.position.z = -0.058;
  wheelGroup.add(backLip);

  // Stationary 12 o'clock datum pointer on the outer bezel
  const indexGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.14, 0.028));
  const indexPointer = new THREE.Mesh(indexGeo, rimMetalMat);
  indexPointer.position.set(0, 2.2, 0.04);
  wheelGroup.add(indexPointer);

  // Precision radial dial ticks (instanced, rotate with dialGroup)
  const tickCount = 72;
  const tickGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.085, 0.032));
  const ticks = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
  const dummy = new THREE.Object3D();
  const baseColor = new THREE.Color(0x8a8277);
  const majorColor = new THREE.Color(0xd9c8ae);

  for (let i = 0; i < tickCount; i++) {
    const theta = (i / tickCount) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const isCardinal = i % 18 === 0;
    const radius = 1.84;
    const scaleY = isCardinal ? 1.7 : isMajor ? 1.2 : 0.72;

    dummy.position.set(Math.sin(theta) * radius, Math.cos(theta) * radius, 0);
    dummy.rotation.set(0, 0, -theta);
    dummy.scale.set(isCardinal ? 1.4 : 1, scaleY, isMajor ? 1.2 : 0.9);
    dummy.updateMatrix();
    ticks.setMatrixAt(i, dummy.matrix);
    ticks.setColorAt(i, isMajor ? majorColor : baseColor);
  }
  ticks.instanceMatrix.needsUpdate = true;
  if (ticks.instanceColor) ticks.instanceColor.needsUpdate = true;
  dialGroup.add(ticks);

  // Faint radial crosshair spokes marking the 4 cardinal empty sectors
  const spokePositions = [];
  for (let i = 0; i < 4; i++) {
    const theta = (i * Math.PI) / 2;
    const r0 = 0.28;
    const r1 = 1.66;
    spokePositions.push(
      Math.sin(theta) * r0,
      Math.cos(theta) * r0,
      0,
      Math.sin(theta) * r1,
      Math.cos(theta) * r1,
      0
    );
  }
  const spokeGeo = trackGeo(new THREE.BufferGeometry());
  spokeGeo.setAttribute('position', new THREE.Float32BufferAttribute(spokePositions, 3));
  dialGroup.add(new THREE.LineSegments(spokeGeo, hairlineMat));

  // Inner counter-rotating gimbal ring (empty placeholder core)
  const gimbalGroup = new THREE.Group();
  const gimbalGeo = trackGeo(new THREE.TorusGeometry(1.36, 0.011, 20, 128));
  const gimbalRing = new THREE.Mesh(gimbalGeo, subtleWireMat);
  gimbalRing.rotation.y = Math.PI * 0.18;
  gimbalGroup.add(gimbalRing);
  wheelGroup.add(gimbalGroup);

  // Subtle center anchor hub
  const hubRingGeo = trackGeo(new THREE.TorusGeometry(0.16, 0.008, 12, 64));
  const hubRing = new THREE.Mesh(hubRingGeo, rimMetalMat);
  wheelGroup.add(hubRing);

  const hubCoreGeo = trackGeo(new THREE.SphereGeometry(0.045, 24, 24));
  const hubCore = new THREE.Mesh(hubCoreGeo, rimMetalMat);
  wheelGroup.add(hubCore);

  // Slot markers seated around the outer circumference (rotate to 12 o'clock when active)
  const markerGeo = trackGeo(new THREE.SphereGeometry(0.044, 20, 20));
  const slotMarkers = new Map();
  slots.forEach((slot) => {
    const mat = trackMat(markerIdleMat.clone());
    const mesh = new THREE.Mesh(markerGeo, mat);
    const theta = slot.angleDeg * DEG_TO_RAD;
    mesh.position.set(Math.sin(theta) * 2.0, Math.cos(theta) * 2.0, 0.068);
    dialGroup.add(mesh);
    // Positive Z rotation brings clockwise theta marker up to 12 o'clock (0 rad)
    slotMarkers.set(slot.id, { mesh, mat, dialAngleRad: theta });
  });

  // Interaction state
  let isDragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let velY = 0;
  let velX = 0;
  let velZ = 0;
  let targetRotY = null;
  let targetRotX = null;
  let targetDialZ = null;
  let activeSlotId = null;
  let lastEmittedDeg = -1;
  let pointerNdcX = 0;
  let pointerNdcY = 0;
  let idleTime = 0;
  let rafId = null;
  let disposed = false;

  const computeFitZ = (width, height) => {
    const vFov = camera.fov * DEG_TO_RAD;
    const halfH = Math.tan(vFov / 2);
    const halfW = halfH * (width / Math.max(height, 1));
    // Keep outer wheel + 12 o'clock pointer comfortably inside viewport on all aspect ratios
    const neededByHeight = 2.75 / halfH;
    const neededByWidth = 2.7 / halfW;
    return Math.max(MIN_Z, Math.min(MAX_Z, Math.max(DEFAULT_Z, neededByHeight, neededByWidth)));
  };

  const setActiveSlot = (slotId) => {
    activeSlotId = slotId;
    if (slotId && slotMarkers.has(slotId)) {
      const marker = slotMarkers.get(slotId);
      targetDialZ = dialGroup.rotation.z + shortestAngleDelta(dialGroup.rotation.z, marker.dialAngleRad);
      targetRotY = wheelGroup.rotation.y + shortestAngleDelta(wheelGroup.rotation.y, DEFAULT_ROT_Y * 0.7);
      targetRotX = DEFAULT_TILT_X * 0.8;
      velY = 0;
      velX = 0;
      velZ = 0;
    }
  };

  const resetView = () => {
    activeSlotId = null;
    targetRotY = wheelGroup.rotation.y + shortestAngleDelta(wheelGroup.rotation.y, DEFAULT_ROT_Y);
    targetRotX = DEFAULT_TILT_X;
    targetDialZ = dialGroup.rotation.z + shortestAngleDelta(dialGroup.rotation.z, 0);
    const rect = canvas.parentElement.getBoundingClientRect();
    cameraTargetZ.value = computeFitZ(rect.width, rect.height);
    velY = 0;
    velX = 0;
    velZ = 0;
  };

  const resize = () => {
    const rect = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    camera.aspect = width / height;
    cameraTargetZ.value = computeFitZ(width, height);
    camera.position.z = cameraTargetZ.value;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };

  const onPointerDown = (e) => {
    isDragging = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    targetRotY = null;
    targetRotX = null;
    velX = 0;
    velY = 0;
    canvas.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    pointerNdcX = (e.clientX / w) * 2 - 1;
    pointerNdcY = (e.clientY / h) * 2 - 1;

    if (!isDragging) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    const sens = 0.006;
    wheelGroup.rotation.y += dx * sens;
    wheelGroup.rotation.x = THREE.MathUtils.clamp(
      wheelGroup.rotation.x + dy * sens * 0.75,
      -MAX_TILT_X,
      MAX_TILT_X
    );

    velY = dx * sens * 0.8;
    velX = dy * sens * 0.45;
  };

  const onPointerUp = (e) => {
    if (!isDragging) return;
    isDragging = false;
    canvas.releasePointerCapture?.(e.pointerId);
  };

  const onWheel = (e) => {
    e.preventDefault();
    targetDialZ = null;
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    velZ += delta * 0.00018;
    velZ = THREE.MathUtils.clamp(velZ, -0.09, 0.09);
  };

  const onPointerLeave = () => {
    pointerNdcX = 0;
    pointerNdcY = 0;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
  resize();

  const clock = new THREE.Clock();

  const renderFrame = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(renderFrame);

    const dt = Math.min(clock.getDelta(), 0.05);
    idleTime += dt;

    if (!isDragging) {
      if (targetRotY !== null) {
        const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 6.5);
        wheelGroup.rotation.y += (targetRotY - wheelGroup.rotation.y) * ease;
        wheelGroup.rotation.x += (targetRotX - wheelGroup.rotation.x) * ease;
        if (Math.abs(targetRotY - wheelGroup.rotation.y) < 0.0008) {
          wheelGroup.rotation.y = targetRotY;
          wheelGroup.rotation.x = targetRotX;
          targetRotY = null;
          targetRotX = null;
        }
      } else {
        const damp = Math.exp(-dt * 4.2);
        wheelGroup.rotation.y += velY;
        wheelGroup.rotation.x = THREE.MathUtils.clamp(
          wheelGroup.rotation.x + velX,
          -MAX_TILT_X,
          MAX_TILT_X
        );
        velY *= damp;
        velX *= damp;
      }
    }

    // Dial rotation (Z-axis) for sector snapping, scroll impulse, and subtle idle drift
    if (targetDialZ !== null) {
      const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 6.5);
      dialGroup.rotation.z += (targetDialZ - dialGroup.rotation.z) * ease;
      if (Math.abs(targetDialZ - dialGroup.rotation.z) < 0.0008) {
        dialGroup.rotation.z = targetDialZ;
        targetDialZ = null;
      }
    } else {
      const damp = Math.exp(-dt * 4.5);
      dialGroup.rotation.z += velZ;
      velZ *= damp;

      if (!reducedMotion && !activeSlotId && !isDragging && Math.abs(velZ) < 0.0004) {
        dialGroup.rotation.z += dt * 0.045;
      }
    }

    // Subtle counter-rotation of the inner gimbal
    if (!reducedMotion) {
      gimbalGroup.rotation.z -= dt * 0.075;
      gimbalGroup.rotation.x = Math.sin(idleTime * 0.28) * 0.14;
    }

    // Delicate camera-rig parallax toward pointer
    const parallaxFactor = reducedMotion ? 0 : 0.11;
    const goalRigX = -pointerNdcY * parallaxFactor;
    const goalRigY = pointerNdcX * parallaxFactor;
    const rigEase = 1 - Math.exp(-dt * 4.0);
    rigGroup.rotation.x += (goalRigX - rigGroup.rotation.x) * rigEase;
    rigGroup.rotation.y += (goalRigY - rigGroup.rotation.y) * rigEase;

    // Responsive zoom easing
    camera.position.z += (cameraTargetZ.value - camera.position.z) * (1 - Math.exp(-dt * 5.0));

    // Highlight active slot marker smoothly
    slotMarkers.forEach(({ mesh, mat }, id) => {
      const isActive = id === activeSlotId;
      const targetScale = isActive ? 1.52 : 1.0;
      const scaleEase = 1 - Math.exp(-dt * 8.0);
      const s = mesh.scale.x + (targetScale - mesh.scale.x) * scaleEase;
      mesh.scale.setScalar(s);
      mat.color.lerp(new THREE.Color(isActive ? 0xf5f1e9 : 0x8f877b), scaleEase);
      mat.emissive.lerp(new THREE.Color(isActive ? 0x6b5b43 : 0x000000), scaleEase);
    });

    // Notify UI degree readout only when rounded degree changes
    const deg = Math.round(normalizeDegrees(dialGroup.rotation.z)) % 360;
    if (deg !== lastEmittedDeg) {
      lastEmittedDeg = deg;
      onAngleChange?.(deg);
    }

    renderer.render(scene, camera);
  };

  renderFrame();
  onReady?.();

  const dispose = () => {
    disposed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('wheel', onWheel);
    disposables.forEach((d) => d.dispose?.());
    envTarget.dispose();
    pmrem.dispose();
    renderer.dispose();
  };

  return { setActiveSlot, resetView, resize, dispose };
}
