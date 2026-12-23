import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Estuche de CD: 142 × 125 × 10,4 mm, disco de 120 mm (1 unidad = 50 mm). */
export const JW = 2.84, JH = 2.5, JD = 0.208;
export const TRAY_X = 0.14; // el disco queda a la derecha de la bisagra
export const INLAY_W = 2.5, INLAY_H = 2.38; // contraportada, sin los lomos
/** Perno de la tapa: a 5 mm del canto izquierdo y a media altura, así la tapa abierta queda plana junto a la base. */
export const HINGE = { x: -JW / 2 + 0.1, z: 0 };
export const LID_OPEN = Math.PI;
const LID_X = -JW / 2 + 0.285; // la tapa empieza aquí: a su izquierda queda a la vista el lomo de la base
export const R_OUT = 1.2, R_IN = 0.36, R_HOLE = 0.15;
export const R_PRINT = 1.168, HUB = R_IN / R_PRINT; // radio impreso y, en proporción, el hueco del centro

export const box = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.014) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(x, y, z);
/** Placa (o marco, si `rim` > 0) con las esquinas derechas redondeadas y el canto algo matado. */
function slab(x0: number, x1: number, h: number, z0: number, z1: number, r: number, rim = 0, rl = 0.012) {
  const path = <T extends THREE.Path>(p: T, a: number, b: number, k: number, q: number, l: number) => {
    p.moveTo(a + l, -k); p.lineTo(b - q, -k); p.absarc(b - q, -k + q, q, -Math.PI / 2, 0, false); p.lineTo(b, k - q); p.absarc(b - q, k - q, q, 0, Math.PI / 2, false);
    p.lineTo(a + l, k); p.absarc(a + l, k - l, l, Math.PI / 2, Math.PI, false); p.lineTo(a, -k + l); p.absarc(a + l, -k + l, l, Math.PI, Math.PI * 1.5, false); return p;
  };
  const e = 0.007, s = path(new THREE.Shape(), x0 + e, x1 - e, h / 2 - e, r - e, rl);
  if (rim) s.holes.push(path(new THREE.Path(), x0 + rim, x1 - rim, h / 2 - rim, Math.max(0.012, r - rim), rl));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - e * 2, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 2, curveSegments: 9 }).translate(0, 0, z0 + e);
}
export function roundRect(x0: number, x1: number, h: number, r: number) {
  const s = new THREE.Shape(), k = h / 2; s.moveTo(x0, -k); s.lineTo(x1 - r, -k); s.absarc(x1 - r, -k + r, r, -Math.PI / 2, 0, false); s.lineTo(x1, k - r); s.absarc(x1 - r, k - r, r, 0, Math.PI / 2, false); s.lineTo(x0, k); s.closePath(); return s;
}
export function merge(list: THREE.BufferGeometry[]) {
  const flat = list.map((g) => { const f = g.index ? g.toNonIndexed() : g; if (f !== g) g.dispose(); return f; });
  const out = mergeGeometries(flat); flat.forEach((g) => g.dispose()); return out;
}
export function discUV(g: THREE.BufferGeometry, r: number) {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (r * 2) + 0.5, p.getY(i) / (r * 2) + 0.5);
  return g;
}

