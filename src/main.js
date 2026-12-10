// The page: copy pinned beside the stage, a scroll clock, and the camera.
// One state = one press of Space. t is the state index plus the progress towards the next one.
import * as THREE from 'three';
import Lenis from 'lenis';
import { Board, MX } from './board.js';
import { cl, io3, makeEnvironment, mix, redrawLabels } from './kit.js';

const W1 = (s) => `<span class="d">${s}</span>`;
const STATES = [
  { ch: 0, hero: true, pose: 'hero', tags: ['cpu', 'mem', 'io'],
    h: 'ثلاث وحدات.<br><em>كيف تتكلم؟</em>',
    p: 'المعالج والذاكرة ووحدات الإدخال والإخراج لا تعمل وحدها. تتبّع بايتًا واحدًا وهو يعبر الخطوط التي تربطها.' },
  { ch: 1, pose: 'plan', dur: 2.6, tags: ['cpu', 'mem', 'io', 'ctrl', 'addr', 'data'],
    h: 'مسار واحد يربط الجميع.',
    p: 'الناقل مسار اتصال يربط جهازين أو أكثر. هو مجموعة من خطوط التوصيل، وكل خط ينقل خانة واحدة: 0 أو 1.',
    extra: '<ul class="buses"><li style="--c:var(--ctrl-b);--t:var(--ctrl)"><span>ناقل التحكم</span><span class="ltr">Control bus</span></li><li style="--c:var(--addr-b);--t:var(--addr)"><span>ناقل العناوين</span><span class="ltr">Address bus A15-A0</span></li><li style="--c:var(--data-b);--t:var(--data)"><span>ناقل البيانات</span><span class="ltr">Data bus D7-D0</span></li></ul>' },
  { ch: 1, pose: 'send', via: [0.3, 'sendA'], dur: 3.6, tags: ['cpu', 'mem', 'io', 'gotMem', 'gotIo'],
    h: 'ما يرسله جهاز يصل الجميع.',
    p: 'الناقل وسيلة نقل مشتركة. الإشارة التي يرسلها أي جهاز متاحة للاستقبال عند كل الأجهزة المرتبطة به.',
    extra: `<div class="wire">CPU ▸ ${W1('1011 0010')} ▸ MEM, I/O</div>` },
  { ch: 1, pose: 'clash', via: [0.32, 'clashA'], dur: 3.4, tags: ['mem', 'io', 'clash'],
    h: 'جهازان معًا؟ تتشوّه الإشارة.',
    p: 'لو أرسل جهازان خلال الفترة الزمنية نفسها تتداخل إشارتاهما وتصبح مشوهة.',
    extra: '<div class="wire bad">MEM ▸ 1011 0010 ✕ 0110 1101 ◂ I/O</div><p class="rule">في أي لحظة، جهاز واحد فقط يرسل بنجاح.</p>' },
];
const CHAPTERS = ['الافتتاح', 'ما هو الناقل؟'];
const TAGS = {
  cpu: { html: '<b>المعالج</b><span class="ltr">CPU</span>' }, mem: { html: '<b>الذاكرة</b><span class="ltr">MEMORY</span>' }, io: { html: '<b>الإدخال والإخراج</b><span class="ltr">I/O</span>' },
  ctrl: { html: '<b>ناقل التحكم</b>', cls: 'ctrl' }, addr: { html: '<b>ناقل العناوين</b>', cls: 'addr' }, data: { html: '<b>ناقل البيانات</b>', cls: 'data' },
  gotMem: { html: '1011 0010 ✓', cls: 'got' }, gotIo: { html: '1011 0010 ✓', cls: 'got' }, clash: { html: 'تداخل', cls: 'clash' },
};
// camera x y z, target x y z, shift of the picture (fraction of the width, away from the copy)
const POSE = {
  hero: [11.5, 10.4, 19.6, 0.6, 0.2, -0.2, 0.23],
  plan: [0.4, 20.5, 12.6, 0.2, 0, 0.5, 0.19],
  sendA: [-12.5, 6.2, 9.0, -4.4, 0, -0.2, 0.2],
  send: [-5.5, 7.4, 13.6, 2.6, 0, 1.7, 0.2],
  clashA: [9.6, 6.4, 8.6, 3.4, 0.1, 0.4, 0.18],
  clash: [7.9, 4.5, 9.4, 4.3, 0.15, 3.2, 0.17],
};
const N = STATES.length;
const still = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
const $ = (id) => document.getElementById(id);

