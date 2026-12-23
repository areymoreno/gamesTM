import * as THREE from "three";

/**
 * El objeto físico: disco prensado, funda de cartón y luz de estudio.
 * Proporciones de un LP real: funda de 315 mm, disco de 302 mm, galleta de 100 mm, agujero de 7,2 mm.
 */
export const CW = 2.5, CH = 2.5, CD = 0.066, RR = 1.19;
export const LABEL_R = 0.392, HOLE_R = 0.028;
const BOARD = 0.007;

/* ---------- geometría ---------- */
function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
/** UV planas 0–1 para que la impresión envuelva también el canto. */
function planarUV(g: THREE.BufferGeometry, w: number, h: number) {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}
export function createGeometries() {
  const bevel = 0.0035;
  const board = new THREE.ExtrudeGeometry(roundedRect(CW - bevel * 2, CH - bevel * 2, 0.016), {
    depth: BOARD - bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 5,
  });
  board.computeBoundingBox();
  board.translate(0, 0, -board.boundingBox!.max.z); // cara impresa en z = 0
  planarUV(board, CW, CH);

  // perfil del disco: zona de galleta elevada, surcos hundidos y borde con reborde redondeado
  const P: [number, number][] = [
    [HOLE_R, 0.0125], [LABEL_R + 0.006, 0.0125], [LABEL_R + 0.016, 0.0085], [RR * 0.968, 0.0085],
    [RR * 0.978, 0.0115], [RR * 0.99, 0.0115], [RR * 0.997, 0.008], [RR, 0.003],
  ];
  const pts = [...P.map(([r, z]) => new THREE.Vector2(r, -z)), ...[...P].reverse().map(([r, z]) => new THREE.Vector2(r, z)), new THREE.Vector2(HOLE_R, -0.0125)];
  const disc = new THREE.LatheGeometry(pts, 160).rotateX(Math.PI / 2);

  const label = new THREE.RingGeometry(HOLE_R, LABEL_R, 72, 1);
  const inner = planarUV(new THREE.ShapeGeometry(roundedRect(2.42, 2.42, 0.05), 6), 2.42, 2.42);
  const spine = new THREE.BoxGeometry(0.012, CH - 0.008, CD - 0.003);
  const seam = new THREE.BoxGeometry(CW - 0.02, 0.008, CD - 0.008);
  return { board, disc, label, inner, spine, seam, dispose() { [board, disc, label, inner, spine, seam].forEach((g) => g.dispose()); } };
}

/* ---------- estudio: cajas de luz sobre fondo negro ---------- */
export function createStudio(ren: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), geo = new THREE.PlaneGeometry(1, 1), mats: THREE.Material[] = [];
  const room = new THREE.Mesh(new THREE.BoxGeometry(40, 30, 40), new THREE.MeshBasicMaterial({ color: 0x08080a, side: THREE.BackSide }));
  s.add(room);
  const box = (w: number, h: number, p: [number, number, number], power: number, tint = 0xffffff) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide });
    const q = new THREE.Mesh(geo, m); q.scale.set(w, h, 1); q.position.set(...p); q.lookAt(0, 0, 0); s.add(q); mats.push(m);
  };
  box(6, 4, [-7, 7, 5], 15, 0xfff4e6);    // principal, cálida
  box(1.6, 9, [9, 1, 3], 13, 0xe6efff);   // tira lateral, fría
  box(9, 1.2, [1, 9, -4], 10);            // contra cenital
  box(5, 1, [-3, -8, 5], 3, 0xe6efff);    // relleno bajo
  box(14, 8, [0, 1, 15], 0.45);           // rebote suave detrás de la cámara
  const pm = new THREE.PMREMGenerator(ren), rt = pm.fromScene(s, 0.02);
  pm.dispose(); geo.dispose(); room.geometry.dispose(); room.material.dispose(); mats.forEach((m) => m.dispose());
  return rt;
}

/* ---------- material del vinilo ---------- */
const random = (seed: number) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