export function createCdGeometries() {
  const t = 0.032, zf = JD / 2 - t / 2;
  // tapa: cara, tres cantos, pestañas del libreto y dos brazos que bajan hasta los pernos
  const lw = JW / 2 - LID_X, lx = (JW / 2 + LID_X) / 2, arm = JH / 2 - 0.018;
  const lid = merge([
    slab(LID_X, JW / 2, JH, zf - t / 2, zf + t / 2, 0.085), slab(LID_X, JW / 2, JH, zf - 0.096, zf - t / 2, 0.085, 0.028),
    ...[-1, 1].flatMap((k) => [
      box(LID_X - HINGE.x + 0.09, 0.034, 0.1, (HINGE.x + LID_X + 0.09) / 2, k * arm, zf - 0.036, 0.012),
      new THREE.CylinderGeometry(0.066, 0.066, 0.034, 28).translate(HINGE.x, k * arm, HINGE.z),
      new THREE.CylinderGeometry(0.024, 0.024, 0.05, 16).translate(HINGE.x, k * (arm - 0.034), HINGE.z), // perno
    ]),
    ...[-1, 1].flatMap((k) => [-0.45, 0.75].map((x) => box(0.3, 0.06, 0.012, x, k * (JH / 2 - 0.06), zf - 0.052, 0.005))),
    box(0.012, 0.3, 0.05, JW / 2 + 0.002, 0, zf - 0.05, 0.004),
  ]).translate(-HINGE.x, 0, -HINGE.z);
  // base: fondo, cantos y lomo macizo, más corto en la zona de los brazos
  const zb = -JD / 2 + t / 2, bh = JH - 0.09, sx = -JW / 2 + 0.142, x0 = -JW / 2 + 0.34, bw = JW / 2 - 0.02 - x0, mh = JH - 0.052;
  const base = merge([
    box(0.36, bh, t, -JW / 2 + 0.185, 0, zb, 0.011), slab(x0, x0 + bw, mh, zb - t / 2, zb + t / 2, 0.075), slab(x0, x0 + bw, mh, zb + t / 2, zb + 0.1, 0.075, 0.022),
    box(0.046, bh, JD - 0.012, -JW / 2 + 0.025, 0, -0.002, 0.021), box(0.25, bh, 0.018, sx, 0, 0.09, 0.008), box(0.014, bh, 0.15, -JW / 2 + 0.262, 0, 0.012, 0.006),
    ...[-1, 1].flatMap((k) => [box(0.3, 0.02, 0.1, -JW / 2 + 0.19, k * (bh / 2 - 0.01), zb + 0.05, 0.009)]),
  ]);
  // bandeja: placa con el pocillo del disco y cuatro huecos para los dedos, y roseta central de doce dientes
  const deck = new THREE.Shape(), k = 1.212, x1 = JW / 2 - 0.036, q = 0.07, well = 1.214, fr = 0.25, fx = 0.9, fy = 0.88;
  deck.moveTo(-1.1, -k); deck.lineTo(x1 - q, -k); deck.absarc(x1 - q, -k + q, q, -Math.PI / 2, 0, false); deck.lineTo(x1, k - q); deck.absarc(x1 - q, k - q, q, 0, Math.PI / 2, false); deck.lineTo(-1.1, k); deck.closePath();
  const cut = new THREE.Path(), dist = Math.hypot(fx, fy), al = Math.acos((dist * dist + well * well - fr * fr) / (2 * dist * well));
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([i, j], n, all) => {
    const cx = i * fx, cy = j * fy, phi = Math.atan2(cy, cx), at = (a: number) => Math.atan2(Math.sin(a) * well - cy, Math.cos(a) * well - cx);
    const next = Math.atan2(all[(n + 1) % 4][1] * fy, all[(n + 1) % 4][0] * fx);
    cut.absarc(TRAY_X + cx, cy, fr, at(phi - al), at(phi + al), false);
    cut.absarc(TRAY_X, 0, well, phi + al, next - al, false);
  });
  cut.closePath(); deck.holes.push(cut);
  const tooth = (n: number) => {
    const a = (n / 12) * Math.PI * 2, w = 0.2, t = new THREE.Shape(); t.absarc(0, 0, 0.134, a - w, a + w, false); t.absarc(0, 0, 0.062, a + w * 0.72, a - w * 0.72, true); t.closePath();
    return new THREE.ExtrudeGeometry(t, { depth: 0.034, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 5 }).translate(TRAY_X, 0, -0.012);
  };
  const plate = (r: number, z0: number, z1: number, seg = 72) => new THREE.LatheGeometry([[0, z1], [r - 0.012, z1], [r, z1 - 0.012], [r, z0]].map(([a, c]) => new THREE.Vector2(a, c)), seg).rotateX(Math.PI / 2).translate(TRAY_X, 0, 0);
  const tray = merge([
    new THREE.ExtrudeGeometry(deck, { depth: 0.036, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.012, bevelOffset: -0.01, bevelSegments: 4, curveSegments: 40 }).translate(0, 0, -0.044),
    box(2.44, 2.4, 0.014, TRAY_X, 0, -0.055, 0.005), box(0.02, 2.36, 0.09, -1.09, 0, -0.01),
    plate(0.3, -0.05, -0.016), ...Array.from({ length: 12 }, (_, n) => tooth(n)),
  ]);
  const print = discUV(new THREE.RingGeometry(R_IN, R_PRINT, 112, 1), R_PRINT);
  const data = new THREE.RingGeometry(0.42, R_PRINT, 112, 1);
  const z = 0.012, rim = [[R_HOLE, -z], [R_OUT - 0.004, -z], [R_OUT, -z + 0.004], [R_OUT, z - 0.004], [R_OUT - 0.004, z], [R_HOLE, z], [R_HOLE, -z]].map(([a, b]) => new THREE.Vector2(a, b));
  const clear = new THREE.LatheGeometry(rim, 112).rotateX(Math.PI / 2); // policarbonato: canto y anillo interior
  const mirror = merge([[R_IN - 0.055, R_IN + 0.002], [R_PRINT - 0.002, R_OUT - 0.005]].map(([a, b]) => new THREE.RingGeometry(a, b, 112, 1))); // metal a la vista a los lados de la impresión
  const book = new THREE.BoxGeometry(2.4, 2.4, 0.016); // libreto, sujeto a la tapa
  const card = new THREE.ShapeGeometry(roundRect(-1.1, JW / 2 - 0.05, 2.39, 0.06), 9); // fondo oscuro de la bandeja: solo se ve de frente
  const inlay = new THREE.PlaneGeometry(INLAY_W, INLAY_H).rotateY(Math.PI); // contraportada, entre la bandeja y el fondo
  const strip = new THREE.PlaneGeometry(0.215, 2.36);
  const side = new THREE.PlaneGeometry(0.17, 2.36);
  const hit = new THREE.BoxGeometry(JW, JH, JD), lidHit = new THREE.BoxGeometry(lw, JH, 0.03).translate(lx - HINGE.x, 0, zf - HINGE.z);
  const all = { lid, base, tray, print, data, clear, mirror, book, card, inlay, strip, side, hit, lidHit };
  return { ...all, dispose() { Object.values(all).forEach((g) => g.dispose()); } };
}