// ---------- copy ----------
const copyRoot = $('copy');
copyRoot.innerHTML = STATES.map((s) => `<section class="copy"><div class="plate">${s.hero ? '<div class="kicker"><span>تنظيم ومعمارية الحاسوب</span><span class="ltr">CS317</span></div>' : ''}${s.hero ? `<h1>${s.h}</h1>` : `<h2>${s.h}</h2>`}<p>${s.p}</p>${s.extra || ''}${s.hero ? '<p class="hint"><kbd>Space</kbd><span>مرّر، أو اضغط مفتاح المسافة</span></p>' : ''}</div></section>`).join('');
const copies = [...copyRoot.children].map((el) => ({ el, o: -1 }));
$('ticks').innerHTML = Array.from({ length: 14 }, () => '<i></i>').join('');
const ticks = [...$('ticks').children];
const tags = Object.keys(TAGS).map((id) => { const el = document.createElement('div'); el.className = 'tag' + (TAGS[id].cls ? ' ' + TAGS[id].cls : ''); el.innerHTML = TAGS[id].html; $('labels').appendChild(el); return { id, el, on: false }; });

// ---------- stage ----------
const canvas = $('gl');
let renderer = null, scene, cam, board, W = innerWidth, H = innerHeight, step = H;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  scene = new THREE.Scene(); scene.environment = makeEnvironment(renderer);
  cam = new THREE.PerspectiveCamera(30, 1, 0.5, 300);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb0a6, 0.7));
  const key = new THREE.DirectionalLight(0xfff3e2, 2.7); key.position.set(-8, 15, 9); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
  const sc = key.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 60; sc.updateProjectionMatrix();
  const fill = new THREE.DirectionalLight(0xcfe3ff, 0.65); fill.position.set(10, 6, -8);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.52; floor.receiveShadow = true;
  board = new Board();
  scene.add(key, fill, floor, board.group);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redrawLabels);
} catch (e) { renderer = null; canvas.style.display = 'none'; }

// ---------- scroll clock ----------
const lenis = new Lenis({ autoRaf: false, lerp: still ? 1 : 0.1, wheelMultiplier: 0.9 });
let navI = null, navAt = 0;
function go(i) {
  i = cl(i, 0, N - 1); navI = i; navAt = performance.now();
  const from = Math.round(lenis.scroll / step), dur = i > from ? STATES[i].dur || 1.9 : 1.6; // moving forward plays the state's animation at its own pace
  lenis.scrollTo(i * step, still ? { immediate: true } : { duration: dur, easing: (x) => x * x * (3 - 2 * x), lock: false });
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const fwd = (e.code === 'Space' && !e.shiftKey) || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'ArrowLeft';
  const back = (e.code === 'Space' && e.shiftKey) || e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'ArrowRight';
  if (e.key === 'Home') { e.preventDefault(); go(0); return; }
  if (e.key === 'End') { e.preventDefault(); go(N - 1); return; }
  if (!fwd && !back) return;
  e.preventDefault();
  const base = navI !== null && performance.now() - navAt < 3600 && lenis.isScrolling ? navI : Math.round(lenis.scroll / step);
  go(base + (fwd ? 1 : -1));
});
$('home').addEventListener('click', (e) => { e.preventDefault(); go(0); });

function resize() {
  W = innerWidth; H = innerHeight; step = Math.round(H * 1.15);
  $('track').style.height = step * (N - 1) + H + 'px';
  lenis.resize();
  if (renderer) { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(W, H, false); cam.aspect = W / H; }
}
addEventListener('resize', resize); resize();

