// The page: copy pinned beside the stage, a scroll clock, the camera, and the pace keeper.
// One state = one press of Space. t is the state index plus the progress towards the next one.
import * as THREE from 'three';
import Lenis from 'lenis';
import BUS from './content.js';
import { Board } from './board.js';
import { Slots, SX } from './slots.js';
import { panels } from './panels.js';
import { cl, io, io3, makeEnvironment, mix, redrawLabels, seg } from './kit.js';

const S = BUS.STATES, NS = S.length, UI = BUS.UI;
// What the audience steps through: the states, plus an act card at each hand-over and the closing read step by step.
// The board and the panels keep their own clock (the state index); a card holds that clock still.
const SEQ = [];
S.forEach((s, k) => {
  if (k === NS - 1) BUS.STEPS.forEach((st, i) => SEQ.push({ k, step: i, who: 'all', ch: s.ch, pose: 'both' }));
  SEQ.push({ k, who: s.who, ch: s.ch });
  const act = BUS.ACTS.find((a) => a.after === k); if (act) SEQ.push({ k, card: act, who: act.who, ch: S[k + 1].ch });
});
const N = SEQ.length, J0 = SEQ.findIndex((e) => e.step === 0), JF = N - 1;
const innerOf = (T) => { const i = Math.min(N - 2, Math.floor(T)), A = SEQ[i], B = SEQ[i + 1]; return B.card || B.k === A.k ? A.k : A.k + (T - i); };
const STEP_POST = ['ADDR 2A40', 'MEM READ', 'DATA B2'];
const still = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
const $ = (id) => document.getElementById(id);
let lang = 'ar';
try { const sv = localStorage.getItem('bus-lang'); if (sv === 'en' || sv === 'ar') lang = sv; } catch (e) { /* storage may be unavailable */ }
const tr = (o) => (typeof o === 'string' ? o : o ? o[lang] : '');

// camera x y z, target x y z, shift of the picture (fraction of the width, away from the copy)
const POSE = {
  wide: [11.5, 10.4, 19.6, 0.6, 0.2, -0.2, 0.23],
  top: [0.4, 20.5, 12.6, 0.2, 0, 0.5, 0.19],
  sendA: [-12.5, 6.2, 9.0, -4.4, 0, -0.2, 0.2],
  left: [-5.5, 7.4, 13.6, 2.6, 0, 1.7, 0.2],
  clashA: [9.6, 6.4, 8.6, 3.4, 0.1, 0.4, 0.18],
  clash: [7.9, 4.5, 9.4, 4.3, 0.15, 3.2, 0.17],
  data: [-5.2, 6.2, 13.6, -2.4, 0, 2.6, 0.18],
  panel: [0.4, 22, 13.5, 0.2, 0, 0.5, 0.19],
  addr: [-4.6, 8.6, 10.6, -2.8, 0, 0.9, 0.18],
  ctrl: [0.4, 10.4, 10.8, 0.2, 0, -0.5, 0.19],
  send: [8.8, 7.6, 13.0, 3.3, 0, 1.2, 0.18],
  read: [-9.4, 7.8, 13.4, -2.6, 0, 1.4, 0.2],
  bp1: [SX + 15.5, 10.8, 17.5, SX + 0.4, 1.5, 0, 0.2],
  bp2: [SX + 13, 8.6, 15, SX + 0.9, 1.7, 0, 0.2],
  both: [-5.0, 11.2, 14.2, -2.6, 0, 1.9, 0.18],
  mux: [-4.8, 8.4, 13.4, -2.4, 0, 2.8, 0.18],
  arb: [0.2, 16.5, 11.5, 0.2, 0, -0.9, 0.19],
  dist: [0.2, 14.5, 13.5, 0.2, 0, -0.3, 0.19],
  end: [11.5, 10.4, 19.6, 0.6, 0.2, -0.2, 0.23],
};
const POSE_OF = { 13: 'read' };                                // states whose view differs from the one named in the content
const VIA = { 2: [0.3, 'sendA'], 3: [0.32, 'clashA'] };        // a view the camera passes through on its way into a state
// how long the move into each state takes when a key is pressed (seconds): long enough to follow what travels
const DUR = { 1: 2.6, 2: 3.6, 3: 3.4, 4: 3.0, 5: 2.8, 6: 3.4, 7: 3.0, 8: 3.2, 9: 3.0, 10: 3.2, 11: 3.4, 12: 4.0, 13: 5.2, 14: 3.4, 15: 4.2, 16: 3.2, 17: 3.0, 18: 3.0, 19: 2.8, 20: 3.0, 21: 4.0, 22: 2.4, 23: 4.4, 24: 3.6, 25: 3.6, 26: 3.6, 27: 3.4, 28: 3.6, 29: 3.4, 30: 2.6 };
const poseOf = (e) => POSE[e.pose || POSE_OF[e.k] || S[e.k].cam];

