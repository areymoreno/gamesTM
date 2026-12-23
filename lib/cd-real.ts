import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { HINGE, INLAY_H, INLAY_W, JH, JW, R_HOLE, R_IN, R_OUT, TRAY_X, box, discUV, merge, roundRect, type CaseLook } from "./cd";

/**
 * Estuche «gordito»: mismas medidas de frente que el clásico (`cd.ts`), pero con 15 mm de fondo, paredes de 2,3 mm,
 * cantos biselados que recogen la luz y bandeja negra brillante con rebordes redondos en los huecos de los dedos.
 */
const JD = 0.3, T = 0.046, F = JD / 2, LID_X = -JW / 2 + 0.285, PRINT = 1.187; // la impresión llega casi al canto del disco

/** Placa (o marco, si `rim` > 0): esquinas derechas redondeadas y canto con bisel de tres pasos. */
function slab(x0: number, x1: number, h: number, z0: number, z1: number, r: number, rim = 0, e = 0.013, rl = 0.016) {
  const path = <P extends THREE.Path>(p: P, a: number, b: number, k: number, q: number, l: number) => {
    p.moveTo(a + l, -k); p.lineTo(b - q, -k); p.absarc(b - q, -k + q, q, -Math.PI / 2, 0, false); p.lineTo(b, k - q); p.absarc(b - q, k - q, q, 0, Math.PI / 2, false);
    p.lineTo(a + l, k); p.absarc(a + l, k - l, l, Math.PI / 2, Math.PI, false); p.lineTo(a, -k + l); p.absarc(a + l, -k + l, l, Math.PI, Math.PI * 1.5, false); return p;
  };
  const s = path(new THREE.Shape(), x0 + e, x1 - e, h / 2 - e, r - e, rl);
  if (rim) s.holes.push(path(new THREE.Path(), x0 + rim, x1 - rim, h / 2 - rim, Math.max(0.016, r - rim), rl));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - e * 2, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, z0 + e);
}
/** Cordón redondo en arco, tumbado sobre la bandeja. */
const cord = (r: number, tube: number, a0: number, a1: number, x: number, y: number, z: number, seg: number) => new THREE.TorusGeometry(r, tube, 8, seg, a1 - a0).rotateZ(a0).translate(x, y, z);