/** Ruido polar (x = radio, y = ángulo): densidad del surco según el volumen de la música. */
export function createGrooveNoise() {
  const W = 1024, H = 64, d = new Uint8Array(W * H * 4), R = random(33);
  const coarse = Array.from({ length: 80 }, R), fine = Array.from({ length: W }, R);
  const ph = Array.from({ length: W }, () => R() * Math.PI * 2);
  for (let i = 0; i < W; i++) {
    const c = (i / W) * 78, k = Math.floor(c), f = c - k, base = coarse[k] * (1 - f) + coarse[k + 1] * f;
    for (let j = 0; j < H; j++) {
      const a = (j / H) * Math.PI * 2, o = (j * W + i) * 4;
      const wob = 0.5 + 0.5 * Math.sin(a * (2 + (k % 4)) + ph[k]);
      d[o] = 255 * (base * 0.75 + wob * 0.25); d[o + 1] = 255 * fine[i]; d[o + 2] = 0; d[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, W, H);
  t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export const VINYL_ENV = 2;
export type VinylUniforms = { uNoise: { value: THREE.Texture }; uSpin: { value: number }; uMouth: { value: number } };

/**
 * Los surcos son miles de crestas concéntricas: cada una refleja con la normal inclinada en sentido radial.
 * Se integra el entorno a lo largo de esa inclinación, y así salen los brillos en abanico de un vinilo real,
 * que se quedan quietos respecto a la luz mientras el disco gira.
 */
export function createVinylMaterial(env: THREE.Texture, noise: THREE.Texture) {
  const uniforms: VinylUniforms = { uNoise: { value: noise }, uSpin: { value: 0 }, uMouth: { value: -9 } };
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.16, metalness: 0, ior: 1.55, envMap: env, envMapIntensity: VINYL_ENV });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vDisc; varying vec3 vAx; varying vec3 vAy;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDisc = position.xy; vAx = normalMatrix * vec3(1.,0.,0.); vAy = normalMatrix * vec3(0.,1.,0.);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>
        varying vec2 vDisc; varying vec3 vAx; varying vec3 vAy;
        uniform sampler2D uNoise; uniform float uSpin; uniform float uMouth;
        float gapLine(float r, float c, float w){ float aa = fwidth(r); return 1. - smoothstep(w, w + aa + .0015, abs(r - c)); }`)
      .replace("#include <normal_fragment_maps>", /* glsl */ `#include <normal_fragment_maps>
        float gR = length(vDisc) / ${RR.toFixed(3)};
        vec2 gDir = vDisc / max(length(vDisc), 1e-4);
        vec3 gRad = normalize(vAx * gDir.x + vAy * gDir.y);
        float gLod = max(0., log2(fwidth(gR) * 1024.));
        vec2 gN = textureLod(uNoise, vec2(gR, atan(gDir.y, gDir.x) / 6.2831853), gLod).rg;
        float gGap = max(max(gapLine(gR, .515, .0028), gapLine(gR, .628, .0028)), max(gapLine(gR, .742, .0028), gapLine(gR, .861, .0028)));
        float gMask = smoothstep(.405, .412, gR) * (1. - smoothstep(.962, .967, gR)) * (1. - gGap);
        roughnessFactor = mix(roughnessFactor, .3, gMask);`)
      .replace("#include <lights_fragment_maps>", /* glsl */ `#include <lights_fragment_maps>
        if (gMask > .001) {
          vec3 acc = vec3(0.); float wsum = 0.;
          float amp = mix(.42, .85, gN.x);
          for (int i = 0; i < 12; i++) {
            float t = (float(i) + .5) / 6. - 1.;
            float w = exp(-t * t * 2.4);
            acc += getIBLRadiance(geometryViewDir, normalize(geometryNormal + gRad * t * amp), .26) * w; wsum += w;
          }
          acc *= (.62 + .5 * gN.x + .35 * (gN.y - .5)) / wsum;
          radiance = mix(radiance, acc, gMask);
        }`)
      .replace("#include <lights_fragment_end>", /* glsl */ `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          vec3 gT = normalize(cross(geometryNormal, gRad));
          vec3 gH = normalize(directionalLights[0].direction + geometryViewDir);
          float gTH = dot(gT, gH);
          float gS = pow(max(0., 1. - gTH * gTH), 260.) * max(0., dot(geometryNormal, directionalLights[0].direction));
          reflectedLight.directSpecular = mix(reflectedLight.directSpecular, directionalLights[0].color * gS * .02 * (.5 + gN.x), gMask);
        #endif
        // sombra de contacto junto a la boca de la funda
        float gX = vDisc.x * cos(uSpin) - vDisc.y * sin(uSpin);
        float gAO = mix(.12, 1., smoothstep(uMouth - .02, uMouth + .34, gX));
        reflectedLight.directSpecular *= gAO; reflectedLight.indirectSpecular *= gAO;`);
  };
  mat.customProgramCacheKey = () => "gamedisc-vinyl";
  return { mat, uniforms };
}

/** Grano fino de papel, para el relieve de funda, galleta y sobre interior. */
export function createPaperGrain() {
  const S = 256, c = document.createElement("canvas"); c.width = c.height = S;
  const x = c.getContext("2d")!, im = x.createImageData(S, S), R = random(91);
  for (let i = 0; i < S * S; i++) { const v = 118 + R() * 34; im.data.set([v, v, v, 255], i * 4); }
  x.putImageData(im, 0, 0);
  x.globalAlpha = 0.12;
  for (let i = 0; i < 420; i++) { // fibras
    const a = R() * Math.PI, l = 3 + R() * 9, px = R() * S, py = R() * S;
    x.strokeStyle = R() > 0.5 ? "#fff" : "#000"; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.anisotropy = 8;
  return t;
}

/* ---------- color de imprenta ---------- */
export type Ink = { h: number; s: number; l: number };
export const inkCss = (k: Ink, l = k.l, s = k.s) => `hsl(${k.h.toFixed(0)},${(s * 100).toFixed(0)}%,${(l * 100).toFixed(0)}%)`;

/** Tono dominante de la carátula (media circular ponderada por saturación). */
export function dominantInk(img: HTMLImageElement): Ink {
  const n = 24, c = document.createElement("canvas"); c.width = c.height = n;
  const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data, col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  let cx = 0, cy = 0, l = 0;
  for (let i = 0; i < d.length; i += 4) {
    col.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
    const k = hsl.s * (1 - Math.abs(hsl.l * 2 - 1)); l += hsl.l;
    cx += Math.cos(hsl.h * Math.PI * 2) * k; cy += Math.sin(hsl.h * Math.PI * 2) * k;
  }
  const px = n * n, h = ((Math.atan2(cy, cx) / (Math.PI * 2)) * 360 + 360) % 360;
  return { h, s: Math.min(0.62, (Math.hypot(cx, cy) / px) * 2.2), l: THREE.MathUtils.clamp((l / px) * 0.7, 0.13, 0.4) };
}