/**
 * Lo que cambia entre un estuche y otro: piezas, separación en el estante, a qué altura va cada cosa, materiales y curva de «Wave».
 * `wave`: e, x, y, z, cabeceo, giro, alabeo. Cada curva está medida para su grosor: cajas vecinas nunca se atraviesan (hueco mínimo 0,07).
 */
export type CaseLook = {
  build: () => Record<Exclude<keyof ReturnType<typeof createCdGeometries>, "dispose">, THREE.BufferGeometry> & { dispose(): void }; pitch: number;
  z: { disc: number; book: number; inlay: number; tint: number; backing: number; stripF: number; stripB: number; side: number };
  glass: [tint: number, edge: number, env: number, haze: number, flat: number, gain: number]; wave: number[][]; tray: { color: number; roughness: number; env: number; coat: number };
  wrap?: boolean; // el lomo es un solo papel doblado (`strip`) y `side` es su cara interior
};
/** Estuche fino, el primero que tuvo el archivo. */
export const CLASSIC: CaseLook = {
  build: createCdGeometries, pitch: 0.222,
  z: { disc: 0.004, book: 0.058, inlay: -0.068, tint: -0.064, backing: 0.046, stripF: 0.078, stripB: -0.07, side: -JW / 2 + 0.036 },
  glass: [0.04, 0.3, 1.7, 0.003, 13, 1], tray: { color: 0x2a2a2c, roughness: 0.4, env: 1.15, coat: 0 },
  wave: [
    [-6, -9.8, 4.7, 3.4, 24, 80, -34], [-4, -5.69, 2.5, 2.42, 24, 78.5, -29.9], [-3, -3.95, 1.62, 1.9, 23.8, 73.8, -26], [-2, -2.47, 1.2, 1.36, 23.6, 62.6, -19.3], [-1, -1.18, 0.96, 0.88, 23.7, 51.5, -8.9],
    [0, 0.29, 0.74, 0.51, 24.7, 41.9, 7.2], [1, 1.45, -0.19, -0.07, 23.6, 33.3, 23.6], [2, 2.31, -0.61, -0.43, 23.3, 33.5, 24.2], [3, 3.22, -0.96, -0.77, 20.4, 33.6, 21.5], [4, 4.11, -1.28, -1.1, 18.6, 33.4, 18.7], [6, 5.85, -1.92, -1.74, 16.9, 34.3, 15.6], [16, 15.07, -5.4, -4.8, 16.9, 36, 8],
  ],
};

