import { SITE_CONFIG } from './config.js';
import { createWheelScene } from './scene.js';

const els = {
  mark: document.getElementById('site-mark'),
  title: document.getElementById('site-title'),
  subtitle: document.getElementById('site-subtitle'),
  canvas: document.getElementById('scene-canvas'),
  fallback: document.getElementById('webgl-fallback'),
  nav: document.getElementById('slot-nav'),
  readout: document.getElementById('angle-readout'),
  status: document.getElementById('scene-status'),
  homeLink: document.getElementById('home-link'),
  resetBtn: document.getElementById('reset-btn'),
  panel: document.getElementById('slot-panel'),
  panelIndex: document.getElementById('slot-panel-index'),
  panelStatus: document.getElementById('slot-panel-status'),
  panelTitle: document.getElementById('slot-panel-title'),
  panelBody: document.getElementById('slot-panel-body'),
  panelClose: document.getElementById('slot-panel-close'),
};

els.mark.textContent = SITE_CONFIG.mark;
els.title.textContent = SITE_CONFIG.title;
els.subtitle.textContent = SITE_CONFIG.subtitle;

let activeSlotId = null;
let sceneController = null;
const slotButtons = new Map();

function formatDegrees(deg) {
  return `${String(deg).padStart(3, '0')}°`;
}

function updatePanel(slot) {
  if (!slot) {
    els.panel.classList.remove('is-open');
    els.panel.setAttribute('aria-hidden', 'true');
    return;
  }

  els.panelIndex.textContent = slot.index;
  els.panelStatus.textContent = slot.status;
  els.panelTitle.textContent = slot.label;
  els.panelBody.textContent = slot.body;
  els.panel.classList.add('is-open');
  els.panel.setAttribute('aria-hidden', 'false');
}

function selectSlot(slotId) {
  if (activeSlotId === slotId) {
    activeSlotId = null;
    slotButtons.forEach((btn) => btn.classList.remove('is-active'));
    updatePanel(null);
    sceneController?.setActiveSlot(null);
    return;
  }

  const slot = SITE_CONFIG.slots.find((item) => item.id === slotId) ?? null;
  activeSlotId = slot ? slot.id : null;

  slotButtons.forEach((btn, id) => {
    btn.classList.toggle('is-active', id === activeSlotId);
    btn.setAttribute('aria-pressed', String(id === activeSlotId));
  });

  updatePanel(slot);
  sceneController?.setActiveSlot(activeSlotId);
}

function resetAll() {
  activeSlotId = null;
  slotButtons.forEach((btn) => {
    btn.classList.remove('is-active');
    btn.setAttribute('aria-pressed', 'false');
  });
  updatePanel(null);
  sceneController?.resetView();
}

function stepSlot(direction) {
  const slots = SITE_CONFIG.slots;
  if (!slots.length) return;
  if (!activeSlotId) {
    selectSlot(direction > 0 ? slots[0].id : slots[slots.length - 1].id);
    return;
  }
  const currentIdx = slots.findIndex((item) => item.id === activeSlotId);
  const nextIdx = (currentIdx + direction + slots.length) % slots.length;
  selectSlot(slots[nextIdx].id);
}

// Build placeholder section rail from config
SITE_CONFIG.slots.forEach((slot) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = `slot-btn-${slot.id}`;
  btn.className = 'slot-btn';
  btn.setAttribute('aria-pressed', 'false');

  const idx = document.createElement('span');
  idx.className = 'slot-btn-index';
  idx.textContent = slot.index;

  const label = document.createElement('span');
  label.textContent = slot.label;

  btn.append(idx, label);
  btn.addEventListener('click', () => selectSlot(slot.id));
  els.nav.append(btn);
  slotButtons.set(slot.id, btn);
});

els.homeLink.addEventListener('click', resetAll);
els.resetBtn.addEventListener('click', resetAll);
els.panelClose.addEventListener('click', () => {
  if (activeSlotId) selectSlot(activeSlotId);
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  if (e.key === 'r' || e.key === 'R') {
    resetAll();
  } else if (e.key === 'Escape' && activeSlotId) {
    selectSlot(activeSlotId);
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault();
    stepSlot(1);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    stepSlot(-1);
  }
});

// Mount WebGL wheel scene with graceful fallback
try {
  sceneController = createWheelScene(els.canvas, {
    slots: SITE_CONFIG.slots,
    onAngleChange: (deg) => {
      els.readout.textContent = formatDegrees(deg);
    },
    onReady: () => {
      els.status.textContent = 'Shell ready';
    },
  });
} catch (error) {
  console.warn('WebGL initialization failed; rendering static fallback.', error);
  els.canvas.hidden = true;
  els.fallback.hidden = false;
  els.status.textContent = 'Static fallback';
}

window.addEventListener('beforeunload', () => {
  sceneController?.dispose();
});
