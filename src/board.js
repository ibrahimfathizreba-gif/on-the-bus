// The stage: one circuit board with a processor, memory and I/O, joined by three buses.
// Bits travel as small cubes that carry their 0 or 1. Everything is a function of the scroll clock.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Label, M, MONO, TONE, bump, cl, contactShadow, io, io3, mix, out3, outBack, rbox, rnd, roundRect, roundedShape, seg, topPlane, unitPlane } from './kit.js';

// ---- floor plan (x to the right, z towards the viewer, the board's top face at y = 0) ----
const BW = 17.5, BD = 12.5, TH = 0.2;
export const MX = { cpu: -5.6, mem: 0, io: 5.6 };
const ARB_X = -2.75, ZA = -2.95;
const ZC = -3.9, HZ = -2.15, ZS = -1.95, X0 = -8.0, X1 = 8.0;
export const LANE = {
  ctrl: { n: 4, pitch: 0.2, z0: -1.05, w: 0.075, off: -1.8, tone: TONE.ctrl, pale: '#f8c9d8', name: 'CONTROL' },
  addr: { n: 16, pitch: 0.12, z0: 0.35, w: 0.05, off: -0.35, tone: TONE.addr, pale: '#c2e7fb', name: 'ADDRESS  A15–A0' },
  data: { n: 8, pitch: 0.2, z0: 3.0, w: 0.075, off: 1.5, tone: TONE.data, pale: '#fde7b0', name: 'DATA  D7–D0' },
};
const lineZ = (g, i) => LANE[g].z0 + i * LANE[g].pitch;
const laneMid = (g) => LANE[g].z0 + ((LANE[g].n - 1) * LANE[g].pitch) / 2;
const stubX = (m, g, i) => (m === 'arb' ? ARB_X : MX[m] + LANE[g].off) + (i - (LANE[g].n - 1) / 2) * LANE[g].pitch;
const Y_TR = 0.014, CUBE = 0.17;

// (rounded boxes have no index while plain boxes and cylinders do; mixed lists are brought to the same form first)
export const merged = (parts) => {
  if (parts.some((p) => !p.index) && parts.some((p) => p.index)) parts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const g = mergeGeometries(parts); parts.forEach((p) => p.dispose()); return g;
};
export const shadowed = (m, cast = true, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; return m; };

// Joins every plain mesh of a group into one mesh per material: far fewer things to draw on every frame.
export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), by = new Map(), gone = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep) return;
    const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!by.has(o.material)) by.set(o.material, []);
    by.get(o.material).push(g); gone.push(o);
  });
  gone.forEach((o) => o.parent.remove(o));
  by.forEach((list, mat) => group.add(shadowed(new THREE.Mesh(merged(list), mat))));
}