/** Plástico ahumado: cuánto oscurece la pieza lo que tiene detrás (0 = transparente). */
function smoke(g: THREE.BufferGeometry, v: number) { g.setAttribute("smoke", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g; }
/** Papel del lomo: una hoja que dobla las esquinas. Cada cara (delante, canto y detrás) lleva el rótulo entero. */
function spinePaper(x0: number, x1: number, z: number, h: number, r: number) {
  const arc = (cx: number, cz: number, a: number, b: number) => Array.from({ length: 6 }, (_, i) => { const t = a + ((b - a) * i) / 5; return [cx + Math.cos(t) * r, cz + Math.sin(t) * r]; }), P = Math.PI;
  const faces = [[[x1, z], ...arc(x0 + r, z - r, P / 2, P * 0.75)], [...arc(x0 + r, z - r, P * 0.75, P), ...arc(x0 + r, r - z, P, P * 1.25)], [...arc(x0 + r, r - z, P * 1.25, P * 1.5), [x1, -z]]];
  const pos: number[] = [], uv: number[] = [];
  for (const f of faces) {
    const d = f.map((_, i) => f.slice(1, i + 1).reduce((n, q, j) => n + Math.hypot(q[0] - f[j][0], q[1] - f[j][1]), 0)), all = d[d.length - 1];
    for (let i = 0; i < f.length - 1; i++) {
      const [ax, az] = f[i], [bx, bz] = f[i + 1], u = 1 - d[i] / all, v = 1 - d[i + 1] / all, k = h / 2;
      pos.push(ax, -k, az, ax, k, az, bx, -k, bz, bx, -k, bz, ax, k, az, bx, k, bz); uv.push(u, 0, u, 1, v, 0, v, 0, u, 1, v, 1);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

export function createRealGeometries() {
  const lw = JW / 2 - LID_X, lx = (JW / 2 + LID_X) / 2, arm = JH / 2 - 0.018, WALL = 0.6, zf = F - T / 2;
  // tapa: cara, cantos altos, pestañas del libreto y brazos hasta los pernos
  const lid = merge([
    smoke(slab(LID_X, JW / 2, JH, F - T, F, 0.1), 0), smoke(slab(LID_X, JW / 2, JH, 0.006, F - T, 0.1, 0.044, 0.011), WALL),
    ...[-1, 1].flatMap((k) => [
      box(LID_X - HINGE.x + 0.11, 0.034, F - 0.012, (HINGE.x + LID_X + 0.11) / 2, k * arm, F / 2, 0.014),
      new THREE.CylinderGeometry(0.074, 0.074, 0.034, 32).translate(HINGE.x, k * arm, HINGE.z),
      new THREE.CylinderGeometry(0.03, 0.03, 0.05, 18).translate(HINGE.x, k * (arm - 0.036), HINGE.z),
    ]).map((g) => smoke(g, 0.35)),
    ...[-1, 1].flatMap((k) => [-0.5, 0.78].map((x) => box(0.36, 0.085, 0.018, x, k * (JH / 2 - 0.082), 0.07, 0.008))).map((g) => smoke(g, 0.12)),
    smoke(box(0.02, 0.36, 0.06, JW / 2 + 0.004, 0, 0.05, 0.008), WALL),
  ]).translate(-HINGE.x, 0, -HINGE.z);
  // base: fondo, cantos y lomo macizo; los cantos casi tocan los de la tapa y dejan ver la junta
  const bh = JH - 0.082, x0 = -JW / 2 + 0.36, x1 = JW / 2 - 0.006, mh = JH - 0.016, l = -JW / 2;
  const base = merge([
    smoke(slab(x0, x1, mh, -F, -F + T, 0.094), 0), smoke(slab(x0, x1, mh, -F + T, -0.006, 0.094, 0.044, 0.011), WALL),
    smoke(box(0.17, bh, T, l + 0.315, 0, -F + T / 2, 0.016), 0.3),
    smoke(new RoundedBoxGeometry(0.25, bh, JD - 0.008, 4, 0.045).translate(l + 0.125, 0, 0), 0), // funda del lomo: de una pieza, pegada al papel
  ]);

  // bandeja: placa alta con el pocillo del disco, huecos de los dedos con cordón y roseta en relieve
  const top = 0.022, floor = -0.076, deck = new THREE.Shape(), k = 1.196, dx = JW / 2 - 0.058, q = 0.07, well = 1.216, fr = 0.262, fx = 0.885, fy = 0.862;
  deck.moveTo(-1.1, -k); deck.lineTo(dx - q, -k); deck.absarc(dx - q, -k + q, q, -Math.PI / 2, 0, false); deck.lineTo(dx, k - q); deck.absarc(dx - q, k - q, q, 0, Math.PI / 2, false); deck.lineTo(-1.1, k); deck.closePath();
  // el pocillo es algo más ancho que la placa: se recorta contra sus cantos
  const cut = new THREE.Path(), dist = Math.hypot(fx, fy), al = Math.acos((dist * dist + well * well - fr * fr) / (2 * dist * well)), cords: THREE.BufferGeometry[] = [];
  const clampY = (r: number, a: number) => Math.min(k - 0.012, Math.max(-k + 0.012, Math.sin(a) * r)), pts: THREE.Vector2[] = [];
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([i, j], n, all) => {
    const cx = i * fx, cy = j * fy, phi = Math.atan2(cy, cx), at = (a: number) => Math.atan2(Math.sin(a) * well - cy, Math.cos(a) * well - cx);
    let next = Math.atan2(all[(n + 1) % 4][1] * fy, all[(n + 1) % 4][0] * fx); while (next < phi) next += Math.PI * 2;
    const a0 = at(phi - al); let a1 = at(phi + al); while (a1 < a0) a1 += Math.PI * 2;
    for (let s = 0; s <= 28; s++) { const a = a0 + ((a1 - a0) * s) / 28; pts.push(new THREE.Vector2(TRAY_X + cx + Math.cos(a) * fr, cy + Math.sin(a) * fr)); }
    for (let s = 1; s < 40; s++) { const a = phi + al + ((next - al - phi - al) * s) / 40; pts.push(new THREE.Vector2(TRAY_X + Math.cos(a) * well, clampY(well, a))); }
    cords.push(cord(fr + 0.02, 0.034, a0, a1, TRAY_X + cx, cy, top - 0.004, 30), ...[a0, a1].map((a) => new THREE.SphereGeometry(0.034, 12, 8).translate(TRAY_X + cx + Math.cos(a) * (fr + 0.02), cy + Math.sin(a) * (fr + 0.02), top - 0.004)));
  });
  cut.setFromPoints(pts); cut.closePath(); deck.holes.push(cut);
  const tooth = (n: number) => {
    const a = (n / 12) * Math.PI * 2, w = 0.19, t = new THREE.Shape(); t.absarc(0, 0, 0.13, a - w, a + w, false); t.absarc(0, 0, 0.05, a + w * 0.7, a - w * 0.7, true); t.closePath();
    return new THREE.ExtrudeGeometry(t, { depth: 0.046, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.01, bevelSegments: 3, curveSegments: 5 }).translate(TRAY_X, 0, 0);
  };
  const plate = (r: number, z0: number, z1: number) => new THREE.LatheGeometry([[0, z1], [r - 0.016, z1], [r - 0.004, z1 - 0.005], [r, z1 - 0.016], [r, z0]].map(([a, c]) => new THREE.Vector2(a, c)), 64).rotateX(Math.PI / 2).translate(TRAY_X, 0, 0);
  const tray = merge([
    new THREE.ExtrudeGeometry(deck, { depth: top - floor - 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelOffset: -0.012, bevelSegments: 4 }).translate(0, 0, floor + 0.015),
    box(2.44, 2.38, 0.016, TRAY_X, 0, floor - 0.004, 0.006), box(0.026, 2.36, 0.15, -1.086, 0, -0.008, 0.01),
    ...cords, plate(0.335, floor, -0.004), cord(0.335, 0.009, 0, Math.PI * 2, TRAY_X, 0, -0.006, 64), cord(0.262, 0.026, 0, Math.PI * 2, TRAY_X, 0, -0.008, 64),
    ...Array.from({ length: 12 }, (_, n) => tooth(n)),
  ]);

  const z = 0.012, rim = [[R_HOLE, -z], [R_OUT - 0.005, -z], [R_OUT, -z + 0.005], [R_OUT, z - 0.005], [R_OUT - 0.005, z], [R_HOLE, z], [R_HOLE, -z]].map(([a, b]) => new THREE.Vector2(a, b));
  const all = {
    lid, base, tray, print: discUV(new THREE.RingGeometry(R_IN, PRINT, 112, 1), PRINT), data: new THREE.RingGeometry(0.42, PRINT, 112, 1),
    clear: new THREE.LatheGeometry(rim, 112).rotateX(Math.PI / 2),
    mirror: merge([[0.24, 0.247], [R_IN - 0.014, R_IN + 0.002], [PRINT - 0.002, R_OUT - 0.004]].map(([a, b]) => new THREE.RingGeometry(a, b, 112, 1))),
    book: new THREE.BoxGeometry(2.37, 2.37, 0.022), card: new THREE.ShapeGeometry(roundRect(-1.1, JW / 2 - 0.06, 2.37, 0.06), 9),
    inlay: new THREE.PlaneGeometry(INLAY_W, INLAY_H).rotateY(Math.PI), strip: spinePaper(l + 0.011, l + 0.24, F - 0.015, bh - 0.05, 0.036), side: new THREE.PlaneGeometry(JD - 0.034, bh - 0.05).rotateY(Math.PI / 2).translate(l + 0.24, 0, 0),
    hit: new THREE.BoxGeometry(JW, JH, JD), lidHit: new THREE.BoxGeometry(lw, JH, T).translate(lx - HINGE.x, 0, zf - HINGE.z),
  };
  return { ...all, dispose() { Object.values(all).forEach((g) => g.dispose()); } };
}

export const REAL: CaseLook = {
  build: createRealGeometries, pitch: 0.322, wrap: true,
  z: { disc: 0.012, book: 0.09, inlay: -0.097, tint: -0.092, backing: 0.076, stripF: 0, stripB: 0, side: 0 },
  glass: [0.06, 0.42, 2.2, 0.003, 14, 2.4], tray: { color: 0x101012, roughness: 0.2, env: 1.7, coat: 0.6 },
  wave: [
    [-6, -9.8, 4.7, 3.4, 24, 80, -34], [-4, -5.69, 2.5, 2.42, 24, 78.5, -29.9], [-3, -3.95, 1.62, 1.9, 23.8, 73.8, -26], [-2, -2.47, 1.2, 1.36, 23.5, 62.6, -19.3], [-1, -1.19, 0.96, 0.86, 23.7, 51.5, -8.9],
    [0, 0.25, 0.74, 0.46, 25, 42.1, 7.1], [1, 1.52, -0.19, -0.15, 24.5, 33.8, 23.5], [2, 2.48, -0.61, -0.5, 24.6, 33.8, 24.1], [3, 3.51, -0.96, -0.83, 21.1, 33.9, 21.4], [4, 4.53, -1.28, -1.14, 18.9, 33.8, 18.7], [6, 6.52, -1.92, -1.75, 17, 34.6, 15.6], [16, 16.85, -5.4, -4.8, 16.9, 36, 8],
  ],
};