// ---------- copy ----------
const copyRoot = $('copy');
let copies = [];
const TAGDEF = Object.assign({}, BUS.TAGS, { gotMem: { fixed: '1011 0010 ✓', cls: 'got' }, gotIo: { fixed: '1011 0010 ✓', cls: 'got' } });
const tags = Object.keys(TAGDEF).map((id) => { const el = document.createElement('div'); el.className = 'tag' + (TAGDEF[id].cls ? ' ' + TAGDEF[id].cls : ''); $('labels').appendChild(el); return { id, el, on: false }; });
function render() {
  copyRoot.innerHTML = SEQ.map((e) => {
    if (e.card) { const a = e.card; return `<section class="copy card"><div class="actn ltr" aria-hidden="true">${a.n}</div><div class="actb"><p class="kicker">${tr(a.kick)}</p><h2>${tr(a.title)}</h2><p class="pres"><small>${tr(UI.presents)}</small><b>${tr(BUS.WHO[a.who])}</b></p><ul class="topics">${a.topics.map((x) => `<li>${tr(x)}</li>`).join('')}</ul></div></section>`; }
    if (e.step != null) return `<section class="copy"><div class="plate"><div class="kicker"><span>${tr(BUS.STEPUI.kick)}</span></div><h2>${tr(BUS.STEPUI.step)} <span class="ltr stepc"><b>${e.step + 1}</b> / ${BUS.STEPS.length}</span></h2><ol class="steps">${BUS.STEPS.map((x, j) => `<li class="${j < e.step ? 'done' : j === e.step ? 'on' : ''}"><span class="ltr">${x.c}</span><b>${tr(x)}</b></li>`).join('')}</ol></div></section>`;
    const s = S[e.k]; return `<section class="copy"><div class="plate">${s.hero ? `<div class="kicker"><span>${tr(UI.course)}</span><span class="ltr">CS317</span></div><h1>${tr(s.h)}</h1>` : `<h2>${tr(s.h)}</h2>`}<p>${tr(s.p)}</p>${s.extra ? tr(s.extra) : ''}${s.hero ? `<p class="hint"><kbd>Space</kbd><span>${tr(UI.hint)}</span></p>` : ''}${s.last ? `<button class="again" type="button" id="again">${tr(UI.again)}</button>` : ''}</div></section>`;
  }).join('');
  buildIndex(); $('ix').textContent = tr(BUS.TOOLS.index); $('keys').textContent = tr(BUS.TOOLS.keys);
  copies = [...copyRoot.children].map((el) => ({ el, o: -1 }));
  $('again').addEventListener('click', () => go(0));
  document.documentElement.lang = lang; document.body.classList.toggle('en', lang === 'en');
  document.title = tr(UI.site); $('markName').textContent = tr(UI.site); $('lang').textContent = tr(UI.langBtn);
  tags.forEach((g) => { const d = TAGDEF[g.id]; g.el.innerHTML = d.fixed || `<b>${tr(d)}</b>${d.lat ? `<span class="ltr">${d.lat}</span>` : ''}`; g.w = 0; });
  plateFor = -1;
  lastHud = ''; dirty = true;
}
$('ticks').innerHTML = BUS.CHAPTERS.map(() => '<i></i>').join('');
const ticks = [...$('ticks').children];

