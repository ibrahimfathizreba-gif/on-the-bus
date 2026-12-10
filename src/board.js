// The stage: one circuit board with a processor, memory and I/O, joined by three buses.
// Bits travel as small cubes that carry their 0 or 1. Everything is a function of the scroll clock.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Label, M, MONO, TONE, bump, cl, contactShadow, io, io3, mix, out3, outBack, rbox, rnd, roundRect, roundedShape, seg, topPlane, unitPlane } from './kit.js';

// ---- floor plan (x to the right, z towards the viewer, the board's top face at y = 0) ----
const BW = 17.5, BD = 12.5, TH = 0.2;
export const MX = { cpu: -5.6, mem: 0, io: 5.6 };
const ZC = -3.9, HZ = -2.15, ZS = -1.95, X0 = -8.0, X1 = 8.0;
export const LANE = {
  ctrl: { n: 4, pitch: 0.2, z0: -1.05, w: 0.075, off: -1.8, tone: TONE.ctrl, name: 'CONTROL' },
  addr: { n: 16, pitch: 0.12, z0: 0.35, w: 0.05, off: -0.35, tone: TONE.addr, name: 'ADDRESS  A15–A0' },
  data: { n: 8, pitch: 0.2, z0: 3.0, w: 0.075, off: 1.5, tone: TONE.data, name: 'DATA  D7–D0' },
};
const lineZ = (g, i) => LANE[g].z0 + i * LANE[g].pitch;
const laneMid = (g) => LANE[g].z0 + ((LANE[g].n - 1) * LANE[g].pitch) / 2;
const stubX = (m, g, i) => MX[m] + LANE[g].off + (i - (LANE[g].n - 1) / 2) * LANE[g].pitch;
const Y_TR = 0.014, CUBE = 0.17, Y_CUBE = 0.03 + CUBE / 2;

const merged = (parts) => { const g = mergeGeometries(parts); parts.forEach((p) => p.dispose()); return g; };
const shadowed = (m, cast = true, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; return m; };