/**
 * Plástico transparente sin pasada de refracción (habría decenas a la vez): el brillo se suma a lo de detrás
 * y un velo oscuro, más denso en los cantos, le da cuerpo.
 */
export function createGlass(env: THREE.Texture, tint: number, edge: number, envI = 1, haze = 0, flat = 13, gain = 1) { // flat: cuánto se apagan los reflejos en las caras planas; gain: brillo de los cantos
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x000000, roughness: 0.14, ior: 1.52, envMap: env, envMapIntensity: envI, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  m.onBeforeCompile = (sh) => {
    // `smoke` (por vértice, 0 si la pieza no lo trae): plástico ahumado en las paredes, transparente en las caras
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float smoke;\nvarying float vSmoke;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSmoke = smoke;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSmoke;").replace("#include <opaque_fragment>", /* glsl */ `
      float gF = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
      // las caras planas no llegan a quemarse; los cantos conservan todo el destello
      float gEdge = smoothstep(.02, .2, length(fwidth(normal)));
      outgoingLight = mix(outgoingLight / (1. + outgoingLight * ${flat.toFixed(2)}), outgoingLight * ${gain.toFixed(2)}, gEdge);
      gl_FragColor = vec4(outgoingLight + ${haze.toFixed(3)} * (1. + gF * 6.), clamp(${tint.toFixed(3)} + gF * ${edge.toFixed(3)} + vSmoke, 0., 1.));`);
  };
  m.customProgramCacheKey = () => `gamedisc-glass-${tint}-${edge}-${haze}-${flat}-${gain}`;
  return m;
}

/** Cara de datos: la pista en espiral separa la luz como una red de difracción de 1,6 µm. */
export function createDataMaterial(env: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x7d8086, metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 0.5 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRad;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRad = normalMatrix * vec3(position.xy, 0.);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>
        varying vec3 vRad;
        vec3 band(float w){ vec3 x = vec3((w - .61) / .05, (w - .54) / .045, (w - .46) / .04); return exp(-x * x); }
        vec3 grating(vec3 L, vec3 V, vec3 rad, vec3 tan_){
          float along = dot(tan_, L + V), u = abs(dot(rad, L + V)) * 1.6; vec3 c = vec3(0.);
          for (int n = 1; n < 5; n++) c += band(u / float(n)) / float(n);
          return c * exp(-along * along * 26.);
        }`)
      .replace("#include <opaque_fragment>", /* glsl */ `
        vec3 gR = normalize(vRad), gT = normalize(cross(normal, gR)), gV = normalize(vViewPosition);
        outgoingLight += .85 * grating(normalize(vec3(-.45, .75, .6)), gV, gR, gT) + .6 * grating(normalize(vec3(.8, -.1, .7)), gV, gR, gT) + .45 * grating(normalize(vec3(-.2, -.8, .6)), gV, gR, gT);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "gamedisc-data";
  return m;
}