// ---------- stage ----------
const canvas = $('gl'), panel = $('panel'), pctx = panel.getContext('2d'), dimEl = $('dim');
let renderer = null, scene, cam, board, slots, key, W = innerWidth, H = innerHeight, step = H, pw = 10, ph = 10, dirty = true, lastHud = '';
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 0);
  scene = new THREE.Scene(); scene.environment = makeEnvironment(renderer);
  cam = new THREE.PerspectiveCamera(30, 1, 0.5, 300);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb0a6, 0.7));
  key = new THREE.DirectionalLight(0xfff3e2, 2.7); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03;
  const sc = key.shadow.camera; sc.left = -13; sc.right = 13; sc.top = 13; sc.bottom = -13; sc.near = 1; sc.far = 50; sc.updateProjectionMatrix();
  const fill = new THREE.DirectionalLight(0xcfe3ff, 0.65); fill.position.set(10, 6, -8);
  const shadow = new THREE.ShadowMaterial({ opacity: 0.2 });
  for (const x of [0, SX]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(44, 34), shadow); f.rotation.x = -Math.PI / 2; f.position.set(x, -0.52, 0); f.receiveShadow = true; scene.add(f); }
  board = new Board(); slots = new Slots();
  scene.add(key, key.target, fill, board.group, slots.group);
  // build every shader now, behind the opening, so nothing stalls the first time it appears
  slots.group.visible = true; board.parts.arb.visible = true;
  renderer.compileAsync(scene, cam).catch(() => {});
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { redrawLabels(); dirty = true; });
} catch (e) { renderer = null; canvas.style.display = 'none'; }

// ---------- scroll clock ----------
const lenis = new Lenis({ autoRaf: false, lerp: still ? 1 : 0.1, wheelMultiplier: 0.9 });
// cur: the state we stand on (or are moving to). Kept as an index, never read back from pixels, so a resize cannot shift it.
let navI = null, navAt = 0, cur = 0, keyAt = -1e9, plateFor = -1, plateR = null;
function go(i, instant) {
  i = cl(i, 0, N - 1); const from = cur;
  navI = i; navAt = performance.now(); cur = i;
  // moving forward plays the state's own animation at its own pace; going back, or jumping, is quick
  const e = SEQ[i], dur = i !== from + 1 ? 1.6 : e.card ? 1.5 : e.step != null ? (e.step === 0 ? 3.6 : 2.6) : SEQ[from].step != null ? 2.4 : DUR[e.k] || 2.4;
  if (i !== from) { const far = Math.abs(i - from) > 3; if (far) instant = true; }
  lenis.scrollTo(i * step, still || instant ? { immediate: true, force: true } : { duration: dur, easing: io, lock: false, force: true });
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target && e.target.closest && e.target.closest('button,a') && (e.code === 'Space' || e.key === 'Enter')) return;
  const fwd = (e.code === 'Space' && !e.shiftKey) || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'ArrowLeft';
  const back = (e.code === 'Space' && e.shiftKey) || e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'ArrowRight';
  const ixOpen = $('index').classList.contains('open');
  if (e.key === 'Escape') { toggleIndex(false); return; }
  if (e.key === 'g' || e.key === 'G' || e.key === 'ل') { e.preventDefault(); toggleIndex(); return; }
  if (ixOpen) return;
  if (e.key === 'f' || e.key === 'F' || e.key === 'ب') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); return; }
  if (e.key === 't' || e.key === 'T' || e.key === 'ف') { $('timer').classList.toggle('hide'); return; }
  if (e.key === 'r' || e.key === 'R' || e.key === 'ق') { clockReset(); return; }
  if (e.key === 'Home') { e.preventDefault(); go(0); return; }
  if (e.key === 'End') { e.preventDefault(); go(N - 1); return; }
  if (!fwd && !back) return;
  e.preventDefault();
  // one press, one state: a held key's repeats and a second event arriving with the first are ignored
  const now = performance.now(); if (e.repeat || now - keyAt < 300) return; keyAt = now;
  go(cur + (fwd ? 1 : -1));
});
$('home').addEventListener('click', (e) => { e.preventDefault(); go(0); });
$('lang').addEventListener('click', () => { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('bus-lang', lang); } catch (e) { /* ignore */ } render(); $('lang').blur(); });