// ---------- the bit cubes: one instanced mesh for the bodies, one each for the printed 0s and 1s ----------
class Cubes {
  constructor(max = 56) {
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
    this.parts = {};
    this.tmp = new THREE.Object3D(); this.col = new THREE.Color(); this.col2 = new THREE.Color();
    this.tone = { data: new THREE.Color(TONE.data), addr: new THREE.Color(TONE.addr), ctrl: new THREE.Color(TONE.ctrl), clash: new THREE.Color(TONE.clash) };
    this.pale = { data: new THREE.Color('#fde7b0'), clash: new THREE.Color('#f7b0b0') };

    // ---- the board: a green solder mask with its plan printed on it ----
    const body = new THREE.Mesh(
      new THREE.ExtrudeGeometry(roundedShape(BW, BD, 0.5), { depth: TH, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, -TH - 0.03, 0),
      new THREE.MeshPhysicalMaterial({ color: 0x0b4a33, roughness: 0.45, metalness: 0.1, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
    );
    shadowed(body); this.group.add(body);
    const U = 2048 / BW;
    const plan = new Label(2048, Math.round(BD * U), (g, w, h) => {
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
      // each bus has its lane, tinted in the bus's colour
      for (const k of Object.keys(LANE)) {
        const L = LANE[k], za = L.z0 - 0.2, zb = L.z0 + (L.n - 1) * L.pitch + 0.2;
        g.fillStyle = '#083e2b'; roundRect(g, X(X0 - 0.3), Z(za), (X1 - X0 + 0.6) * U, (zb - za) * U, 14); g.fill();
        g.globalAlpha = 0.2; g.fillStyle = L.tone; roundRect(g, X(X0 - 0.3), Z(za), (X1 - X0 + 0.6) * U, (zb - za) * U, 14); g.fill(); g.globalAlpha = 1;
        g.strokeStyle = 'rgba(244,247,240,.16)'; g.lineWidth = Math.max(2, L.w * U * 0.5);
        for (let i = 0; i < L.n; i++) { g.beginPath(); g.moveTo(X(X0), Z(lineZ(k, i))); g.lineTo(X(X1), Z(lineZ(k, i))); g.stroke(); }
        g.font = `600 27px ${MONO}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(244,247,240,.92)';
        g.fillText(L.name, X(X0 - 0.25), Z(za) - 12);
        g.fillStyle = L.tone; g.fillRect(X(X0 - 0.25), Z(za) - 46, 34, 6);
      }
      // silkscreen: outlines and names of the parts
      g.strokeStyle = 'rgba(244,247,240,.8)'; g.lineWidth = 3.5; g.fillStyle = 'rgba(244,247,240,.92)'; g.font = `600 27px ${MONO}`;
      const part = (name, x, z, ww, dd) => { roundRect(g, X(x - ww / 2), Z(z - dd / 2), ww * U, dd * U, 16); g.stroke(); g.fillText(name, X(x - ww / 2) + 6, Z(z - dd / 2) - 12); };
      part('U1  CPU 8080', MX.cpu, ZC, 3.9, 3.9); part('DIMM1–2  MEMORY 64K', MX.mem, ZC, 4.5, 2.5); part('J1–J2  I/O', MX.io, ZC - 0.2, 4.2, 3.6);
      g.font = `500 23px ${MONO}`; g.fillStyle = 'rgba(244,247,240,.6)';
      g.fillText('BUS-01  REV B     CS317  COMPUTER ORGANIZATION & ARCHITECTURE', X(-BW / 2 + 0.7), Z(BD / 2 - 0.5));
    });
    const top = new THREE.Mesh(new THREE.ShapeGeometry(roundedShape(BW, BD, 0.5), 10), new THREE.MeshPhysicalMaterial({ map: plan.tex, roughness: 0.4, metalness: 0.12, clearcoat: 0.55, clearcoatRoughness: 0.3 }));
    const uv = top.geometry.attributes.uv, ps = top.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (ps.getX(i) + BW / 2) / BW, (ps.getY(i) + BD / 2) / BD);
    top.rotation.x = -Math.PI / 2; top.position.y = 0.001; top.receiveShadow = true; this.group.add(top);
    const holes = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) holes.push(new THREE.TorusGeometry(0.2, 0.06, 10, 28).rotateX(Math.PI / 2).translate(sx * (BW / 2 - 0.55), 0.012, sz * (BD / 2 - 0.55)));
    this.group.add(new THREE.Mesh(merged(holes), m.gold));
    const cs = contactShadow(BW, BD, 0.42, 14); cs.position.y = -TH - 0.3; this.group.add(cs);

    this.buildParts(m);
    this.buildBuses(m);

    this.cubes = new Cubes(); this.group.add(this.cubes.group);
    // the ring thrown out when two signals collide
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), new THREE.MeshBasicMaterial({ color: TONE.clash, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false; this.group.add(this.ring);

    const A = (k, x, y, z) => { this.anchors[k] = new THREE.Vector3(x, y, z); };
    A('cpu', MX.cpu, 0.75, ZC); A('mem', MX.mem, 1.45, ZC); A('io', MX.io, 1.35, ZC - 0.6);
    A('ctrl', -2.78, 0.06, laneMid('ctrl')); A('addr', 2.86, 0.06, laneMid('addr')); A('data', -2.78, 0.06, laneMid('data'));
    A('clash', (stubX('mem', 'data', 3.5) + stubX('io', 'data', 3.5)) / 2, 0.9, laneMid('data'));
    A('gotMem', stubX('mem', 'data', 3.5), 0.3, HZ); A('gotIo', stubX('io', 'data', 3.5), 0.3, HZ);
  }

  buildParts(m) {
    const add = (mesh, g) => { g.add(shadowed(mesh)); return mesh; };
    const at = (mesh, x, y, z) => { mesh.position.set(x, y, z); return mesh; };
    const leads = (g, n, half, len, y) => {
      const im = new THREE.InstancedMesh(rbox(0.11, 0.05, len, 0.015, 2), m.gold.clone(), n * 4);
      let k = 0;
      for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) {
        const u = -half + 0.25 + (i * (half * 2 - 0.5)) / (n - 1), e = half + len / 2 - 0.06;
        this.tmp.position.set(s < 2 ? u : (s === 2 ? -e : e), y, s < 2 ? (s === 0 ? -e : e) : u);
        this.tmp.rotation.set(0, s < 2 ? 0 : Math.PI / 2, 0); this.tmp.scale.set(1, 1, 1); this.tmp.updateMatrix(); im.setMatrixAt(k++, this.tmp.matrix);
      }
      im.castShadow = true; g.add(im);
    };

    // ---- processor: a socket with gold leads, and a brushed metal lid ----
    const cpu = new THREE.Group(); cpu.position.set(MX.cpu, 0, ZC);
    add(at(new THREE.Mesh(rbox(3.3, 0.16, 3.3, 0.05, 3), m.ceramic), 0, 0.08, 0), cpu);
    leads(cpu, 15, 1.65, 0.32, 0.045);
    add(at(new THREE.Mesh(rbox(2.85, 0.09, 2.85, 0.03, 2), m.dimm), 0, 0.2, 0), cpu);
    add(at(new THREE.Mesh(rbox(2.25, 0.26, 2.25, 0.09, 4), m.lid), 0, 0.37, 0), cpu);
    const etch = new Label(512, 512, (g, w, h) => {
      g.fillStyle = 'rgba(38,44,52,.78)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `600 132px ${MONO}`; g.fillText('8080', w / 2, h * 0.44);
      g.font = `500 30px ${MONO}`; g.fillText('16-BIT ADDRESS', w / 2, h * 0.64); g.fillText('8-BIT DATA', w / 2, h * 0.72);
      g.beginPath(); g.arc(w * 0.14, h * 0.86, 13, 0, 7); g.fill();
    });
    cpu.add(at(topPlane(2.0, 2.0, new THREE.MeshBasicMaterial({ map: etch.tex, transparent: true, depthWrite: false, toneMapped: false })), 0, 0.502, 0));
    const capMat = new THREE.MeshStandardMaterial({ color: 0xc9a56a, roughness: 0.6, metalness: 0.1 });
    for (let i = 0; i < 6; i++) add(at(new THREE.Mesh(rbox(0.2, 0.07, 0.1, 0.02, 1), capMat), -1.25 + i * 0.5, 0.28, 1.3), cpu);
    for (let i = 0; i < 6; i++) add(at(new THREE.Mesh(rbox(0.2, 0.07, 0.1, 0.02, 1), capMat), -1.25 + i * 0.5, 0.28, -1.3), cpu);

    // ---- memory: two modules standing in their slots ----
    const mem = new THREE.Group(); mem.position.set(MX.mem, 0, ZC);
    for (const dz of [-0.55, 0.55]) {
      add(at(new THREE.Mesh(rbox(3.95, 0.26, 0.3, 0.05, 2), m.black), 0, 0.13, dz), mem);
      for (const sx of [-1, 1]) add(at(new THREE.Mesh(rbox(0.2, 0.52, 0.36, 0.05, 2), m.plastic), sx * 2.03, 0.3, dz), mem);
      add(at(new THREE.Mesh(rbox(3.62, 1.02, 0.06, 0.02, 1), m.dimm), 0, 0.74, dz), mem);
      add(at(new THREE.Mesh(rbox(3.5, 0.1, 0.066, 0.01, 1), m.gold), 0, 0.31, dz), mem);
      for (let i = 0; i < 8; i++) add(at(new THREE.Mesh(rbox(0.33, 0.5, 0.035, 0.012, 1), m.black), -1.47 + i * 0.42, 0.8, dz + 0.045), mem);
    }

    // ---- input / output: port housings at the edge, and their controller chip ----
    const ioG = new THREE.Group(); ioG.position.set(MX.io, 0, ZC - 0.2);
    add(at(new THREE.Mesh(rbox(1.35, 1.0, 1.5, 0.06, 3), m.steel), -0.95, 0.5, -0.95), ioG);
    add(at(new THREE.Mesh(rbox(1.05, 1.2, 1.35, 0.06, 3), m.steel), 0.45, 0.6, -1.0), ioG);
    add(at(new THREE.Mesh(rbox(0.5, 0.7, 1.2, 0.06, 3), m.black), 1.45, 0.35, -1.05), ioG);
    add(at(new THREE.Mesh(rbox(1.15, 0.11, 1.15, 0.03, 2), m.black), 0, 0.055, 0.85), ioG);
    const ioLeads = new THREE.Group(); ioLeads.position.set(0, 0, 0.85); leads(ioLeads, 7, 0.575, 0.22, 0.03); ioG.add(ioLeads);
    const ioLab = new Label(256, 256, (g, w, h) => { g.fillStyle = 'rgba(220,226,232,.75)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 44px ${MONO}`; g.fillText('I/O', w / 2, h * 0.42); g.font = `500 26px ${MONO}`; g.fillText('CONTROLLER', w / 2, h * 0.62); });
    ioG.add(at(topPlane(1.0, 1.0, new THREE.MeshBasicMaterial({ map: ioLab.tex, transparent: true, depthWrite: false, toneMapped: false })), 0, 0.112, 0.85));

    // ---- the row of pins where each part meets the buses ----
    const pins = [];
    for (const k of Object.keys(MX)) {
      add(at(new THREE.Mesh(rbox(4.75, 0.14, 0.36, 0.05, 2), m.black), MX[k] + 0.05, 0.07, HZ), this.group);
      for (const g of Object.keys(LANE)) for (let i = 0; i < LANE[g].n; i++) pins.push(new THREE.BoxGeometry(LANE[g].w * 0.9, 0.05, 0.14).translate(stubX(k, g, i), 0.15, HZ));
    }
    this.group.add(new THREE.Mesh(merged(pins), m.gold));

    // ---- small parts that make it a board: capacitors, a crystal, rows of resistors ----
    const cans = [], tops = [];
    const can = (x, z, r = 0.17, h = 0.44) => { cans.push(new THREE.CylinderGeometry(r, r, h, 20).translate(x, h / 2, z)); tops.push(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.012, 20).translate(x, h + 0.006, z)); };
    for (let i = 0; i < 4; i++) can(-8.0 + i * 0.46, -5.55);
    can(-3.2, -5.4, 0.22, 0.56); can(-2.65, -5.4, 0.22, 0.56); can(2.95, -5.5); can(3.4, -5.5); can(8.1, -1.6, 0.14, 0.34); can(8.1, -1.15, 0.14, 0.34);
    this.group.add(shadowed(new THREE.Mesh(merged(cans), m.can)), new THREE.Mesh(merged(tops), m.steel));
    add(at(new THREE.Mesh(rbox(0.62, 0.2, 0.26, 0.1, 3), m.steel), -2.95, 0.1, -2.75), this.group);
    const smd = [];
    for (let i = 0; i < 9; i++) smd.push(new THREE.BoxGeometry(0.1, 0.05, 0.2).translate(-3.3 + i * 0.16, 0.025, -3.35));
    for (let i = 0; i < 7; i++) smd.push(new THREE.BoxGeometry(0.2, 0.05, 0.1).translate(2.75, 0.025, -4.4 + i * 0.2));
    for (let i = 0; i < 6; i++) smd.push(new THREE.BoxGeometry(0.1, 0.05, 0.2).translate(-7.6 + i * 0.16, 0.025, 5.3));
    this.group.add(new THREE.Mesh(merged(smd), m.black));

    // a status light beside each row of pins
    this.led = {};
    for (const k of Object.keys(MX)) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xe9ece6, roughness: 0.3, emissive: new THREE.Color(0, 0, 0), emissiveIntensity: 1 });
      const bulb = at(new THREE.Mesh(rbox(0.16, 0.09, 0.16, 0.04, 2), mat), MX[k] - 2.12, 0.185, HZ);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: m.glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
      halo.position.set(MX[k] - 2.12, 0.3, HZ); halo.scale.set(1.1, 1.1, 1);
      this.group.add(bulb, halo); this.led[k] = { mat, halo, a: 0, c: new THREE.Color() };
    }
    this.parts = { cpu, mem, io: ioG };
    this.group.add(cpu, mem, ioG);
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
          vias.push(new THREE.CylinderGeometry(L.w * 0.75, L.w * 0.75, 0.034, 14).translate(stubX(mk, k, i), Y_TR + 0.004, lineZ(k, i)));
        }
      }
      const line = new THREE.Mesh(merged(lines), mat); line.position.x = X0;
      const stub = new THREE.Mesh(merged(stubs), under); stub.position.z = ZS;
      const via = new THREE.Mesh(merged(vias), mat);
      line.receiveShadow = stub.receiveShadow = true;
      this.group.add(line, stub, via);
      const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: m.glow, color: L.tone, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
      head.position.set(X0, 0.12, laneMid(k)); head.scale.setScalar((L.n * L.pitch + 0.6) * 1.5); head.visible = false; this.group.add(head);
      this.bus[k] = { mat, under, line, stub, via, head, glow: 0 };
    }
  }

  anchor(k, out) { return out.copy(this.anchors[k]); }
  light(k, tone, a) { const L = this.led[k]; if (a > L.a) { L.a = a; L.c.copy(tone); } }

  // t: the scroll clock (state index + progress). Q(k): 0..1 while moving into state k.
  update(t, time, still, intro = 1) {
    const Q = (k) => (k <= 0 ? 1 : cl((t - (k - 1) - 0.1) / 0.8));
    const A = (k) => (t <= k ? (t > k - 1 ? 1 : 0) : 1 - cl((t - k) / 0.12)); // state k's moving parts fade as soon as we leave it
    const cubes = this.cubes; cubes.begin();
    for (const k of Object.keys(this.led)) this.led[k].a = 0;
    for (const k of Object.keys(this.bus)) this.bus[k].glow = 0;
    let dataTone = this.tone.data, bumpMem = 0, bumpIo = 0, bumpCpu = 0;

    // ---- 1: the copper is laid, lane by lane, then the branches to each part ----
    const d = Q(1);
    [['ctrl', 0], ['addr', 0.14], ['data', 0.28]].forEach(([k, o]) => {
      const b = this.bus[k], a = io3(seg(d, o, o + 0.42)), s = io3(seg(d, o + 0.3, o + 0.62)), v = outBack(seg(d, o + 0.56, o + 0.72));
      b.line.visible = a > 0.001; b.line.scale.x = Math.max(a, 1e-4);
      b.stub.visible = s > 0.001; b.stub.scale.z = Math.max(s, 1e-4);
      b.via.visible = v > 0.01; b.via.scale.y = Math.max(v, 1e-3);
      b.glow += 0.5 * bump(seg(d, o, o + 0.8)); // warm while it is being laid
      const run = seg(d, o, o + 0.42); b.head.visible = run > 0 && run < 1; b.head.position.x = X0 + a * (X1 - X0); b.head.material.opacity = Math.sqrt(bump(run)) * 0.9;
    });

    // ---- 2: the processor sends one byte; every part on the bus receives it ----
    const q2 = Q(2), a2 = A(2);
    if (a2 > 0 && q2 > 0) {
      const BYTE = 0xb2, y = Y_CUBE;
      for (let i = 0; i < 8; i++) {
        const bit = (BYTE >> (7 - i)) & 1, z = lineZ('data', i), xc = stubX('cpu', 'data', i), col = bit ? this.tone.data : this.pale.data;
        const pop = outBack(seg(q2, 0.01 + i * 0.006, 0.1 + i * 0.006)), gone = 1 - seg(q2, 0.9, 0.97);
        const down = io(seg(q2, 0.09, 0.3)), run = seg(q2, 0.3, 0.92), x = mix(xc, X1 - 0.3, run * run * (3 - 2 * run) * 0.35 + run * 0.65);
        cubes.put(x, y + 0.05 * bump(down) + 0.02 * Math.sin(run * 40 + i), mix(ZS, z, down), CUBE * pop * gone * a2, col, String(bit));
        // as the byte passes each part, a copy of it turns up that part's branch
        [['mem', 0], ['io', 1]].forEach(([mk, n]) => {
          const xs = stubX(mk, 'data', i), u = seg(x, xs - 0.05, xs + 2.6);
          if (run > 0 && x >= xs && u < 1) cubes.put(xs, y, mix(z, ZS, io(u)), CUBE * (1 - seg(u, 0.86, 1)) * a2, col, String(bit));
          if (i === 4) { if (n === 0) bumpMem = bump(seg(u, 0.8, 1.0)) * (x >= xs ? 1 : 0); else bumpIo = bump(seg(u, 0.8, 1.0)) * (x >= xs ? 1 : 0); }
        });
      }
      this.bus.data.glow += 0.55 * bump(seg(q2, 0.05, 0.98)) * a2;
      this.light('cpu', this.tone.data, a2 * (q2 < 0.9 ? 1 : 0)); bumpCpu = bump(seg(q2, 0, 0.14));
      const xm = stubX('mem', 'data', 4), xi = stubX('io', 'data', 4), xNow = mix(stubX('cpu', 'data', 4), X1 - 0.3, (() => { const r = seg(q2, 0.3, 0.92); return r * r * (3 - 2 * r) * 0.35 + r * 0.65; })());
      this.light('mem', this.tone.data, a2 * seg(xNow, xm + 2.2, xm + 2.6)); this.light('io', this.tone.data, a2 * seg(xNow, xi + 2.2, xi + 2.6));
    }

    // ---- 3: memory and I/O send in the same moment; the two bytes meet and wreck each other ----
    const q3 = Q(3), a3 = A(3);
    this.ring.visible = false;
    if (a3 > 0 && q3 > 0) {
      const A_BYTE = 0xb2, B_BYTE = 0x6d, hit = 0.6, p = seg(q3, hit, 1), y = Y_CUBE, red = seg(p, 0, 0.1);
      for (let i = 0; i < 8; i++) {
        const z = lineZ('data', i), xm = stubX('mem', 'data', i), xi = stubX('io', 'data', i), midX = (xm + xi) / 2;
        const down = io(seg(q3, 0.08, 0.3)), r = seg(q3, 0.3, hit), run = r * r; // gathering speed into the hit
        [[xm, -1, A_BYTE, 0], [xi, 1, B_BYTE, 1]].forEach(([xs, side, byte, n]) => {
          const bit = (byte >> (7 - i)) & 1, k = i * 2 + n, pop = outBack(seg(q3, 0.01 + i * 0.006, 0.1 + i * 0.006));
          this.col.copy(bit ? this.tone.data : this.pale.data).lerp(bit ? this.tone.clash : this.pale.clash, red);
          let x = mix(xs, midX + side * 0.1, run), yy = y + 0.05 * bump(down), zz = mix(ZS, z, down), rx = 0, ry = 0, rz = 0;
          if (p > 0) { // thrown back, tumbling, then lying where it fell
            const e = out3(p), h = 0.35 + rnd(k, 1) * 0.75, hop = Math.abs(Math.sin(Math.PI * Math.min(1, p * 1.25) * 1.5)) * Math.pow(1 - Math.min(1, p * 1.25), 1.1);
            x += side * (0.12 + rnd(k, 2) * 0.95) * e; zz += (rnd(k, 3) - 0.5) * 0.7 * e; yy = y + h * hop;
            rx = (rnd(k, 4) - 0.5) * 0.7 * e + hop * 2.2 * (rnd(k, 7) - 0.5); ry = (rnd(k, 5) - 0.5) * 2.6 * e; rz = (rnd(k, 6) - 0.5) * 0.7 * e - side * hop * 1.6;
            if (!still) { const tr = 0.006 * (0.4 + 0.6 * (1 - p)); x += Math.sin(time * 31 + k * 1.7) * tr; zz += Math.cos(time * 37 + k * 2.3) * tr; }
          }
          cubes.put(x, yy, zz, CUBE * pop * a3, this.col, String(bit), rx, ry, rz);
        });
      }
      const flick = still ? 0.5 : 0.5 + 0.5 * Math.abs(Math.sin(time * 23) * Math.sin(time * 7.3));
      this.bus.data.glow += (0.45 * seg(q3, 0.1, hit) * (1 - red) + red * (1.1 * (1 - out3(p)) + 0.4 * flick)) * a3;
      dataTone = this.col2.copy(this.tone.data).lerp(this.tone.clash, red);
      this.light('mem', dataTone, a3); this.light('io', dataTone, a3);
      bumpMem = bumpIo = bump(seg(q3, 0, 0.14));
      if (p > 0 && p < 0.5) { const e = out3(p / 0.5); this.ring.visible = true; this.ring.position.copy(this.anchors.clash).setY(0.06); this.ring.scale.setScalar(0.3 + e * 3.2); this.ring.material.opacity = (1 - e) * 0.8 * a3; }
    }
    cubes.end();

    // lanes: a soft glow once laid, brighter while something travels
    for (const k of Object.keys(this.bus)) { const b = this.bus[k]; b.mat.emissiveIntensity = b.glow; b.under.emissiveIntensity = b.glow * 0.55; }
    this.bus.data.mat.emissive.copy(dataTone); this.bus.data.under.emissive.copy(dataTone);
    for (const k of Object.keys(this.led)) { const L = this.led[k]; L.mat.emissive.copy(L.c).multiplyScalar(L.a * 1.6); L.halo.material.color.copy(L.c); L.halo.material.opacity = L.a * 0.75; }
    // a part gives a small jump when it sends or receives
    // the opening: the board rises and its parts drop into place, one after the other
    const drop = (a) => (1 - outBack(seg(intro, a, a + 0.5))) * 2.6;
    this.group.position.y = -(1 - out3(seg(intro, 0, 0.6))) * 1.4; this.group.rotation.y = -(1 - out3(intro)) * 0.22;
    this.parts.cpu.position.y = 0.07 * bumpCpu + drop(0.12); this.parts.mem.position.y = 0.07 * bumpMem + drop(0.26); this.parts.io.position.y = 0.07 * bumpIo + drop(0.4);
    this.parts.cpu.visible = intro > 0.12; this.parts.mem.visible = intro > 0.26; this.parts.io.visible = intro > 0.4;
  }
}
