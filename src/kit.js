// Shared 3D kit: easing, canvas textures, materials, small geometry helpers.
// Every model is built from shapes in code, so nothing is downloaded at run time.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => cl((t - a) / (b - a));
export const mix = (a, b, k) => a + (b - a) * k;
export const io = (x) => x * x * (3 - 2 * x);
export const io3 = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const out3 = (x) => 1 - Math.pow(1 - x, 3);
export const outBack = (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
export const bump = (x) => Math.sin(Math.PI * cl(x));
// a steady pseudo-random number in 0..1 for index i (so scrubbing back replays the same motion)
export const rnd = (i, k = 1) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

// The signal colours. One bus, one colour, everywhere on the page and in the scene.
export const TONE = { data: '#f59e0b', addr: '#0ea5e9', ctrl: '#e0457b', clash: '#e11d2e' };
export const MONO = '"IBM Plex Mono", ui-monospace, monospace';

// ---------- text and patterns drawn on canvas ----------
const labels = new Set();
export class Label {
  constructor(w, h, draw) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w; this.canvas.height = h;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.draw = draw;
    labels.add(this);
    this.redraw();
  }
  redraw() {
    const g = this.canvas.getContext('2d');
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.draw(g, this.canvas.width, this.canvas.height);
    this.tex.needsUpdate = true;
  }
}
export function redrawLabels() { labels.forEach((l) => l.redraw()); }

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// ---------- geometry ----------
const boxes = new Map();
export function rbox(w, h, d, r = 0.04, s = 3) {
  const k = [w, h, d, r, s].join('|');
  let geo = boxes.get(k);
  if (!geo) { geo = new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2, h / 2, d / 2)); boxes.set(k, geo); }
  return geo;
}
export const unitPlane = new THREE.PlaneGeometry(1, 1);
export function topPlane(w, d, mat) {
  const m = new THREE.Mesh(unitPlane, mat);
  m.scale.set(w, d, 1); m.rotation.x = -Math.PI / 2;
  return m;
}
export function roundedShape(w, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// ---------- textures made in code ----------
function brushed() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const y = rnd(i, 1) * 256, x = rnd(i, 2) * 256, l = 30 + rnd(i, 3) * 160, v = 100 + rnd(i, 4) * 90;
    g.fillStyle = `rgba(${v},${v},${v},${0.12 + rnd(i, 5) * 0.2})`;
    g.fillRect(x, y, l, 1);
    if (x + l > 256) g.fillRect(x - 256, y, l, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ---------- materials (made once, shared) ----------
let mats = null;
export function M() {
  if (mats) return mats;
  const br = brushed();
  mats = {
    lid: new THREE.MeshStandardMaterial({ color: 0xcdd3db, metalness: 1, roughness: 0.4, roughnessMap: br }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb4bcc8, metalness: 1, roughness: 0.3, roughnessMap: br }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe6b24e, metalness: 1, roughness: 0.25 }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0x1b2027, metalness: 0.15, roughness: 0.55 }),
    black: new THREE.MeshPhysicalMaterial({ color: 0x14171c, metalness: 0.1, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    plastic: new THREE.MeshStandardMaterial({ color: 0xf1f0ea, metalness: 0, roughness: 0.55 }),
    dimm: new THREE.MeshPhysicalMaterial({ color: 0x0c3f2c, metalness: 0.1, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
    can: new THREE.MeshStandardMaterial({ color: 0x23272e, metalness: 0.6, roughness: 0.35 }),
    glow: glowTexture(),
  };
  return mats;
}

// A soft dark patch under an object, so it sits on the page instead of floating over it
export function contactShadow(w, d, opacity = 0.5, r = 18) {
  const pad = 2.2, W = w + pad * 2, D = d + pad * 2, px = 24;
  const c = document.createElement('canvas'); c.width = Math.round(W * px); c.height = Math.round(D * px);
  const g = c.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = pad * px * 0.6; g.shadowOffsetX = c.width * 2;
  g.fillStyle = '#000';
  roundRect(g, pad * px - c.width * 2, pad * px, w * px, d * px, r); g.fill();
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(unitPlane, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  m.scale.set(W, D, 1); m.rotation.x = -Math.PI / 2; m.renderOrder = -1;
  return m;
}

// Soft studio lighting for reflections on metal, built in code (no image file)
export function makeEnvironment(gl) {
  const pm = new THREE.PMREMGenerator(gl);
  const env = pm.fromScene(new RoomEnvironment(), 0.03).texture;
  pm.dispose();
  return env;
}