// ---------- presenter's tools: a timer against the plan, and an index to jump from ----------
const PLAN = []; { let s = 0; SEQ.forEach((e) => { s += e.card ? BUS.PLAN.card : e.step != null ? BUS.PLAN.step : BUS.PLAN[e.who]; PLAN.push(s); }); }
const clock = { acc: 0, t0: 0, on: false, started: false, shown: '' };
const mmss = (x) => String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(Math.floor(x % 60)).padStart(2, '0');
function tick(now, at) {
  const el = (clock.acc + (clock.on ? now - clock.t0 : 0)) / 1000, late = el - PLAN[at], key = Math.floor(el) + '|' + at + '|' + clock.on;
  if (key === clock.shown) return; clock.shown = key;
  $('tNow').textContent = mmss(el); $('tPlan').textContent = mmss(PLAN[N - 1]);
  $('tLate').textContent = clock.started && late > 15 ? '+' + mmss(late) : '';
  $('timer').classList.toggle('late', clock.started && late > 15); $('timer').classList.toggle('paused', clock.started && !clock.on);
}
function clockReset() { clock.acc = 0; clock.on = false; clock.started = false; clock.shown = ''; }
$('timer').addEventListener('click', () => { const now = performance.now(); if (!clock.started) { clock.started = true; clock.on = true; clock.t0 = now; } else if (clock.on) { clock.acc += now - clock.t0; clock.on = false; } else { clock.on = true; clock.t0 = now; } clock.shown = ''; $('timer').blur(); });
$('timer').addEventListener('dblclick', clockReset);
const plain = (h) => h.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '');
function buildIndex() {
  const groups = [{ n: '00', name: tr(BUS.TOOLS.opening), who: 'a', items: [] }];
  SEQ.forEach((e, i) => {
    if (e.card) groups.push({ n: e.card.n, name: tr(e.card.title), who: e.card.who, items: [] });
    else if (e.step === 0) groups.push({ n: '04', name: tr(BUS.TOOLS.closing), who: 'all', items: [] });
    groups[groups.length - 1].items.push(`<li><button type="button" data-go="${i}"><span class="ltr">${String(i).padStart(2, '0')}</span>${e.card ? tr(e.card.kick) : e.step != null ? tr(BUS.STEPUI.step) + ' ' + (e.step + 1) + ' · ' + BUS.STEPS[e.step].c : plain(tr(S[e.k].h))}</button></li>`);
  });
  $('index').innerHTML = `<div class="ixin"><p class="ixh"><b>${tr(BUS.TOOLS.index)}</b><span class="ltr">G · Esc</span></p>` + groups.map((g) => `<div class="ixact"><p><span class="ltr">${g.n}</span><b>${g.name}</b><small>${tr(BUS.WHO[g.who])}</small></p><ol>${g.items.join('')}</ol></div>`).join('') + '</div>';
}
function toggleIndex(on) {
  const ix = $('index'), open = on === undefined ? !ix.classList.contains('open') : on; ix.classList.toggle('open', open); ix.setAttribute('aria-hidden', open ? 'false' : 'true');
  if (open) { ix.querySelectorAll('.here').forEach((x) => x.classList.remove('here')); const b = ix.querySelector(`[data-go="${cur}"]`); if (b) { b.classList.add('here'); b.focus(); } }
}
$('index').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); if (b || e.target === $('index')) toggleIndex(false); });
$('ix').addEventListener('click', () => { toggleIndex(); $('ix').blur(); });

// ---------- pace: keep the motion smooth on any machine ----------
// While the picture moves and frames come slowly, it is drawn with fewer pixels. As soon as it stands still
// it is drawn once more at full sharpness, which is what an audience looks at while someone talks.
const TOP_DPR = 1.5, STEPS = [1, 0.84, 0.7];
const pace = { level: 0, n: 0, sum: 0, good: 0, dpr: 0, movedAt: 0, born: performance.now(), frames: [] };
function setDpr(d) { if (Math.abs(d - pace.dpr) < 0.01) return false; pace.dpr = d; renderer.setPixelRatio(d); renderer.setSize(W, H, false); return true; }

function resize() {
  W = innerWidth; H = innerHeight; step = Math.round(H * 1.15);
  $('track').style.height = step * (N - 1) + H + 'px';
  lenis.resize();
  // stay on the same state when the window changes size
  lenis.scrollTo(cur * step, { immediate: true, force: true }); plateFor = -1;
  const r = panel.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  pw = Math.max(10, r.width); ph = Math.max(10, r.height); panel.width = Math.round(pw * d); panel.height = Math.round(ph * d); pctx.setTransform(d, 0, 0, d, 0, 0);
  if (renderer) { pace.dpr = 0; setDpr(Math.min(devicePixelRatio || 1, TOP_DPR)); cam.aspect = W / H; }
  dirty = true;
}

