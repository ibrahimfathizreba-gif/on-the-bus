// The physical bus: a second board whose only job is to carry the bus lines, with slots along it.
// Each major part is its own board that plugs into a slot. It stands to the right of the main board.
import * as THREE from 'three';
import { Label, M, MONO, TONE, cl, contactShadow, io, io3, mix, outBack, rbox, roundRect, roundedShape, seg, topPlane } from './kit.js';
import { bake, merged, shadowed } from './board.js';

export const SX = 40; // where this board stands
const BW = 14.5, BD = 8.6, TH = 0.2, SLOT = [-4.6, -2.3, 0, 2.3, 4.6], REST = 1.98, UP = 9.5;
const ROWS = [['ctrl', 2, -2.5], ['addr', 4, -0.9], ['data', 3, 1.6]]; // bus, lines, first z

export class Slots {
  constructor() {
    const m = M();
    this.group = new THREE.Group(); this.group.position.x = SX;
    this.anchors = {}; this.moving = false; this.busy = false;
    const U = 1600 / BW;
    const body = new THREE.Mesh(
      new THREE.ExtrudeGeometry(roundedShape(BW, BD, 0.45), { depth: TH, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(0, -TH - 0.03, 0),
      new THREE.MeshStandardMaterial({ color: 0x0b4a33, roughness: 0.45, metalness: 0.1 }),
    );
    this.group.add(shadowed(body));
    const plan = new Label(1600, Math.round(BD * U), (g, w, h) => {
      const X = (x) => (x + BW / 2) * U, Z = (z) => (z + BD / 2) * U;
      const gr = g.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, w * 0.7);
      gr.addColorStop(0, '#11704d'); gr.addColorStop(1, '#0a4f37'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (const [k, n, z0] of ROWS) {
        const za = z0 - 0.22, zb = z0 + (n - 1) * 0.2 + 0.22;
        g.fillStyle = '#083e2b'; roundRect(g, X(-6.7), Z(za), 13.4 * U, (zb - za) * U, 12); g.fill();
        g.globalAlpha = 0.24; g.fillStyle = TONE[k]; roundRect(g, X(-6.7), Z(za), 13.4 * U, (zb - za) * U, 12); g.fill(); g.globalAlpha = 1;
      }
      g.fillStyle = 'rgba(244,247,240,.9)'; g.font = `600 24px ${MONO}`; g.textAlign = 'left';
      g.fillText('BACKPLANE   5 SLOTS', X(-6.7), Z(BD / 2 - 0.42));
      g.font = `600 22px ${MONO}`; SLOT.forEach((x, i) => g.fillText('SLOT ' + (i + 1), X(x - 0.45), Z(-BD / 2 + 0.55)));
    });
    const top = new THREE.Mesh(new THREE.ShapeGeometry(roundedShape(BW, BD, 0.45), 8), new THREE.MeshStandardMaterial({ map: plan.tex, roughness: 0.36, metalness: 0.12 }));
    const uv = top.geometry.attributes.uv, ps = top.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (ps.getX(i) + BW / 2) / BW, (ps.getY(i) + BD / 2) / BD);
    top.rotation.x = -Math.PI / 2; top.position.y = 0.001; top.receiveShadow = true; this.group.add(top);
    const cs = contactShadow(BW, BD, 0.42, 14); cs.position.y = -TH - 0.3; this.group.add(cs);

    // the bus itself: gold lines from one end to the other, passing under every slot
    const lines = [];
    for (const [, n, z0] of ROWS) for (let i = 0; i < n; i++) lines.push(new THREE.BoxGeometry(13.2, 0.024, 0.08).translate(0, 0.014, z0 + i * 0.2));
    this.group.add(shadowed(new THREE.Mesh(merged(lines), m.gold), false));

    // the slots
    const fixed = new THREE.Group();
    for (const x of SLOT) {
      const a = new THREE.Mesh(rbox(0.46, 0.34, 6.4, 0.05, 2), m.black); a.position.set(x, 0.17, 0); fixed.add(a);
      const c = new THREE.Mesh(rbox(0.12, 0.03, 6.0, 0.01, 1), m.gold); c.position.set(x, 0.345, 0); fixed.add(c);
      for (const s of [-1, 1]) { const l = new THREE.Mesh(rbox(0.5, 0.56, 0.2, 0.05, 2), m.plastic); l.position.set(x, 0.3, s * 3.28); fixed.add(l); }
    }
    bake(fixed); this.group.add(fixed);

    const card = (label, x) => {
      const g = new THREE.Group();
      const P = (geo, mat, px, py, pz) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); g.add(o); };
      P(rbox(0.09, 3.3, 5.6, 0.02, 1), m.dimm, 0, 0, 0);
      P(rbox(0.1, 0.24, 5.3, 0.01, 1), m.gold, 0, -1.56, 0);
      P(rbox(0.07, 1.0, 1.0, 0.02, 1), m.black, 0.06, 0.45, -1.5); P(rbox(0.07, 0.62, 1.7, 0.02, 1), m.black, 0.06, 0.5, 0.55);
      P(rbox(0.07, 0.46, 0.46, 0.02, 1), m.black, 0.06, -0.55, -0.5); P(rbox(0.07, 0.46, 0.46, 0.02, 1), m.black, 0.06, -0.55, 0.3);
      P(rbox(0.07, 0.3, 1.2, 0.02, 1), m.black, 0.06, -0.6, -1.9); P(rbox(0.1, 0.3, 0.3, 0.05, 2), m.can, 0.09, -0.5, 1.9); P(rbox(0.1, 0.3, 0.3, 0.05, 2), m.can, 0.09, 0.3, 2.1);
      P(rbox(0.5, 3.6, 0.05, 0.02, 1), m.steel, 0.2, 0.12, -2.83); // the bracket at the back edge
      bake(g);
      const t = new Label(512, 128, (c, w, h) => { c.fillStyle = 'rgba(244,247,240,.92)'; c.font = `600 68px ${MONO}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(label, 14, h / 2); });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: t.tex, transparent: true, depthWrite: false, toneMapped: false }));
      pl.rotation.y = Math.PI / 2; pl.position.set(0.051, 1.25, 1.2); g.add(pl);
      const mat = new THREE.MeshStandardMaterial({ color: 0xe9ece6, roughness: 0.3, emissive: new THREE.Color(0, 0, 0) });
      const led = new THREE.Mesh(rbox(0.09, 0.16, 0.16, 0.03, 2), mat); led.position.set(0.07, 1.4, 2.55); g.add(led);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: m.glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
      halo.position.set(0.25, 1.4, 2.55); halo.scale.set(1.1, 1.1, 1); g.add(halo);
      g.position.set(x, UP, 0); g.visible = false; this.group.add(g);
      return { g, mat, halo, x };
    };
    this.cards = [card('CPU', SLOT[0]), card('MEMORY', SLOT[1]), card('I/O', SLOT[2]), card('I/O', SLOT[2]), card('LAN', SLOT[3])];
    this.ok = new THREE.Color('#34d399'); this.bad = new THREE.Color(TONE.clash);
    this.anchors.bpbus = new THREE.Vector3(SX + 3.45, 0.1, 1.8);
    this.anchors.bpslot = new THREE.Vector3(SX + SLOT[4], 0.5, -2.6);
    this.anchors.bpnew = new THREE.Vector3(SX, 4, 0);
  }
  anchor(k, out) { return out.copy(this.anchors[k]); }

  // q14: boards drop into their slots. q15: one fails and is pulled, its replacement drops in, and one more is added.
  update(t, time, still) {
    const Q = (k) => cl((t - (k - 1) - 0.1) / 0.8);
    const on = t > 12.3 && t < 16.7; this.group.visible = on; this.moving = false; this.busy = false;
    if (!on) return;
    const q14 = Q(14), q15 = Q(15), c = this.cards;
    const drop = (k, u) => { const e = outBack(cl(u)); c[k].g.position.y = mix(UP, REST, e); c[k].g.position.x = c[k].x; c[k].g.rotation.z = 0; c[k].g.visible = u > 0; };
    drop(0, (q14 - 0.28) / 0.3); drop(1, (q14 - 0.44) / 0.3); drop(2, (q14 - 0.6) / 0.34);
    const fault = seg(q15, 0.03, 0.08), lift = io3(seg(q15, 0.2, 0.46));
    if (q15 > 0) { // the failed board shakes in its slot, then is pulled up and away
      const sh = still ? 0 : Math.sin(time * 38) * 0.012 * fault * (1 - lift);
      c[2].g.position.y = mix(REST, UP, lift); c[2].g.position.x = c[2].x + sh + lift * 1.6; c[2].g.rotation.z = -lift * 0.25; c[2].g.visible = lift < 0.98;
      if (fault > 0 && lift < 0.02 && q15 < 0.2) this.busy = true;
    }
    drop(3, (q15 - 0.5) / 0.3); drop(4, (q15 - 0.72) / 0.28);
    c.forEach((k, i) => {
      const seated = k.g.visible && k.g.position.y < REST + 0.06 ? 1 : 0, bad = i === 2 ? fault : 0, col = bad > 0 ? this.bad : this.ok, a = Math.max(seated * 0.8, bad);
      k.mat.emissive.copy(col).multiplyScalar(a * 1.5); k.halo.material.color.copy(col); k.halo.material.opacity = a * 0.7;
    });
    this.anchors.bpnew.set(SX + c[3].g.position.x, c[3].g.position.y + 1.9, 0);
    this.moving = (q14 > 0 && q14 < 1) || (q15 > 0 && q15 < 1);
  }
}