// ---------- the bit cubes: one instanced mesh for the bodies, one each for the printed 0s and 1s ----------
export class Cubes {
  constructor(max = 72) {
    this.group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.05, envMapIntensity: 0.7 });
    // each cube also glows faintly in its own colour, so it reads against the board
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )\n\ttotalEmissiveRadiance += vColor.rgb * 0.22;\n#endif');
    };
    this.bodies = new THREE.InstancedMesh(rbox(1, 1, 1, 0.2, 3), mat, max);
    this.bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bodies.castShadow = true; this.bodies.frustumCulled = false; this.bodies.count = 0;
    this.bodies.setColorAt(0, new THREE.Color(1, 1, 1)); this.bodies.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.bodies);
    this.digits = {};
    for (const v of ['0', '1']) {
      const L = new Label(128, 128, (g, w, h) => { g.font = `600 ${h * 0.8}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#10140f'; g.fillText(v, w / 2, h / 2 + 5); });
      const d = new THREE.InstancedMesh(unitPlane, new THREE.MeshBasicMaterial({ map: L.tex, transparent: true, toneMapped: false, depthWrite: false }), max);
      d.instanceMatrix.setUsage(THREE.DynamicDrawUsage); d.frustumCulled = false; d.count = 0;
      this.digits[v] = d; this.group.add(d);
    }
    this.max = max; this.n = 0; this.nd = { 0: 0, 1: 0 };
    this.m = new THREE.Matrix4(); this.m2 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
    this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
    // the digit sits on the top face, reading towards the viewer
    this.face = new THREE.Matrix4().compose(new THREE.Vector3(0, 0.502, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(0.74, 0.74, 1));
  }
  begin() { this.n = 0; this.nd[0] = 0; this.nd[1] = 0; }
  put(x, y, z, size, color, digit, rx = 0, ry = 0, rz = 0) {
    if (size <= 0.002 || this.n >= this.max) return;
    this.q.setFromEuler(this.e.set(rx, ry, rz));
    this.m.compose(this.p.set(x, y, z), this.q, this.s.set(size, size, size));
    this.bodies.setMatrixAt(this.n, this.m); this.bodies.setColorAt(this.n, color); this.n++;
    if (digit === '0' || digit === '1') { this.m2.multiplyMatrices(this.m, this.face); this.digits[digit].setMatrixAt(this.nd[digit]++, this.m2); }
  }
  end() {
    this.bodies.count = this.n; this.bodies.instanceMatrix.needsUpdate = true; this.bodies.instanceColor.needsUpdate = true;
    for (const v of ['0', '1']) { this.digits[v].count = this.nd[v]; this.digits[v].instanceMatrix.needsUpdate = true; }
  }
}

export class Board {
  constructor() {
    const m = M();
    this.group = new THREE.Group();
    this.anchors = {};
    this.endSteps = null; // set by the page while the closing read is stepped through: progress of [address, control, data]
    this.busy = false;   // something moves by time alone (not by scroll), so frames are still needed
    this.moving = false; // something that casts a shadow has moved
    this.tmp = new THREE.Object3D(); this.col = new THREE.Color(); this.col2 = new THREE.Color();
    this.tone = { data: new THREE.Color(TONE.data), addr: new THREE.Color(TONE.addr), ctrl: new THREE.Color(TONE.ctrl), clash: new THREE.Color(TONE.clash), white: new THREE.Color('#ffffff') };
    this.pale = { data: new THREE.Color(LANE.data.pale), addr: new THREE.Color(LANE.addr.pale), ctrl: new THREE.Color(LANE.ctrl.pale), clash: new THREE.Color('#f7b0b0') };
    this.o = { x: 0, z: 0 };

    // ---- the board: a green solder mask with its plan printed on it ----
    const body = new THREE.Mesh(
      new THREE.ExtrudeGeometry(roundedShape(BW, BD, 0.5), { depth: TH, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(0, -TH - 0.03, 0),
      new THREE.MeshStandardMaterial({ color: 0x0b4a33, roughness: 0.45, metalness: 0.1 }),
    );
    shadowed(body); this.group.add(body);
    const U = 2048 / BW;
    const paint = (mux) => (g, w, h) => {
      const X = (x) => (x + BW / 2) * U, Z = (z) => (z + BD / 2) * U;
      const gr = g.createRadialGradient(w * 0.45, h * 0.4, 100, w * 0.5, h * 0.5, w * 0.72);
      gr.addColorStop(0, '#11704d'); gr.addColorStop(1, '#0a4f37');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // fine routing on the inner layers: faint lines with 45 degree bends
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (let i = 0; i < 150; i++) {
        let x = -BW / 2 + 0.5 + rnd(i, 1) * (BW - 1), z = -BD / 2 + 0.4 + rnd(i, 2) * (BD - 0.8);
        g.strokeStyle = `rgba(52,160,112,${0.2 + rnd(i, 3) * 0.22})`; g.lineWidth = 2 + rnd(i, 4) * 2.5;
        g.beginPath(); g.moveTo(X(x), Z(z));
        for (let k = 0; k < 4; k++) {
          const dir = Math.floor(rnd(i, 5 + k) * 8) * (Math.PI / 4), len = 0.3 + rnd(i, 9 + k) * 1.5;
          x = cl(x + Math.cos(dir) * len, -BW / 2 + 0.4, BW / 2 - 0.4); z = cl(z + Math.sin(dir) * len, -BD / 2 + 0.4, BD / 2 - 0.4);
          g.lineTo(X(x), Z(z));
        }
        g.stroke();
        g.fillStyle = 'rgba(214,178,94,.55)'; g.beginPath(); g.arc(X(x), Z(z), 4.5, 0, 7); g.fill();
        g.fillStyle = '#0a4f37'; g.beginPath(); g.arc(X(x), Z(z), 1.8, 0, 7); g.fill();
      }
      // each bus has its lane, tinted in the bus's colour, with its tracks marked out
      for (const k of Object.keys(LANE)) {
        if (mux && k === 'addr') continue;
        const L = LANE[k], za = L.z0 - 0.2, zb = L.z0 + (L.n - 1) * L.pitch + 0.2;
        g.fillStyle = '#083e2b'; roundRect(g, X(X0 - 0.3), Z(za), (X1 - X0 + 0.6) * U, (zb - za) * U, 14); g.fill();
        g.globalAlpha = 0.2; g.fillStyle = L.tone; roundRect(g, X(X0 - 0.3), Z(za), (X1 - X0 + 0.6) * U, (zb - za) * U, 14); g.fill(); g.globalAlpha = 1;
        g.strokeStyle = 'rgba(244,247,240,.16)'; g.lineWidth = Math.max(2, L.w * U * 0.5);
        for (let i = 0; i < L.n; i++) { g.beginPath(); g.moveTo(X(X0), Z(lineZ(k, i))); g.lineTo(X(X1), Z(lineZ(k, i))); g.stroke(); }
        g.font = `600 27px ${MONO}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(244,247,240,.92)';
        g.fillText(mux && k === 'data' ? 'ADDRESS / DATA  AD7–AD0' : L.name, X(X0 - 0.25), Z(za) - 12);
        g.fillStyle = L.tone; g.fillRect(X(X0 - 0.25), Z(za) - 46, 34, 6);
      }
      // silkscreen: outlines and names of the parts
      g.strokeStyle = 'rgba(244,247,240,.8)'; g.lineWidth = 3.5; g.fillStyle = 'rgba(244,247,240,.92)'; g.font = `600 27px ${MONO}`;
      const part = (name, x, z, ww, dd) => { roundRect(g, X(x - ww / 2), Z(z - dd / 2), ww * U, dd * U, 16); g.stroke(); g.fillText(name, X(x - ww / 2) + 6, Z(z - dd / 2) - 12); };
      part('U1  CPU 8080', MX.cpu, ZC, 3.9, 3.9); part('DIMM1–2  MEMORY 64K', MX.mem, ZC, 4.5, 2.5); part('J1–J2  I/O', MX.io, ZC - 0.2, 4.2, 3.6);
      g.font = `500 23px ${MONO}`; g.fillStyle = 'rgba(244,247,240,.6)';
      g.fillText('BUS-01  REV C     CS317  COMPUTER ORGANIZATION & ARCHITECTURE', X(-BW / 2 + 0.7), Z(BD / 2 - 0.5));
    };
    const plan = new Label(2048, Math.round(BD * U), paint(false)), planMux = new Label(2048, Math.round(BD * U), paint(true));
    const top = new THREE.Mesh(new THREE.ShapeGeometry(roundedShape(BW, BD, 0.5), 8), new THREE.MeshStandardMaterial({ map: plan.tex, roughness: 0.36, metalness: 0.12 }));
    const uv = top.geometry.attributes.uv, ps = top.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (ps.getX(i) + BW / 2) / BW, (ps.getY(i) + BD / 2) / BD);
    top.rotation.x = -Math.PI / 2; top.position.y = 0.001; top.receiveShadow = true; this.group.add(top);
    // the same board printed for multiplexed lines (one shared lane), faded in over the first while that state is on
    this.topMux = new THREE.Mesh(top.geometry, new THREE.MeshStandardMaterial({ map: planMux.tex, roughness: 0.36, metalness: 0.12, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 }));
    this.topMux.rotation.x = -Math.PI / 2; this.topMux.position.y = 0.002; this.topMux.receiveShadow = true; this.topMux.visible = false; this.group.add(this.topMux);
    const holes = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) holes.push(new THREE.TorusGeometry(0.2, 0.06, 8, 24).rotateX(Math.PI / 2).translate(sx * (BW / 2 - 0.55), 0.012, sz * (BD / 2 - 0.55)));
    this.group.add(new THREE.Mesh(merged(holes), m.gold));
    const cs = contactShadow(BW, BD, 0.42, 14); cs.position.y = -TH - 0.3; this.group.add(cs);

    this.buildParts(m);
    this.buildBuses(m);

    this.cubes = new Cubes(); this.group.add(this.cubes.group);
    // the ring thrown out when two signals collide
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), new THREE.MeshBasicMaterial({ color: TONE.clash, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false; this.group.add(this.ring);

    const A = (k, x, y, z) => { this.anchors[k] = new THREE.Vector3(x, y, z); };
    A('cpu', MX.cpu, 0.75, ZC); A('mem', MX.mem, 1.45, ZC); A('io', MX.io, 1.35, ZC - 0.6);
    A('master', MX.cpu, 0.75, ZC); A('slave', MX.mem, 1.45, ZC);
    A('ctrl', -2.78, 0.06, laneMid('ctrl')); A('addr', -2.78, 0.06, laneMid('addr')); A('data', -2.78, 0.06, laneMid('data')); A('mux', -2.78, 0.06, laneMid('data'));
    A('clash', (stubX('mem', 'data', 3.5) + stubX('io', 'data', 3.5)) / 2, 0.9, laneMid('data'));
    A('gotMem', stubX('mem', 'data', 3.5), 0.3, HZ); A('gotIo', stubX('io', 'data', 3.5), 0.3, HZ);
    A('arb', ARB_X, 0.5, -3.6);
  }

  buildParts(m) {
    const add = (mesh, g) => { g.add(shadowed(mesh)); return mesh; };
    const at = (mesh, x, y, z) => { mesh.position.set(x, y, z); return mesh; };
    const keep = (mesh) => { mesh.userData.keep = true; return mesh; };
    const leads = (g, n, half, len, y) => {
      const im = new THREE.InstancedMesh(rbox(0.11, 0.05, len, 0.015, 1), m.gold.clone(), n * 4);
      let k = 0;
      for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) {
        const u = -half + 0.25 + (i * (half * 2 - 0.5)) / (n - 1), e = half + len / 2 - 0.06;
        this.tmp.position.set(s < 2 ? u : (s === 2 ? -e : e), y, s < 2 ? (s === 0 ? -e : e) : u);
        this.tmp.rotation.set(0, s < 2 ? 0 : Math.PI / 2, 0); this.tmp.scale.set(1, 1, 1); this.tmp.updateMatrix(); im.setMatrixAt(k++, this.tmp.matrix);
      }
      im.castShadow = true; g.add(im);
    };
    const printed = (w, h, draw, sx, sz) => keep(topPlane(sx, sz, new THREE.MeshBasicMaterial({ map: new Label(w, h, draw).tex, transparent: true, depthWrite: false, toneMapped: false })));

    // ---- processor: a socket with gold leads, and a brushed metal lid ----
    const cpu = new THREE.Group(); cpu.position.set(MX.cpu, 0, ZC);
    add(at(new THREE.Mesh(rbox(3.3, 0.16, 3.3, 0.05, 2), m.ceramic), 0, 0.08, 0), cpu);
    leads(cpu, 15, 1.65, 0.32, 0.045);
    add(at(new THREE.Mesh(rbox(2.85, 0.09, 2.85, 0.03, 2), m.dimm), 0, 0.2, 0), cpu);
    add(at(new THREE.Mesh(rbox(2.25, 0.26, 2.25, 0.09, 4), m.lid), 0, 0.37, 0), cpu);
    cpu.add(at(printed(512, 512, (g, w, h) => {
      g.fillStyle = 'rgba(38,44,52,.78)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `600 132px ${MONO}`; g.fillText('8080', w / 2, h * 0.44);
      g.font = `500 30px ${MONO}`; g.fillText('16-BIT ADDRESS', w / 2, h * 0.64); g.fillText('8-BIT DATA', w / 2, h * 0.72);
      g.beginPath(); g.arc(w * 0.14, h * 0.86, 13, 0, 7); g.fill();
    }, 2.0, 2.0), 0, 0.502, 0));
    const capMat = new THREE.MeshStandardMaterial({ color: 0xc9a56a, roughness: 0.6, metalness: 0.1 });
    for (const z of [1.3, -1.3]) for (let i = 0; i < 6; i++) add(at(new THREE.Mesh(rbox(0.2, 0.07, 0.1, 0.02, 1), capMat), -1.25 + i * 0.5, 0.28, z), cpu);
    bake(cpu);

    // ---- memory: two modules standing in their slots ----
    const mem = new THREE.Group(); mem.position.set(MX.mem, 0, ZC);
    for (const dz of [-0.55, 0.55]) {
      add(at(new THREE.Mesh(rbox(3.95, 0.26, 0.3, 0.05, 2), m.black), 0, 0.13, dz), mem);
      for (const sx of [-1, 1]) add(at(new THREE.Mesh(rbox(0.2, 0.52, 0.36, 0.05, 2), m.plastic), sx * 2.03, 0.3, dz), mem);
      add(at(new THREE.Mesh(rbox(3.62, 1.02, 0.06, 0.02, 1), m.dimm), 0, 0.74, dz), mem);
      add(at(new THREE.Mesh(rbox(3.5, 0.1, 0.066, 0.01, 1), m.gold), 0, 0.31, dz), mem);
      for (let i = 0; i < 8; i++) add(at(new THREE.Mesh(rbox(0.33, 0.5, 0.035, 0.012, 1), m.black), -1.47 + i * 0.42, 0.8, dz + 0.045), mem);
    }
    bake(mem);

    // ---- input / output: port housings at the edge, and their controller chip ----
    const ioG = new THREE.Group(); ioG.position.set(MX.io, 0, ZC - 0.2);
    add(at(new THREE.Mesh(rbox(1.35, 1.0, 1.5, 0.06, 3), m.steel), -0.95, 0.5, -0.95), ioG);
    add(at(new THREE.Mesh(rbox(1.05, 1.2, 1.35, 0.06, 3), m.steel), 0.45, 0.6, -1.0), ioG);
    add(at(new THREE.Mesh(rbox(0.5, 0.7, 1.2, 0.06, 3), m.black), 1.45, 0.35, -1.05), ioG);
    add(at(new THREE.Mesh(rbox(1.15, 0.11, 1.15, 0.03, 2), m.black), 0, 0.055, 0.85), ioG);
    const ioLeads = new THREE.Group(); ioLeads.position.set(0, 0, 0.85); leads(ioLeads, 7, 0.575, 0.22, 0.03); ioG.add(ioLeads);
    ioG.add(at(printed(256, 256, (g, w, h) => { g.fillStyle = 'rgba(220,226,232,.75)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 44px ${MONO}`; g.fillText('I/O', w / 2, h * 0.42); g.font = `500 26px ${MONO}`; g.fillText('CONTROLLER', w / 2, h * 0.62); }, 1.0, 1.0), 0, 0.112, 0.85));
    bake(ioG);

    // ---- the bus controller: it only joins the board in the chapter on arbitration ----
    const arb = new THREE.Group(); arb.position.set(ARB_X, 0, -3.6); arb.visible = false;
    add(at(new THREE.Mesh(rbox(1.3, 0.12, 1.3, 0.03, 2), m.black), 0, 0.06, 0), arb);
    leads(arb, 8, 0.65, 0.22, 0.03);
    arb.add(at(printed(256, 256, (g, w, h) => { g.fillStyle = 'rgba(240,160,190,.95)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 46px ${MONO}`; g.fillText('BUS', w / 2, h * 0.4); g.font = `600 34px ${MONO}`; g.fillText('ARBITER', w / 2, h * 0.62); }, 1.15, 1.15), 0, 0.122, 0));
    bake(arb);

    // ---- the row of pins where each part meets the buses ----
    const fixed = new THREE.Group(), pins = [];
    for (const k of Object.keys(MX)) {
      add(at(new THREE.Mesh(rbox(4.75, 0.14, 0.36, 0.05, 2), m.black), MX[k] + 0.05, 0.07, HZ), fixed);
      for (const g of Object.keys(LANE)) for (let i = 0; i < LANE[g].n; i++) pins.push(new THREE.BoxGeometry(LANE[g].w * 0.9, 0.05, 0.14).translate(stubX(k, g, i), 0.15, HZ));
    }
    fixed.add(new THREE.Mesh(merged(pins), m.gold));

    // ---- small parts that make it a board: capacitors, a crystal, rows of resistors ----
    const cans = [], tops = [];
    const can = (x, z, r = 0.17, h = 0.44) => { cans.push(new THREE.CylinderGeometry(r, r, h, 16).translate(x, h / 2, z)); tops.push(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.012, 16).translate(x, h + 0.006, z)); };
    for (let i = 0; i < 4; i++) can(-8.0 + i * 0.46, -5.55);
    can(-3.2, -5.4, 0.22, 0.56); can(-2.65, -5.4, 0.22, 0.56); can(2.95, -5.5); can(3.4, -5.5); can(8.1, -1.6, 0.14, 0.34); can(8.1, -1.15, 0.14, 0.34);
    fixed.add(shadowed(new THREE.Mesh(merged(cans), m.can)), new THREE.Mesh(merged(tops), m.steel));
    add(at(new THREE.Mesh(rbox(0.62, 0.2, 0.26, 0.1, 3), m.steel), 2.85, 0.1, -2.75), fixed);
    const chip = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.5, metalness: 0.1 });
    for (let i = 0; i < 7; i++) add(at(new THREE.Mesh(rbox(0.2, 0.05, 0.1, 0.01, 1), chip), 2.75, 0.025, -4.6 + i * 0.2), fixed);
    for (let i = 0; i < 6; i++) add(at(new THREE.Mesh(rbox(0.1, 0.05, 0.2, 0.01, 1), chip), -7.6 + i * 0.16, 0.025, 5.3), fixed);
    bake(fixed); this.group.add(fixed);

    // a status light beside each row of pins
    this.led = {};
    for (const k of Object.keys(MX)) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xe9ece6, roughness: 0.3, emissive: new THREE.Color(0, 0, 0), emissiveIntensity: 1 });
      const bulb = at(new THREE.Mesh(rbox(0.16, 0.09, 0.16, 0.04, 2), mat), MX[k] - 2.12, 0.185, HZ);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: m.glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
      halo.position.set(MX[k] - 2.12, 0.3, HZ); halo.scale.set(1.1, 1.1, 1);
      this.group.add(bulb, halo); this.led[k] = { mat, halo, a: 0, c: new THREE.Color() };
    }
    this.parts = { cpu, mem, io: ioG, arb };
    this.group.add(cpu, mem, ioG, arb);
  }

  buildBuses(m) {
    this.bus = {};
    for (const k of Object.keys(LANE)) {
      const L = LANE[k], lines = [], stubs = [], vias = [];
      const mat = m.gold.clone(); mat.emissive = new THREE.Color(L.tone); mat.emissiveIntensity = 0;
      // the branches run under the solder mask, so they show as lighter green, not bare gold
      const under = new THREE.MeshStandardMaterial({ color: 0x2c9a6c, roughness: 0.5, metalness: 0.15, emissive: new THREE.Color(L.tone), emissiveIntensity: 0 });
      for (let i = 0; i < L.n; i++) {
        lines.push(new THREE.BoxGeometry(X1 - X0, 0.024, L.w).translate((X1 - X0) / 2, Y_TR, lineZ(k, i)));
        for (const mk of Object.keys(MX)) {
          const len = lineZ(k, i) - ZS;
          stubs.push(new THREE.BoxGeometry(L.w * 0.62, 0.012, len).translate(stubX(mk, k, i), 0.007, len / 2));
          vias.push(new THREE.CylinderGeometry(L.w * 0.75, L.w * 0.75, 0.034, 12).translate(stubX(mk, k, i), Y_TR + 0.004, lineZ(k, i)));
        }
      }
      const line = new THREE.Mesh(merged(lines), mat); line.position.x = X0;
      const stub = new THREE.Mesh(merged(stubs), under); stub.position.z = ZS;
      const via = new THREE.Mesh(merged(vias), mat);
      line.receiveShadow = stub.receiveShadow = true;
      const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: m.glow, color: L.tone, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
      head.position.set(X0, 0.12, laneMid(k)); head.scale.setScalar((L.n * L.pitch + 0.6) * 1.5); head.visible = false;
      this.group.add(line, stub, via, head);
      this.bus[k] = { mat, under, line, stub, via, head, glow: 0 };
    }
    // the controller's own branches to the control lines
    const as = [];
    for (let i = 0; i < 4; i++) { const len = lineZ('ctrl', i) - ZA; as.push(new THREE.BoxGeometry(LANE.ctrl.w * 0.62, 0.012, len).translate(stubX('arb', 'ctrl', i), 0.007, len / 2)); }
    this.arbStub = new THREE.Mesh(merged(as), this.bus.ctrl.under); this.arbStub.position.z = ZA; this.arbStub.visible = false; this.group.add(this.arbStub);
  }

  anchor(k, out) { return out.copy(this.anchors[k]); }
  light(k, tone, a) { const L = this.led[k]; if (a > L.a) { L.a = a; L.c.copy(tone); } }

  // where a bit is, u of the way from one part to another along line i of bus g
  travel(g, i, from, to, u) {
    const o = this.o, z = lineZ(g, i), xa = stubX(from, g, i), open = to === 'end', xb = open ? X1 - 0.3 : stubX(to, g, i);
    const z0 = from === 'arb' ? ZA : ZS, z1 = to === 'arb' ? ZA : ZS;
    if (u < 0.25) { o.x = xa; o.z = mix(z0, z, io(u / 0.25)); }
    else if (open) { o.x = mix(xa, xb, (u - 0.25) / 0.75); o.z = z; }
    else if (u < 0.75) { o.x = mix(xa, xb, io((u - 0.25) / 0.5)); o.z = z; }
    else { o.x = xb; o.z = mix(z, z1, io((u - 0.75) / 0.25)); }
  }
  // one parallel wave of bits from part to part. only: draw only the lines whose bit is 1 (single control signals).
  wave(g, from, to, u, val, alpha = 1, opt = {}) {
    if (u <= 0 || u >= 1 || alpha <= 0) return;
    const L = LANE[g], n = L.n, size = g === 'addr' ? 0.1 : CUBE, tone = opt.tone || this.tone[g], pale = opt.pale || this.pale[g];
    const grow = outBack(seg(u, 0, 0.09)) * (1 - seg(u, 0.92, 1)) * alpha, y = 0.03 + size / 2 + 0.05 * bump(seg(u, 0, 0.25)) + 0.05 * bump(seg(u, 0.75, 1));
    for (let i = 0; i < n; i++) {
      const bit = (val >> (n - 1 - i)) & 1;
      if (opt.only && !bit) continue;
      this.travel(g, i, from, to, u);
      this.cubes.put(this.o.x, y, this.o.z, size * grow, bit ? tone : pale, opt.only ? '' : String(bit));
    }
    this.bus[g].glow += 0.5 * bump(u) * alpha;
    if (opt.tint) this.tint = Math.max(this.tint, bump(u) * alpha);
  }

  // t: the scroll clock (state index + progress). Q(k): 0..1 while moving into state k.
  update(t, time, still, intro = 1) {
    const Q = (k) => (k <= 0 ? 1 : cl((t - (k - 1) - 0.1) / 0.8));
    const A = (k) => (t <= k ? (t > k - 1 ? 1 : 0) : 1 - cl((t - k) / 0.12)); // state k's moving parts fade as soon as we leave it
    const R = (a, b) => io(cl(t - (a - 1))) * (1 - io(cl(t - b)));          // 1 while inside states a..b
    const T = this.tone, cubes = this.cubes; cubes.begin();
    for (const k of Object.keys(this.led)) this.led[k].a = 0;
    for (const k of Object.keys(this.bus)) this.bus[k].glow = 0;
    this.tint = 0; this.busy = intro < 1;
    let dataTone = T.data, bumpMem = 0, bumpIo = 0, bumpCpu = 0, q, a;
    // once a state has played and stays on screen, its signals play again and again: a short rest, then the whole move
    const since = this.since || (this.since = {}), qEff = this.qEff || (this.qEff = {});
    const LOOP = (k, q, a, period = 3.6, rest = 0.9) => {
      if (still || a <= 0 || q < 1) { if (q < 1) since[k] = null; qEff[k] = q; return q; }
      if (since[k] == null) since[k] = time;
      const c = (time - since[k]) % period, r = c < rest ? 1 : (c - rest) / (period - rest);
      this.busy = true; qEff[k] = r; return r;
    };

    // ---- 01: the copper is laid, lane by lane, then the branches to each part ----
    const d = Q(1), addrGone = R(21, 21);
    this.topMux.visible = addrGone > 0.002; this.topMux.material.opacity = addrGone;
    [['ctrl', 0], ['addr', 0.14], ['data', 0.28]].forEach(([k, o]) => {
      const b = this.bus[k]; let la = io3(seg(d, o, o + 0.42)), s = io3(seg(d, o + 0.3, o + 0.62)); const v = outBack(seg(d, o + 0.56, o + 0.72));
      if (k === 'addr') { la *= 1 - addrGone; s *= 1 - addrGone; }
      b.line.visible = la > 0.001; b.line.scale.x = Math.max(la, 1e-4);
      b.stub.visible = s > 0.001; b.stub.scale.z = Math.max(s, 1e-4);
      b.via.visible = v > 0.01 && (k !== 'addr' || addrGone < 0.5); b.via.scale.y = Math.max(v, 1e-3);
      b.glow += 0.5 * bump(seg(d, o, o + 0.8)); // warm while it is being laid
      const run = seg(d, o, o + 0.42); b.head.visible = run > 0 && run < 1; b.head.position.x = X0 + la * (X1 - X0); b.head.material.opacity = Math.sqrt(bump(run)) * 0.9;
    });

    // ---- 01: the processor sends one byte; every part on the bus receives it ----
    const a2 = A(2), q2 = LOOP(2, Q(2), a2, 6.6, 1.3);
    if (a2 > 0 && q2 > 0) {
      const BYTE = 0xb2, y = 0.03 + CUBE / 2, pace = (r) => r * r * (3 - 2 * r) * 0.35 + r * 0.65;
      for (let i = 0; i < 8; i++) {
        const bit = (BYTE >> (7 - i)) & 1, z = lineZ('data', i), xc = stubX('cpu', 'data', i), col = bit ? T.data : this.pale.data;
        const pop = outBack(seg(q2, 0.01 + i * 0.006, 0.1 + i * 0.006)), gone = 1 - seg(q2, 0.9, 0.97);
        const down = io(seg(q2, 0.09, 0.3)), run = seg(q2, 0.3, 0.92), x = mix(xc, X1 - 0.3, pace(run));
        cubes.put(x, y + 0.05 * bump(down) + 0.02 * Math.sin(run * 40 + i), mix(ZS, z, down), CUBE * pop * gone * a2, col, String(bit));
        // as the byte passes each part, a copy of it turns up that part's branch
        for (const mk of ['mem', 'io']) {
          // the last part sits near the end of the lane, so its copy climbs over a shorter run and still arrives
          const xs = stubX(mk, 'data', i), xe = X1 - 0.3, x0 = Math.min(xs, xe - 0.45), u = seg(x, x0 - 0.05, x0 + Math.min(2.6, xe - 0.05 - x0));
          if (run > 0 && x >= x0 && u < 1) cubes.put(xs, y, mix(z, ZS, io(u)), CUBE * (1 - seg(u, 0.86, 1)) * a2, col, String(bit));
        }
      }
      const xNow = mix(stubX('cpu', 'data', 4), X1 - 0.3, pace(seg(q2, 0.3, 0.92))), xm = stubX('mem', 'data', 4), xi = stubX('io', 'data', 4);
      const sm = Math.min(2.6, X1 - 0.35 - xm), si = Math.min(2.6, X1 - 0.35 - xi);
      bumpMem = bump(seg(xNow, xm + sm * 0.77, xm + sm * 1.04)); bumpIo = bump(seg(xNow, xi + si * 0.75, xi + si)); bumpCpu = bump(seg(q2, 0, 0.14));
      this.bus.data.glow += 0.55 * bump(seg(q2, 0.05, 0.98)) * a2;
      this.light('cpu', T.data, a2 * (q2 < 0.9 ? 1 : 0)); this.light('mem', T.data, a2 * seg(xNow, xm + sm * 0.85, xm + sm)); this.light('io', T.data, a2 * seg(xNow, xi + si * 0.85, xi + si));
    }

    // ---- 01: memory and I/O send in the same moment; the two bytes meet and wreck each other ----
    const a3r = A(3), arr3 = Q(3) >= 1; let q3 = 0, a3 = a3r;
    if (!arr3) since[3] = null;
    else if (still) q3 = 1;
    else { if (since[3] == null) since[3] = time; const c = time - since[3] - 0.8; if (c > 0) { const cc = c % 10.6; q3 = Math.min(1, cc / 7.4); a3 = a3r * (1 - seg(cc, 10.2, 10.6)); } this.busy = true; }
    qEff[3] = q3;
    this.ring.visible = false;
    if (a3 > 0 && q3 > 0) {
      const hit = 0.6, p = seg(q3, hit, 1), y = 0.03 + CUBE / 2, red = seg(p, 0, 0.1);
      for (let i = 0; i < 8; i++) {
        const z = lineZ('data', i), xm = stubX('mem', 'data', i), xi = stubX('io', 'data', i), midX = (xm + xi) / 2;
        const down = io(seg(q3, 0.08, 0.3)), r = seg(q3, 0.3, hit), run = r * r; // gathering speed into the hit
        for (let n = 0; n < 2; n++) {
          const xs = n ? xi : xm, side = n ? 1 : -1, bit = ((n ? 0x6d : 0xb2) >> (7 - i)) & 1, k = i * 2 + n, pop = outBack(seg(q3, 0.01 + i * 0.006, 0.1 + i * 0.006));
          this.col.copy(bit ? T.data : this.pale.data).lerp(bit ? T.clash : this.pale.clash, red);
          let x = mix(xs, midX + side * 0.1, run), yy = y + 0.05 * bump(down), zz = mix(ZS, z, down), rx = 0, ry = 0, rz = 0;
          if (p > 0) { // thrown back, tumbling, then lying where it fell
            const e = out3(p), h = 0.35 + rnd(k, 1) * 0.75, pp = Math.min(1, p * 1.25), hop = Math.abs(Math.sin(Math.PI * pp * 1.5)) * Math.pow(1 - pp, 1.1);
            x += side * (0.12 + rnd(k, 2) * 0.95) * e; zz += (rnd(k, 3) - 0.5) * 0.7 * e; yy = y + h * hop;
            rx = (rnd(k, 4) - 0.5) * 0.7 * e + hop * 2.2 * (rnd(k, 7) - 0.5); ry = (rnd(k, 5) - 0.5) * 2.6 * e; rz = (rnd(k, 6) - 0.5) * 0.7 * e - side * hop * 1.6;
          }
          cubes.put(x, yy, zz, CUBE * pop * a3, this.col, String(bit), rx, ry, rz);
        }
      }
      // the lane flashes red at the hit, then settles to a steady red
      this.bus.data.glow += (0.45 * seg(q3, 0.1, hit) * (1 - red) + red * (1.1 * (1 - out3(p)) + 0.55)) * a3;
      dataTone = this.col2.copy(T.data).lerp(T.clash, red * a3);
      this.light('mem', dataTone, a3); this.light('io', dataTone, a3);
      bumpMem = bumpIo = bump(seg(q3, 0, 0.14));
      if (p > 0 && p < 0.5) { const e = out3(p / 0.5); this.ring.visible = true; this.ring.position.copy(this.anchors.clash).setY(0.06); this.ring.scale.setScalar(0.3 + e * 3.2); this.ring.material.opacity = (1 - e) * 0.8 * a3; }
    }

    // ---- 02: one byte from memory to the processor ----
    q = Q(4); a = A(4);
    q = LOOP(4, q, a, 5.4, 1.3);
    this.wave('data', 'mem', 'cpu', q / 0.92, 0xb2, a);
    if (a > 0) { this.light('mem', T.data, a * (q > 0 && q < 0.85 ? 1 : 0)); this.light('cpu', T.data, a * seg(q, 0.84, 0.9)); bumpMem += bump(seg(q, 0, 0.12)) * a; bumpCpu += bump(seg(q, 0.84, 0.98)) * a; }

    // ---- 03: the address 2A40 from the processor to memory ----
    a = A(7); q = LOOP(7, Q(7), a, 5.4, 1.3);
    this.wave('addr', 'cpu', 'mem', q / 0.92, 0x2a40, a);
    if (a > 0) { this.light('cpu', T.addr, a * (q > 0 && q < 0.85 ? 1 : 0)); this.light('mem', T.addr, a * seg(q, 0.84, 0.9)); bumpCpu += bump(seg(q, 0, 0.12)) * a; bumpMem += bump(seg(q, 0.84, 0.98)) * a; }

    // ---- 04: the control lines, one signal after another ----
    a = A(9); q = LOOP(9, Q(9), a, 5.2, 1.1);
    for (let i = 0; i < 4; i++) this.wave('ctrl', 'cpu', 'end', cl(q * 1.5 - i * 0.17), 8 >> i, a, { only: true });

    // ---- 05: to send: get the bus first, then move the data ----
    a = A(12); q = LOOP(12, Q(12), a, 7.6, 1.2);
    if (a > 0) {
      this.wave('ctrl', 'io', 'cpu', q / 0.26, 4, a, { only: true }); this.wave('ctrl', 'cpu', 'io', (q - 0.26) / 0.22, 2, a, { only: true, tone: T.white });
      this.wave('data', 'io', 'mem', (q - 0.5) / 0.46, 0x6d, a);
      this.light('io', q < 0.5 ? T.ctrl : T.data, a * (q > 0 && q < 0.93 ? 1 : 0)); this.light('cpu', T.ctrl, a * (q > 0.2 && q < 0.48 ? 1 : 0)); this.light('mem', T.data, a * seg(q, 0.9, 0.95));
      bumpIo += (bump(seg(q, 0, 0.1)) + bump(seg(q, 0.5, 0.6))) * a; bumpMem += bump(seg(q, 0.9, 1)) * a;
    }
    // ---- 05: to request: the address and "read" go out, the data comes back ----
    a = A(13); q = LOOP(13, Q(13), a, 8.6, 1.2);
    if (a > 0) {
      this.wave('ctrl', 'cpu', 'end', q / 0.11, 4, a, { only: true }); this.wave('ctrl', 'cpu', 'end', (q - 0.1) / 0.1, 2, a, { only: true, tone: T.white });
      this.light('cpu', T.ctrl, a * (q > 0 && q < 0.2 ? 1 : 0));
      q = (q - 0.2) / 0.8;
      this.wave('addr', 'cpu', 'mem', q / 0.44, 0x2a40, a); this.wave('ctrl', 'cpu', 'mem', (q - 0.05) / 0.44, 8, a, { only: true });
      this.wave('data', 'mem', 'cpu', (q - 0.53) / 0.45, 0xb2, a);
      this.light('cpu', q < 0.5 ? T.addr : T.data, a * ((q > 0 && q < 0.45) || q > 0.94 ? 1 : 0)); this.light('mem', T.data, a * (q > 0.42 && q < 0.9 ? 1 : 0));
      bumpCpu += (bump(seg(q, 0, 0.1)) + bump(seg(q, 0.92, 1))) * a; bumpMem += bump(seg(q, 0.42, 0.56)) * a;
    }

    // ---- 09: dedicated lines carry address and data at once ----
    a = A(20); q = LOOP(20, Q(20), a, 5.4, 1.3);
    this.wave('addr', 'cpu', 'mem', q / 0.92, 0x2a40, a); this.wave('data', 'cpu', 'mem', q / 0.92, 0xb2, a);
    // ---- 09: multiplexed lines carry the address first, then the data ----
    a = A(21); q = LOOP(21, Q(21), a, 6.8, 1.3);
    if (a > 0) { this.wave('data', 'cpu', 'mem', (q - 0.15) / 0.38, 0x40, a, { tone: T.addr, pale: this.pale.addr, tint: true }); this.wave('data', 'cpu', 'mem', (q - 0.57) / 0.4, 0xb2, a); }

    // ---- 10: two parts ask for the bus at once ----
    a = A(22); q = LOOP(22, Q(22), a, 4.6, 1.0);
    if (a > 0 && q > 0) {
      this.wave('ctrl', 'cpu', 'mem', q / 0.9, 4, a, { only: true }); this.wave('ctrl', 'io', 'mem', q / 0.9, 4, a, { only: true });
      this.light('cpu', T.ctrl, a); this.light('io', T.ctrl, a); this.bus.ctrl.glow += 0.25 * a;
    }
    // ---- 10: centralized: the controller grants one, then the other ----
    const arb = R(23, 23);
    this.parts.arb.visible = this.arbStub.visible = arb > 0.01;
    if (arb > 0.01) { this.parts.arb.position.y = (1 - out3(seg(arb, 0.1, 0.9))) * 3; this.arbStub.scale.z = Math.max(io3(seg(arb, 0.5, 1)), 1e-4); }
    a = A(23); q = LOOP(23, Q(23), a, 7.0, 1.3);
    if (a > 0) {
      this.wave('ctrl', 'cpu', 'arb', (q - 0.12) / 0.26, 4, a, { only: true }); this.wave('ctrl', 'io', 'arb', (q - 0.12) / 0.26, 4, a, { only: true });
      this.wave('ctrl', 'arb', 'cpu', (q - 0.4) / 0.24, 2, a, { only: true, tone: T.white }); this.wave('ctrl', 'arb', 'io', (q - 0.7) / 0.26, 2, a, { only: true, tone: T.white });
      this.light('cpu', T.ctrl, a * (q > 0.62 && q < 0.72 ? 1 : 0)); this.light('io', T.ctrl, a * seg(q, 0.94, 0.97));
      bumpCpu += bump(seg(q, 0.6, 0.72)) * a; bumpIo += bump(seg(q, 0.93, 1)) * a;
    }
    // ---- 10: distributed: the parts settle it between themselves ----
    a = A(24); q = LOOP(24, Q(24), a, 6.0, 1.3);
    if (a > 0) {
      this.wave('ctrl', 'cpu', 'io', q / 0.42, 4, a, { only: true }); this.wave('ctrl', 'io', 'cpu', (q - 0.45) / 0.42, 2, a, { only: true, tone: T.white });
      this.light('cpu', T.ctrl, a * seg(q, 0.85, 0.9)); this.light('io', T.ctrl, a * (q > 0.4 && q < 0.8 ? 0.7 : 0)); bumpCpu += bump(seg(q, 0.84, 1)) * a;
    }

    // ---- 12: address out, data back ----
    a = A(28); q = LOOP(28, Q(28), a, 6.0, 1.3);
    this.wave('addr', 'cpu', 'mem', q / 0.46, 0x2a40, a); this.wave('data', 'mem', 'cpu', (q - 0.5) / 0.46, 0xb2, a);

    // ---- 13: the whole read, again and again ----
    a = A(30) * seg(Q(30), 0.5, 0.8);
    if (a > 0) {
      let es = this.endSteps;
      if (es && !still) {
        let cs = -1; for (let j = 2; j >= 0; j--) if (es[j] >= 1 && (j === 2 || es[j + 1] <= 0)) { cs = j; break; }
        if (cs < 0) since.step = null;
        else { const key = 'step' + cs; if (since.stepK !== key) { since.stepK = key; since.step = time; } const c = (time - since.step) % 5.0; es = es.slice(); es[cs] = c < 1.2 ? 1 : (c - 1.2) / 3.8; this.busy = true; }
      }
      if (es) { // the closing read, one signal per step, moved by the scroll; a lane stays lit once its signal has crossed
        this.wave('addr', 'cpu', 'mem', es[0], 0x2a40, a); this.wave('ctrl', 'cpu', 'mem', es[1], 8, a, { only: true }); this.wave('data', 'mem', 'cpu', es[2], 0xb2, a);
        this.bus.addr.glow += 0.45 * a * seg(es[0], 0.88, 1); this.bus.ctrl.glow += 0.45 * a * seg(es[1], 0.88, 1); this.bus.data.glow += 0.45 * a * seg(es[2], 0.88, 1);
        this.light('cpu', es[2] > 0.7 ? T.data : es[1] > 0 ? T.ctrl : T.addr, a * ((es[0] > 0 && es[0] < 0.3) || (es[1] > 0 && es[1] < 0.3) || es[2] > 0.72 ? 1 : 0));
        this.light('mem', es[2] > 0 ? T.data : es[1] > 0.7 ? T.ctrl : T.addr, a * ((es[0] > 0.7 && es[1] <= 0) || (es[1] > 0.7 && es[2] <= 0) || (es[2] > 0 && es[2] < 0.3) ? 1 : 0));
      } else {
        const ph = still ? 0.2 : (time % 6) / 6;
        this.wave('addr', 'cpu', 'mem', ph / 0.32, 0x2a40, a); this.wave('ctrl', 'cpu', 'mem', (ph - 0.04) / 0.32, 8, a, { only: true }); this.wave('data', 'mem', 'cpu', (ph - 0.42) / 0.34, 0xb2, a);
        this.light('cpu', ph < 0.38 ? T.addr : T.data, a * (ph < 0.3 || (ph > 0.72 && ph < 0.84) ? 1 : 0)); this.light('mem', T.data, a * (ph > 0.3 && ph < 0.7 ? 1 : 0));
        this.busy = true;
      }
    }
    cubes.end();
    this.moving = cubes.n > 0 || intro < 1 || (arb > 0.01 && arb < 0.99);

    // lanes: brighter while something travels, and a little while their chapter is on
    this.bus.ctrl.glow += 0.16 * (R(9, 11) + R(22, 24)); this.bus.addr.glow += 0.16 * R(7, 8); this.bus.data.glow += 0.16 * R(4, 6) + 0.3 * R(21, 21);
    for (const k of Object.keys(this.bus)) { const b = this.bus[k]; b.mat.emissiveIntensity = b.glow; b.under.emissiveIntensity = b.glow * 0.55; }
    // 24: the one shared lane's branches stand out, so the path into each part is plain to see
    { const r = R(21, 21); this.bus.data.under.color.setHex(0x2c9a6c).lerp(this.goldUnder || (this.goldUnder = new THREE.Color(0xe0b04a)), 0.85 * r); this.bus.data.under.emissiveIntensity += 0.35 * r; }
    this.col2.copy(dataTone).lerp(T.addr, this.tint); this.bus.data.mat.emissive.copy(this.col2); this.bus.data.under.emissive.copy(this.col2);
    for (const k of Object.keys(this.led)) { const L = this.led[k]; L.mat.emissive.copy(L.c).multiplyScalar(L.a * 1.6); L.halo.material.color.copy(L.c); L.halo.material.opacity = L.a * 0.75; }

    // the opening: the board rises and its parts drop into place, one after the other. A part gives a small jump when it sends or receives.
    const drop = (s) => (1 - outBack(seg(intro, s, s + 0.5))) * 2.6;
    this.group.position.y = -(1 - out3(seg(intro, 0, 0.6))) * 1.4; this.group.rotation.y = -(1 - out3(intro)) * 0.22;
    this.parts.cpu.position.y = 0.07 * Math.min(1, bumpCpu) + drop(0.12); this.parts.mem.position.y = 0.07 * Math.min(1, bumpMem) + drop(0.26); this.parts.io.position.y = 0.07 * Math.min(1, bumpIo) + drop(0.4);
    this.parts.cpu.visible = intro > 0.12; this.parts.mem.visible = intro > 0.26; this.parts.io.visible = intro > 0.4;
  }
}