// ---------- bars ----------
const Qof = (t, k) => (k <= 0 ? 1 : cl((t - (k - 1) - 0.1) / 0.8));
function post3d(k, q, time) {
  switch (k) {
    case 0: return 'NO BUS';
    case 1: return q < 0.25 ? 'NO BUS' : 'IDLE';
    case 2: return q >= 0.97 ? 'RECEIVED' : q > 0 ? 'CPU > ALL' : 'IDLE';
    case 3: return q >= 0.6 ? 'COLLISION' : q > 0 ? 'MEM + I/O' : 'IDLE';
    case 4: return q >= 0.9 ? 'DATA B2' : 'MEM > CPU';
    case 7: return 'ADDR 2A40';
    case 9: return 'CONTROL';
    case 12: return q < 0.26 ? 'BUS REQ' : q < 0.5 ? 'BUS GRANT' : q < 0.96 ? 'I/O > MEM' : 'DONE';
    case 13: { const r = (q - 0.2) / 0.8; return q < 0.11 ? 'BUS REQ' : q < 0.2 ? 'BUS GRANT' : r < 0.46 ? 'ADDR 2A40' : r < 0.53 ? 'MEM READ' : 'DATA B2'; }
    case 14: return q < 0.5 ? 'SLOTS' : q < 0.66 ? '1 BOARD' : q < 0.86 ? '2 BOARDS' : '3 BOARDS';
    case 15: return q < 0.04 ? '3 BOARDS' : q < 0.2 ? 'FAULT' : q < 0.5 ? 'PULL' : q < 0.8 ? 'REPLACED' : '4 BOARDS';
    case 20: return 'DEDICATED';
    case 21: return q < 0.15 ? 'MULTIPLEXED' : q < 0.56 ? 'MUX: ADDR' : 'MUX: DATA';
    case 22: return '2 REQUESTS';
    case 23: return q < 0.4 ? '2 REQUESTS' : q < 0.7 ? 'GRANT CPU' : 'GRANT I/O';
    case 24: return q < 0.87 ? 'NEGOTIATE' : 'MASTER CPU';
    case 28: return q < 0.5 ? 'ADDR 16' : 'DATA 8';
    case 30: { const p = still ? 0.2 : (time % 6) / 6; return p < 0.36 ? 'ADDR 2A40' : p < 0.42 ? 'MEM READ' : p < 0.76 ? 'DATA B2' : 'IDLE'; }
    default: return 'IDLE';
  }
}
function hud(t, post) {
  const s = SEQ[Math.round(t)], keyS = post + '|' + Math.round(t) + '|' + lang;
  if (keyS === lastHud) return; lastHud = keyS;
  $('post').textContent = post; $('post').className = post === 'COLLISION' || post === 'FAULT' || post === 'BOTTLENECK' ? 'clash' : '';
  $('chapNo').textContent = String(s.ch).padStart(2, '0') + ' / ' + (BUS.CHAPTERS.length - 1);
  $('chapName').textContent = s.card ? tr(s.card.kick) : tr(BUS.CHAPTERS[s.ch]); $('who').textContent = tr(UI.presents) + ' ' + tr(BUS.WHO[s.who]);
  document.body.classList.toggle('first', Math.round(t) === 0);
  ticks.forEach((el, i) => { el.className = i === s.ch ? 'on' : ''; });
}