// ---------- bars ----------
let lastHud = '';
function hud(t) {
  const Q = (k) => cl((t - (k - 1) - 0.1) / 0.8), f = t - Math.floor(t), k = f < 0.1 ? Math.floor(t) : Math.min(N - 1, Math.floor(t) + 1), q = f < 0.1 ? 1 : Q(k);
  const post = k === 0 ? 'NO BUS' : k === 1 ? (q < 0.25 ? 'NO BUS' : 'IDLE') : k === 2 ? (q >= 0.97 ? 'RECEIVED' : q > 0 ? 'CPU > ALL' : 'IDLE') : (q >= 0.6 ? 'COLLISION' : q > 0 ? 'MEM + I/O' : 'IDLE');
  const s = STATES[Math.round(t)], key = post + s.ch;
  if (key === lastHud) return; lastHud = key;
  $('post').textContent = post; $('post').className = post === 'COLLISION' ? 'clash' : '';
  $('chapNo').textContent = String(s.ch).padStart(2, '0') + ' / 13'; $('chapName').textContent = CHAPTERS[s.ch]; $('who').textContent = 'يقدّم: أحمد';
  ticks.forEach((el, i) => { el.className = i === s.ch ? 'on' : ''; });
}

// ---------- frame ----------
const v = new THREE.Vector3(), pos = new THREE.Vector3(), tgt = new THREE.Vector3(), ghost = $('ghost');
let t0 = 0;
function frame(now) {
  requestAnimationFrame(frame);
  lenis.raf(now);
  const t = cl(lenis.animatedScroll / step, 0, N - 1), time = now / 1000;
  const Q = (k) => cl((t - (k - 1) - 0.1) / 0.8);

  copies.forEach((c, k) => {
    const o = 1 - cl((Math.abs(t - k) - 0.2) / 0.28);
    if (Math.abs(o - c.o) < 0.002) return; c.o = o;
    c.el.style.visibility = o <= 0 ? 'hidden' : 'visible'; c.el.style.opacity = o.toFixed(3);
    c.el.style.transform = `translate3d(0,${((t < k ? 1 : -1) * (1 - o) * 28).toFixed(1)}px,0)`;
  });
  ghost.style.opacity = (0.05 * (1 - cl(t / 0.7))).toFixed(4); ghost.style.transform = `translate3d(0,${(-t * 60).toFixed(1)}px,0)`;
  hud(t);

  if (!renderer) return;
  if (!t0) t0 = now;
  board.update(t, time, still, still ? 1 : cl((now - t0) / 2200));
  const k0 = Math.min(N - 2, Math.floor(t)), raw = cl(t - k0), via = STATES[k0 + 1].via;
  let a = POSE[STATES[k0].pose], b = POSE[STATES[k0 + 1].pose], f = io3(raw);
  if (via) { if (raw < via[0]) { b = POSE[via[1]]; f = io3(raw / via[0]); } else { a = POSE[via[1]]; f = io3((raw - via[0]) / (1 - via[0])); } }
  pos.set(mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)); tgt.set(mix(a[3], b[3], f), mix(a[4], b[4], f), mix(a[5], b[5], f));
  if (!still) { const idle = 1 - cl(t / 0.6); pos.x += Math.sin(time * 0.28) * 0.9 * idle; pos.y += Math.sin(time * 0.21) * 0.25 * idle; }
  const wide = W >= 900, zoom = cl(1.95 / (W / H), 1, 3.2), shift = mix(a[6], b[6], f);
  pos.sub(tgt).multiplyScalar(zoom).add(tgt);
  cam.position.copy(pos); cam.lookAt(tgt);
  if (wide) cam.setViewOffset(W, H, shift * W, 0, W, H); else cam.setViewOffset(W, H, 0, H * 0.2, W, H);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();

  const list = STATES[Math.round(t)].tags, d = Q(1);
  tags.forEach((g) => {
    let on = list.includes(g.id);
    if (on && Math.round(t) === 1) { if (g.id === 'ctrl') on = d > 0.4; else if (g.id === 'addr') on = d > 0.55; else if (g.id === 'data') on = d > 0.7; }
    if (on && g.id === 'gotMem') on = Q(2) > 0.74 && t < 2.1; if (on && g.id === 'gotIo') on = Q(2) > 0.93 && t < 2.1;
    if (on && g.id === 'clash') on = Q(3) > 0.62;
    if (on) { board.anchor(g.id, v).project(cam); on = v.z < 1; if (on) g.el.style.transform = `translate3d(${((v.x * 0.5 + 0.5) * W).toFixed(1)}px,${((-v.y * 0.5 + 0.5) * H - 17).toFixed(1)}px,0) translate(-50%,-100%)`; }
    if (on !== g.on) { g.on = on; g.el.classList.toggle('on', on); }
  });
  renderer.render(scene, cam);
}
requestAnimationFrame(frame);
window.__bus = { lenis, go, MX };