// ---------- frame ----------
const v = new THREE.Vector3(), pos = new THREE.Vector3(), tgt = new THREE.Vector3(), ghost = $('ghost');
let t0 = 0, lastT = -1, last = performance.now(), frameNo = 0, shadowDue = true, panelOn = false, focusX = -1, lastDim = -1;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = now - last; last = now;
  lenis.raf(now);
  // after a scroll by wheel or touch, the state we stand on is where the scroll came to rest
  if (!lenis.isScrolling && now - navAt > 400) cur = cl(Math.round(lenis.scroll / step), 0, N - 1);
  if (!t0) t0 = now;
  const TT = cl(lenis.animatedScroll / step, 0, N - 1), t = innerOf(TT), time = now / 1000, intro = still ? 1 : cl((now - t0) / 2200);
  const k = Math.min(NS - 1, Math.floor(t)), f = t - k, kn = Math.min(NS - 1, k + 1), early = f < 0.1 || k === NS - 1, kc = early ? k : kn, qc = early ? 1 : Qof(t, kn);
  const changed = Math.abs(TT - lastT) > 1e-5; lastT = TT;
  const i0 = Math.min(N - 2, Math.floor(TT)), fr = TT - i0, near = SEQ[Math.round(TT)];
  // an act card covers the stage while it is up
  let cardA = 0; for (const j of [i0, i0 + 1]) if (SEQ[j].card) cardA = Math.max(cardA, 1 - cl((Math.abs(TT - j) - 0.2) / 0.28));
  // the closing read: each step moves one signal, by scroll
  if (board) board.endSteps = TT > J0 - 1 && TT < JF - 0.45 ? [seg(TT - (J0 - 1), 0.55, 0.98), seg(TT - J0, 0.08, 0.92), seg(TT - (J0 + 1), 0.08, 0.92)] : null;
  if (Math.round(TT) > 0 && !clock.started) { clock.started = true; clock.on = true; clock.t0 = now; }
  tick(now, Math.round(TT));

  if (changed || dirty) {
    copies.forEach((c, i) => {
      const o = 1 - cl((Math.abs(TT - i) - 0.2) / 0.28);
      if (Math.abs(o - c.o) < 0.002) return; c.o = o;
      c.el.style.visibility = o <= 0 ? 'hidden' : 'visible'; c.el.style.opacity = o.toFixed(3);
      c.el.style.transform = `translate3d(0,${((TT < i ? 1 : -1) * (1 - o) * 28).toFixed(1)}px,0)`;
    });
    ghost.style.opacity = (0.05 * (1 - cl(TT / 0.7))).toFixed(4); ghost.style.transform = `translate3d(0,${(-Math.min(TT, 1) * 60).toFixed(1)}px,0)`;
  }

  // the 2D sheet beside the copy
  const pk = panels.has(k), pn = panels.has(kn);
  let alpha = 0;
  if (early) { if (pk) alpha = k === NS - 1 || (pn && S[kn].morph) ? 1 : 1 - f / 0.1; } else if (pn) alpha = S[kn].morph && pk ? 1 : cl((f - 0.1) / 0.15);
  alpha *= 1 - cardA;
  const dimP = pk && pn ? 1 : pn ? io(cl(f / 0.3)) : pk ? 1 - io(cl((f - 0.06) / 0.35)) : 0, dim = Math.max(dimP, cardA);
  if (Math.abs(dim - lastDim) > 0.003) { lastDim = dim; dimEl.style.opacity = (0.9 * dim).toFixed(3); }
  let post;
  if (alpha > 0.01) { post = panels.draw(pctx, pw, ph, kc, qc, time, lang, still); panel.style.opacity = alpha.toFixed(3); panelOn = true; }
  else { if (panelOn) { panel.style.opacity = '0'; panelOn = false; } post = near.step != null ? STEP_POST[near.step] : near.card ? 'ACT ' + near.card.n : post3d(kc, qc, time); }
  hud(TT, post);
  if (!renderer) { dirty = false; return; }

  // nothing has changed and nothing moves by itself: leave the picture as it is
  const idle = !still && t < 0.6 && cardA < 0.9, hidden = dimP > 0.985 && !changed;
  const active = changed || dirty || intro < 1 || idle || ((board.busy || slots.busy) && !hidden);
  if (active) pace.movedAt = now;
  const moving = now - pace.movedAt < 260;
  if (!active && !moving) return;
  if (!active) { // the picture has just come to rest: draw it once more, sharp
    if (!setDpr(Math.min(devicePixelRatio || 1, TOP_DPR)) && !shadowDue) return;
  } else if (now - pace.born > 3000 && dt > 0 && dt < 250) {
    pace.frames.push(dt); if (pace.frames.length > 240) pace.frames.shift();
    pace.sum += dt; if (++pace.n >= 24) {
      const avg = pace.sum / pace.n; pace.n = 0; pace.sum = 0;
      if (avg > 21 && pace.level < STEPS.length - 1) { pace.level++; pace.good = 0; } else if (avg < 12 && pace.level > 0 && ++pace.good >= 4) { pace.level--; pace.good = 0; }
    }
    setDpr(Math.max(0.8, Math.min(devicePixelRatio || 1, TOP_DPR) * STEPS[pace.level]));
  }

  board.update(t, time, still, intro); slots.update(t, time, still);
  const EA = SEQ[i0], EB = SEQ[i0 + 1], hold = EB.card, raw = hold ? 0 : cl(fr), via = !hold && EB.step == null && EA.step == null ? VIA[EB.k] : null;
  let a = poseOf(EA), b = poseOf(hold ? EA : EB), e = io3(raw);
  if (via) { if (raw < via[0]) { b = POSE[via[1]]; e = io3(raw / via[0]); } else { a = POSE[via[1]]; e = io3((raw - via[0]) / (1 - via[0])); } }
  pos.set(mix(a[0], b[0], e), mix(a[1], b[1], e), mix(a[2], b[2], e)); tgt.set(mix(a[3], b[3], e), mix(a[4], b[4], e), mix(a[5], b[5], e));
  if (!still) { const sway = (1 - cl(t / 0.6)) + cl((TT - (N - 1.5)) / 0.5); pos.x += Math.sin(time * 0.28) * 0.9 * sway; pos.y += Math.sin(time * 0.21) * 0.25 * sway; if (TT > N - 1.5) board.busy = true; }
  const zoom = cl(1.95 / (W / H), 1, 3.2), shift = mix(a[6], b[6], e);
  pos.sub(tgt).multiplyScalar(zoom).add(tgt);
  cam.position.copy(pos); cam.lookAt(tgt);
  if (W >= 900) cam.setViewOffset(W, H, shift * W, 0, W, H); else cam.setViewOffset(W, H, 0, H * 0.2, W, H);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // the light and its shadow follow whichever board the camera is over
  const fx = tgt.x > SX / 2 ? SX : 0;
  if (fx !== focusX) { focusX = fx; key.position.set(fx - 8, 15, 9); key.target.position.set(fx, 0, 0); key.target.updateMatrixWorld(); shadowDue = true; }
  if (board.moving || slots.moving || dirty) shadowDue = true;
  // while things move, the shadows are redrawn on every third frame
  if (shadowDue && (!active || frameNo % 3 === 0)) { renderer.shadowMap.needsUpdate = true; shadowDue = board.moving || slots.moving; }
  frameNo++;

  const ci = Math.round(TT); if (ci !== plateFor) { plateFor = ci; const p = W >= 900 && copies[ci] ? copies[ci].el.querySelector('.plate') : null; plateR = p ? p.getBoundingClientRect() : null; }
  const kr = Math.round(t), list = dim > 0.3 ? [] : kr === 2 ? [...S[2].tags, 'gotMem', 'gotIo'] : S[kr].tags || [], d1 = Qof(t, 1);
  tags.forEach((g) => {
    let on = list.includes(g.id);
    if (on && kr === 1) { if (g.id === 'ctrl') on = d1 > 0.4; else if (g.id === 'addr') on = d1 > 0.55; else if (g.id === 'data') on = d1 > 0.7; }
    if (on && g.id === 'gotMem') on = Qof(t, 2) > 0.74 && t < 2.1; if (on && g.id === 'gotIo') on = Qof(t, 2) > 0.93 && t < 2.1;
    if (on && g.id === 'clash') on = Qof(t, 3) > 0.62; if (on && g.id === 'bpnew') on = Qof(t, 15) > 0.6;
    if (on && (g.id === 'master' || g.id === 'slave')) on = Qof(t, 24) > 0.88; if (on && g.id === 'arb') on = Qof(t, 23) > 0.1;
    if (on) {
      (g.id.startsWith('bp') ? slots : board).anchor(g.id, v).project(cam); on = v.z < 1;
      if (on) {
        let x = (v.x * 0.5 + 0.5) * W; const y = (-v.y * 0.5 + 0.5) * H - 17;
        // a label that would slide under the text plate moves sideways, to the plate's edge
        if (plateR && y > plateR.top - 6 && y - 36 < plateR.bottom + 6) {
          if (!g.w) g.w = g.el.offsetWidth; const hw = g.w / 2;
          if (plateR.left > W / 2) x = Math.min(x, plateR.left - 12 - hw); else x = Math.max(x, plateR.right + 12 + hw);
        }
        g.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`;
      }
    }
    if (on !== g.on) { g.on = on; g.el.classList.toggle('on', on); }
  });
  renderer.render(scene, cam);
  dirty = false;
}

render(); resize();
addEventListener('resize', resize); addEventListener('load', resize);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
requestAnimationFrame(frame);
// for looking at the stage from the browser console
window.__bus = { lenis, go, pace, stats() { const d = [...pace.frames].sort((x, y) => x - y), n = d.length || 1; return { frames: d.length, fps: +(1000 / (d.reduce((x, y) => x + y, 0) / n)).toFixed(1), p95: +(d[Math.floor(n * 0.95)] || 0).toFixed(1), dpr: +pace.dpr.toFixed(2), level: pace.level, calls: renderer ? renderer.info.render.calls : 0 }; } };
