import * as THREE from "three";
import { normalizeGame, type Game } from "./normalize";
import { sentences } from "./text";
import {
  CW, CH, CD, VINYL_ENV, createGeometries, createGrooveNoise, createPaperGrain, createStudio, createVinylMaterial,
  dominantInk, inkCss, type Ink, type VinylUniforms,
} from "./vinyl";
import { CASE, VINYL } from "./format";
import crops from "@/data/crops.json";
import { CLASSIC, INLAY_H, INLAY_W, JW, JH, TRAY_X, HINGE, LID_OPEN, createDataMaterial, createGlass, HUB } from "./cd";
import { REAL } from "./cd-real";
import { calm, createLiquid } from "./liquid";
import { createSheet } from "./sheet";
import type { GameSheet } from "./sheet-data";
import { runIntro } from "./intro";

type Format = "cd" | "lp";

type Slot = {
  g: Game;
  grp: THREE.Group;
  lp: THREE.Group;
  cd: THREE.Group;
  lid: THREE.Group;
  tray: THREE.Mesh;
  cdDisc: THREE.Group;
  book: THREE.Mesh;
  printMat: THREE.MeshPhysicalMaterial;
  tint: THREE.Mesh;
  inlay: THREE.Mesh;
  inlayMat: THREE.MeshPhysicalMaterial;
  rear?: { c: HTMLCanvasElement; t: THREE.Texture; art?: HTMLImageElement; shots: HTMLImageElement[] }; // contraportada del CD
  backing: THREE.Mesh;
  bookMat: THREE.MeshPhysicalMaterial;
  pageMat: THREE.MeshStandardMaterial;
  page?: { c: HTMLCanvasElement; t: THREE.CanvasTexture; shot?: HTMLImageElement };
  lidA: number;
  lidV: number;
  rec: THREE.Group;
  paper: THREE.Group;
  sleeveMat: THREE.MeshPhysicalMaterial;
  backMat: THREE.MeshPhysicalMaterial;
  labelMat: THREE.MeshStandardMaterial;
  spineMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  vinylMat: THREE.MeshPhysicalMaterial;
  vinyl: VinylUniforms;
  dim: number;
  ready: boolean;
  gen: number;
  img?: HTMLImageElement;
  ink: Ink;
  theme?: string;
  disc?: { c: HTMLCanvasElement; t: THREE.Texture; art?: HTMLImageElement; x: number; duo: boolean; low: boolean; logo?: HTMLCanvasElement | null };
  backCanvas?: HTMLCanvasElement;
  backTex?: THREE.Texture;
  spineCanvas?: HTMLCanvasElement;
  spineTex?: THREE.Texture;
  sleeve?: { c: HTMLCanvasElement; t: THREE.Texture };
  inked: boolean;
  thick: number;
  texs: THREE.Texture[];
  open: number;
  openT: number;
  spin: number;
};

const hash = (s: string) => [...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
const rnd = (seed: number) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const $ = (id: string) => document.getElementById(id)!;

const YMIN = 1975;
const YMAX = 2035;
const THICK = 1.6; // grosor de las fundas en «Estante», para que se lean los lomos
const REST = 0.12; // lo que asoma el vinilo en reposo
const smooth = (t: number) => t * t * (3 - 2 * t);

export function initArchive(root: HTMLElement, initial: Game[], apiUrl: string): () => void {
  const ac = new AbortController();
  const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void, o: AddEventListenerOptions = {}) =>
    window.addEventListener(t, f, { ...o, signal: ac.signal });

  const cs = getComputedStyle(document.documentElement);
  const SANS = (cs.getPropertyValue("--font-inter") || "Arial").trim() || "Arial";
  const MONO = (cs.getPropertyValue("--font-mono") || "monospace").trim() || "monospace";

  /* ---------- formato: estuche de CD o vinilo ---------- */
  let fmt: Format = "cd"; try { if (VINYL && localStorage.getItem("gd-format") === "lp") fmt = "lp"; } catch { /* sin almacenamiento */ }
  const BW = () => (fmt === "cd" ? JW : CW);
  const liquid = createLiquid(), sheet = $("sheet"), pages = createSheet(liquid);

  /* ---------- arte procedural / disco ---------- */
  function drawArt(x: CanvasRenderingContext2D, g: Game, S: number) {
    const R = rnd(hash(g.title)), h = R() * 360;
    const bg = x.createLinearGradient(0, 0, S, S);
    bg.addColorStop(0, `hsl(${h},55%,${30 + R() * 25}%)`);
    bg.addColorStop(1, `hsl(${(h + 60 + R() * 60) % 360},60%,${8 + R() * 18}%)`);
    x.fillStyle = bg; x.fillRect(0, 0, S, S);
    const style = hash(g.title) % 3;
    if (style === 0) {
      x.translate(S * 0.5, S * 0.62);
      for (let i = 0; i < 28; i++) { x.rotate((Math.PI * 2) / 28); x.fillStyle = `hsla(${h + 30},90%,70%,${i % 2 ? 0 : 0.18})`; x.beginPath(); x.moveTo(0, 0); x.lineTo(S, -S * 0.05); x.lineTo(S, S * 0.05); x.fill(); }
      x.setTransform(1, 0, 0, 1, 0, 0);
    } else if (style === 1) {
      for (let i = 0; i < 9; i++) { x.fillStyle = `hsla(${(h + R() * 120) % 360},70%,${30 + R() * 40}%,${0.35 + R() * 0.4})`; x.fillRect(R() * S * 0.8, R() * S * 0.8, S * (0.1 + R() * 0.4), S * (0.1 + R() * 0.4)); }
    } else {
      for (let i = 0; i < 14; i++) { x.strokeStyle = `hsla(${h + i * 8},80%,${50 + i}%,.35)`; x.lineWidth = S * 0.012; x.beginPath(); for (let t = 0; t <= S; t += 8) x.lineTo(t, S * (0.15 + i * 0.06) + Math.sin((t / S) * 7 + i) * S * 0.05); x.stroke(); }
    }
    x.fillStyle = "#fff"; x.textBaseline = "top"; x.font = `700 ${S * 0.1}px ${SANS}`;
    const words = g.title.toUpperCase().split(" "); let line = ""; const ls: string[] = [];
    for (const t of words) { if ((line + " " + t).length > 13 && line) { ls.push(line); line = t; } else line = line ? line + " " + t : t; }
    ls.push(line);
    ls.slice(0, 3).forEach((l, i) => { x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = S * 0.02; x.fillText(l, S * 0.07, S * 0.07 + i * S * 0.105); });
    x.shadowBlur = 0;
  }
  // recorte cuadrado: las de SteamGridDB ya son 1:1; las de IGDB (3:4) se recortan por arriba
  function crop(img: HTMLImageElement, slug: string): [number, number, number] {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (Math.abs(w - h) / Math.max(w, h) < 0.06) return [0, 0, Math.min(w, h)];
    const own = (crops as Record<string, number>)[slug]; if (own !== undefined && h > w) return [0, (h - w) * own, w];
    const side = Math.min(w, h * 0.92); return [(w - side) / 2, h * 0.03, side];
  }
  function drawSleeve(c: HTMLCanvasElement, g: Game, img: HTMLImageElement | null) {
    const S = c.width, x = c.getContext("2d")!;
    if (img) {
      const [sx, sy, side] = crop(img, g.slug);
      x.drawImage(img, sx, sy, side, side, 0, 0, S, S);
    } else {
      drawArt(x, g, S);
      x.fillStyle = "#fff"; x.font = `500 ${S * 0.032}px ${MONO}`; x.textBaseline = "top";
      x.fillText(`${g.platform.toUpperCase()} · ${g.year}`, S * 0.07, S * 0.9);
    }
    if (fmt === "lp") sleeveWear(x, g, S);
  }
  /** Huella de uso muy leve: hendido junto al lomo y cantos algo rozados. */
  function sleeveWear(x: CanvasRenderingContext2D, g: Game, S: number) {
    const R = rnd(hash(g.title + "wear")), u = S / 1024;
    const cr = x.createLinearGradient(16 * u, 0, 30 * u, 0);
    cr.addColorStop(0, "rgba(0,0,0,0)"); cr.addColorStop(0.45, "rgba(0,0,0,.26)"); cr.addColorStop(0.6, "rgba(255,255,255,.16)"); cr.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = cr; x.fillRect(16 * u, 0, 14 * u, S);
    for (let i = 0; i < 170; i++) {
      const side = Math.floor(R() * 4), t = R() * S, l = (4 + R() * 26) * u, w = (0.5 + R() * 0.9) * u;
      x.fillStyle = `rgba(255,250,240,${0.03 + R() * 0.09})`;
      if (side === 0) x.fillRect(t, 0, l, w); else if (side === 1) x.fillRect(t, S - w, l, w); else if (side === 2) x.fillRect(0, t, w, l); else x.fillRect(S - w, t, w, l);
    }
  }
  function wrap(x: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
    const words = text.split(" "), lines: string[] = []; let line = "";
    for (const w of words) { const t = line ? line + " " + w : w; if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
    lines.push(line);
    if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/[\s.,;:]+$/, "") + "…"; }
    return lines;
  }
  /** Descripción completa si ya ha llegado la ficha; si no, el resumen. En una línea: los impresos no llevan párrafos. */
  const aboutOf = (g: Game) => (plates.get(g.id)?.about || g.desc || g.genre).replace(/\n+/g, " ");
  /** Texto en líneas; si ni con la letra más pequeña cabe (Street Fighter II, 3.130 letras), acaba en frase entera. */
  function wrapWhole(x: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
    let t = text, max = text.length; while (max > 200 && wrap(x, t, maxW, 999).length > maxLines) { max -= 60; t = sentences(text, max); }
    return wrap(x, t, maxW, maxLines);
  }
  /** Dos líneas de longitud parecida, sin dejar una palabra suelta. */
  function balanced(x: CanvasRenderingContext2D, text: string, maxW: number) {
    let best = wrap(x, text, maxW, 2); if (best.length < 2 || best[1].endsWith("…")) return best;
    for (let w = maxW; w > maxW * 0.5; w -= maxW * 0.04) { const l = wrap(x, text, w, 3); if (l.length > 2) break; best = l; }
    return best;
  }
  const catalog = (g: Game) => `GD-${String(g.id).padStart(5, "0")}`;
  const spaced = (x: CanvasRenderingContext2D, px: number) => { x.letterSpacing = `${px}px`; };

  /** Contraportada: tinta de la carátula, ficha y lista de caras. */
  function drawBack(c: HTMLCanvasElement, s: Slot) {
    const { g, ink } = s, S = c.width, x = c.getContext("2d")!, u = S / 1024, M = 72 * u;
    const bg = x.createLinearGradient(0, 0, S * 0.4, S);
    bg.addColorStop(0, inkCss(ink, 0.21, ink.s * 0.7)); bg.addColorStop(1, inkCss(ink, 0.13, ink.s * 0.7));
    x.fillStyle = bg; x.fillRect(0, 0, S, S);
    const ivory = (a: number) => `rgba(243,238,226,${a})`;
    x.textBaseline = "top"; x.textAlign = "left"; x.fillStyle = ivory(0.95); x.font = `600 ${58 * u}px ${SANS}`; spaced(x, -1.6 * u);
    let y = M; wrap(x, g.title, S - M * 2, 3).forEach((l) => { x.fillText(l, M, y); y += 62 * u; });
    spaced(x, 0); y += 18 * u; x.fillStyle = ivory(0.6); x.font = `400 ${22 * u}px ${MONO}`;
    x.fillText(`${g.dev} · ${g.year}`.slice(0, 60), M, y); y += 58 * u;
    x.fillStyle = ivory(0.25); x.fillRect(M, y, S - M * 2, 1.5 * u); y += 34 * u;
    x.fillStyle = ivory(0.82); x.font = `400 ${26 * u}px ${SANS}`;
    wrap(x, g.desc, S - M * 2, 7).forEach((l) => { x.fillText(l, M, y); y += 38 * u; });
    const base = S - M - 150 * u;
    x.fillStyle = ivory(0.25); x.fillRect(M, base - 34 * u, S - M * 2, 1.5 * u);
    x.fillStyle = ivory(0.95); x.font = `600 ${22 * u}px ${SANS}`; x.fillText("Side A", M, base);
    x.fillStyle = ivory(0.75); x.font = `400 ${22 * u}px ${SANS}`; wrap(x, s.theme ?? "Main theme", S * 0.5, 2).forEach((l, i) => x.fillText(l, M, base + (32 + i * 28) * u));
    x.fillStyle = ivory(0.5); x.font = `400 ${18 * u}px ${MONO}`; x.fillText(`${catalog(g)} · 33⅓ RPM · ${g.platform}`.slice(0, 52), M, S - M - 20 * u);
    const bw = 190 * u, bh = 112 * u, bx = S - M - bw, by = S - M - bh, R = rnd(hash(g.title + "bc"));
    x.fillStyle = "#f3eee2"; x.fillRect(bx, by, bw, bh); x.fillStyle = "#111";
    for (let k = bx + 14 * u; k < bx + bw - 16 * u;) { const w = (1 + Math.floor(R() * 3)) * 1.6 * u; x.fillRect(k, by + 12 * u, w, bh - 42 * u); k += w + (1 + Math.floor(R() * 3)) * 1.6 * u; }
    x.font = `400 ${15 * u}px ${MONO}`; x.textAlign = "center"; x.fillText(String(g.id).padStart(12, "0"), bx + bw / 2, by + bh - 23 * u); x.textAlign = "left";
    sleeveWear(x, g, S);
  }
  /** Contraportada del CD: ilustración limpia arriba, capturas y, debajo, el logotipo junto al texto; al pie, créditos y código de barras. */
  function drawRear(s: Slot) {
    const r = s.rear; if (!r) return;
    const { g, ink } = s, W = r.c.width, H = r.c.height, x = r.c.getContext("2d")!, M = 88, IW = W - M * 2, own = plates.get(g.id), ivory = (a: number) => `rgba(243,238,226,${a})`;
    const cover = (im: HTMLImageElement, dx: number, dy: number, dw: number, dh: number, fy = 0.5) => {
      const w = im.naturalWidth, h = im.naturalHeight, k = Math.max(dw / w, dh / h), sw = dw / k, sh = dh / k;
      x.imageSmoothingEnabled = w > 420; x.imageSmoothingQuality = "high"; x.drawImage(im, (w - sw) / 2, (h - sh) * fy, sw, sh, dx, dy, dw, dh); x.imageSmoothingEnabled = true;
    };
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.textBaseline = "top"; x.textAlign = "left"; spaced(x, 0);
    const deep = inkCss(ink, 0.1, ink.s * 0.7); x.fillStyle = deep; x.fillRect(0, 0, W, H);
    // la ilustración queda libre: `focus` encuadra a la altura de las caras para que no las tapen las capturas
    // el texto entra entero: se prueba con letra más pequeña y menos ilustración hasta que cabe
    const n = Math.min(3, r.shots.length), gap = 26, sw = n ? Math.min(460, (IW - gap * (n - 1)) / n) : 0, sh = sw * 0.6, base = H - M - 214, lw = 440, tw = IW - lw - 64, text = aboutOf(g);
    const start = (b: number) => (n ? b - 14 + sh : b + 100) + 46, areaOf = (b: number) => base - 80 - start(b);
    const [size, band] = ([[50, 560], [44, 560], [39, 560], [35, 560], [32, 540], [30, 490], [28, 440], [26, 390], [24, 340], [22, 300], [20.5, 260]] as const).find(([z, b]) => { x.font = `400 ${z}px ${SANS}`; return wrap(x, text, tw, 99).length * z * 1.38 <= areaOf(b); }) ?? [20.5, 260];
    const top = band + 140; if (r.art) { const k = Math.max(W / r.art.naturalWidth, top / r.art.naturalHeight), hh = r.art.naturalHeight * k, over = Math.max(1, hh - top), at = own?.disc?.y ?? 0.4; cover(r.art, 0, 0, W, top, clamp((at * hh - band * 0.46) / over, 0, 1)); }
    const [cr, cg, cb] = x.getImageData(W - 1, H - 1, 1, 1).data, veil = (a: number) => `rgba(${cr},${cg},${cb},${a})`;
    const fade = x.createLinearGradient(0, 0, 0, top); fade.addColorStop(0, veil(0.12)); fade.addColorStop(0.55, veil(0.08)); fade.addColorStop(0.97, veil(1)); fade.addColorStop(1, veil(1)); x.fillStyle = fade; x.fillRect(0, 0, W, top + 1);
    // capturas: tres en fila; con menos, centradas
    const sy = band - 14;
    const left = (W - sw * n - gap * Math.max(0, n - 1)) / 2;
    for (let i = 0; i < n; i++) { const sx = left + i * (sw + gap); x.save(); x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = 30; x.shadowOffsetY = 8; x.fillStyle = "#f3eee2"; x.fillRect(sx - 5, sy - 5, sw + 10, sh + 10); x.restore(); cover(r.shots[i], sx, sy, sw, sh); }
    // logotipo a la izquierda y texto a la derecha
    const y0 = start(band), area = areaOf(band), logo = s.disc?.logo, tx = M + lw + 64;
    if (logo) { const k = Math.min(lw / logo.width, Math.min(area, 300) / logo.height), w = logo.width * k, h = logo.height * k; x.save(); x.shadowColor = "rgba(0,0,0,.5)"; x.shadowBlur = 18; x.imageSmoothingQuality = "high"; x.drawImage(logo, M + (lw - w) / 2, y0 + (area - h) / 2, w, h); x.restore(); }
    else if (logo === null) { x.fillStyle = ivory(0.96); x.font = `600 58px ${SANS}`; spaced(x, -1.4); const ls = wrap(x, g.title, lw, 4); ls.forEach((l, i) => x.fillText(l, M, y0 + (area - ls.length * 64) / 2 + i * 64)); spaced(x, 0); }
    x.fillStyle = ivory(0.92); const lead = size * 1.38;
    x.font = `400 ${size}px ${SANS}`; const lines = wrapWhole(x, text, tw, Math.max(1, Math.floor(area / lead))); let y = y0 + (area - lines.length * lead) / 2 + lead * 0.14; lines.forEach((l) => { x.fillText(l, tx, y); y += lead; });
    // pie
    x.fillStyle = ivory(0.28); x.fillRect(M, base - 34, IW, 2);
    const bw = 300, bh = 176, bx = W - M - bw, by = H - M - bh, room = IW - bw - 70;
    x.fillStyle = ivory(0.95); x.font = `600 31px ${SANS}`; x.fillText(wrap(x, g.publisher && g.publisher !== "—" && g.publisher !== g.dev ? `${g.dev} · ${g.publisher}` : g.dev, room, 1)[0], M, base);
    x.fillStyle = ivory(0.72); x.font = `400 27px ${SANS}`; const line = [g.genre, ...(own?.modes ?? [])].filter(Boolean).slice(0, 4).join(" · "); x.fillText(wrap(x, line, room, 1)[0], M, base + 48);
    if (s.theme) x.fillText(wrap(x, `Playing: ${s.theme}`, room, 1)[0], M, base + 90);
    x.fillStyle = ivory(0.5); x.font = `400 22px ${MONO}`; x.fillText(`GAMEDISC™ · ${catalog(g)} · ${g.year}`, M, H - M - 24);
    const R = rnd(hash(g.title + "bc")); x.fillStyle = "#f3eee2"; x.fillRect(bx, by, bw, bh); x.fillStyle = "#111";
    for (let k = bx + 22; k < bx + bw - 26;) { const w = (1 + Math.floor(R() * 3)) * 2.5; x.fillRect(k, by + 18, w, bh - 66); k += w + (1 + Math.floor(R() * 3)) * 2.5; }
    x.font = `400 23px ${MONO}`; x.textAlign = "center"; x.fillText(String(g.id).padStart(12, "0"), bx + bw / 2, by + bh - 36); x.textAlign = "left";
    r.t.needsUpdate = true;
  }
  /** La contraportada solo se imprime en el juego abierto. */
  function printRear(s: Slot) {
    if (fmt !== "cd" || !s.ready) return;
    if (!s.rear) {
      const c = document.createElement("canvas"); c.width = 1612; c.height = Math.round((1612 * INLAY_H) / INLAY_W); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; s.texs.push(t);
      s.rear = { c, t, shots: [] }; s.inlayMat.map = t; s.inlayMat.color.set(0xffffff); s.inlayMat.needsUpdate = true; s.inlay.visible = true;
    }
    const r = s.rear, own = plates.get(s.g.id); drawRear(s); if (!own || r.art) return;
    const load = (url: string, done: (im: HTMLImageElement) => void) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => { if (disposed || s.rear !== r) return; done(im); drawRear(s); }; im.src = url; };
    const art = own.disc ?? own.hero; if (art) load(art.url, (im) => { r.art = im; });
    const pool = own.shots.length > 3 ? own.shots.slice(1, 4) : own.shots, got: HTMLImageElement[] = []; // la primera ya está en el libreto
    pool.forEach((p, i) => load(p.w <= 420 ? p.url.replace("t_720p", "t_original") : p.url, (im) => { got[i] = im; r.shots = got.filter(Boolean); }));
  }
  /** Página interior del libreto: una captura a sangre y, debajo, el texto. */
  function drawPage(c: HTMLCanvasElement, s: Slot) {
    const { g, ink } = s, S = c.width, x = c.getContext("2d")!, u = S / 1024, M = 64 * u, shot = s.page?.shot, text = aboutOf(g);
    x.font = `600 ${58 * u}px ${SANS}`; spaced(x, -1.4 * u); const title = wrap(x, g.title, S - M * 2, 2); spaced(x, 0);
    // el texto entra entero: se prueba con letra más pequeña y menos foto hasta que cabe
    const room = (h: number) => S * (1 - h) - (44 + title.length * 62 + 14 + 78) * u, fits = ([z, h]: readonly [number, number]) => { x.font = `400 ${z * u}px ${SANS}`; return wrap(x, text, S - M * 2, 99).length * z * 1.36 * u <= room(h); };
    const [size, photo] = ([[28, 0.56], [26, 0.54], [24, 0.5], [22, 0.46], [20.5, 0.42], [19, 0.36], [18, 0.3], [17, 0.24]] as const).find(fits) ?? [17, 0.24], H = S * photo;
    x.fillStyle = "#eee8da"; x.fillRect(0, 0, S, S); x.fillStyle = inkCss(ink, 0.2); x.fillRect(0, 0, S, H);
    if (shot) { const w = shot.naturalWidth, h = shot.naturalHeight, k = Math.max(S / w, H / h), sw = S / k, sh = H / k; x.imageSmoothingEnabled = w > 420; x.imageSmoothingQuality = "high"; x.drawImage(shot, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, S, H); x.imageSmoothingEnabled = true; }
    else if (s.img) { const [sx, sy, side] = crop(s.img, g.slug); x.globalAlpha = 0.4; x.drawImage(s.img, sx, sy + side * 0.2, side, side * photo, 0, 0, S, H); x.globalAlpha = 1; }
    x.textBaseline = "top"; x.textAlign = "left"; x.fillStyle = "#17150f"; x.font = `600 ${58 * u}px ${SANS}`; spaced(x, -1.4 * u);
    let y = H + 44 * u; title.forEach((l) => { x.fillText(l, M, y); y += 62 * u; }); spaced(x, 0);
    y += 14 * u; x.fillStyle = "rgba(23,21,15,.78)"; x.font = `400 ${size * u}px ${SANS}`; wrapWhole(x, text, S - M * 2, Math.floor(room(photo) / (size * 1.36 * u))).forEach((l) => { x.fillText(l, M, y); y += size * 1.36 * u; });
    x.fillStyle = "rgba(23,21,15,.55)"; x.font = `400 ${17 * u}px ${MONO}`; x.fillText(`${g.dev} · ${g.year}`.slice(0, 46), M, S - 54 * u); x.textAlign = "right"; x.fillText(catalog(g), S - M, S - 54 * u); x.textAlign = "left";
    // sombra del pliegue junto a la bisagra (el lado derecho al verla abierta)
    const f = x.createLinearGradient(S * 0.9, 0, S, 0); f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(1, "rgba(0,0,0,.28)"); x.fillStyle = f; x.fillRect(S * 0.9, 0, S * 0.1, S);
  }
  /** Serigrafía del CD: la ilustración (o tinta plana si no hay) con el logotipo entero en la mitad de arriba y los créditos en la de abajo. */
  function drawDisc(c: HTMLCanvasElement, s: Slot) {
    const { g, ink } = s, S = c.width, R = S / 2, x = c.getContext("2d")!, d = s.disc!; x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingQuality = "high";
    if (d.art && !d.duo) {
      const w = d.art.naturalWidth, h = d.art.naturalHeight, k = Math.min(w, h); x.drawImage(d.art, (w - k) * d.x, (h - k) / 2, k, k, 0, 0, S, S);
      const v = x.createLinearGradient(0, 0, 0, S); v.addColorStop(0, `rgba(0,0,0,${d.low ? 0.35 : 0.5})`); v.addColorStop(d.low ? 0.25 : 0.42, `rgba(0,0,0,${d.low ? 0 : 0.08})`); v.addColorStop(d.low ? 0.55 : 0.7, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.6)"); x.fillStyle = v; x.fillRect(0, 0, S, S);
    } else {
      const v = x.createLinearGradient(0, 0, S * 0.3, S); const sat = clamp(ink.s, 0.1, 0.5); v.addColorStop(0, inkCss(ink, 0.36, sat)); v.addColorStop(1, inkCss(ink, 0.24, sat)); x.fillStyle = v; x.fillRect(0, 0, S, S);
      if (d.art) { // captura a dos tintas, que se funde hacia el logotipo
        const w = d.art.naturalWidth, h = d.art.naturalHeight, k = Math.min(w, h), o = document.createElement("canvas"); o.width = o.height = S / 2; const y = o.getContext("2d")!; y.imageSmoothingQuality = "high"; y.drawImage(d.art, (w - k) / 2, (h - k) / 2, k, k, 0, 0, S / 2, S / 2);
        const m = y.createLinearGradient(0, S * 0.12, 0, S * 0.3); m.addColorStop(0, "rgba(0,0,0,0)"); m.addColorStop(1, "#000"); y.globalCompositeOperation = "destination-in"; y.fillStyle = m; y.fillRect(0, 0, S / 2, S / 2);
        x.globalAlpha = 0.8; x.globalCompositeOperation = "luminosity"; x.drawImage(o, 0, 0, S, S); x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
        const f = x.createLinearGradient(0, S * 0.7, 0, S); f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(1, "rgba(0,0,0,.6)"); x.fillStyle = f; x.fillRect(0, 0, S, S);
      }
      x.strokeStyle = "rgba(255,255,255,.16)"; x.lineWidth = S * 0.0016; for (const r of [HUB + 0.03, 0.965]) { x.beginPath(); x.arc(R, R, R * r, 0, Math.PI * 2); x.stroke(); }
    }
    const up = (HUB + 0.93) / 2 + 0.005, cy = d.low ? -up : up; // con caras arriba, el logotipo baja y los créditos suben
    if (d.logo) {
      const a = d.logo.width / d.logo.height; let h = 0.5, w = h * a; if (w > 1.36) { w = 1.36; h = w / a; }
      while (Math.hypot(w / 2, up + h / 2) > 0.92) { w *= 0.98; h *= 0.98; }
      x.save(); x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = S * 0.012; x.drawImage(d.logo, R - (w * R) / 2, R - (cy + h / 2) * R, w * R, h * R); x.restore();
    } else if (d.logo === null) {
      x.fillStyle = "#f6f1e4"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `700 ${S * 0.058}px ${SANS}`; const ls = balanced(x, g.title, S * 0.56); ls.forEach((l, i) => x.fillText(l, R, R - cy * R + (i - (ls.length - 1) / 2) * S * 0.064));
    }
    // créditos en arco, legibles desde abajo
    const arc = (t: string, r: number, px: number, font: string, a: number) => {
      x.font = `500 ${px}px ${font}`; x.fillStyle = `rgba(255,255,255,${a})`; x.textAlign = "center"; x.textBaseline = "middle"; const gap = px * 0.09, ws = [...t].map((q) => x.measureText(q).width + gap), all = ws.reduce((m, w) => m + w, 0); const k = d.low ? -1 : 1; let at = (k * all) / 2 / r;
      [...t].forEach((q, i) => { at -= (k * ws[i]) / 2 / r; x.save(); x.translate(R, R); x.rotate(at); x.fillText(q, 0, k * r); x.restore(); at -= (k * ws[i]) / 2 / r; });
    };
    arc(`${g.dev} · ${g.year}`.slice(0, 48), R * 0.87, S * 0.017, SANS, 0.92); arc(`GAMEDISC™ · ${catalog(g)} · COMPACT DISC`, R * 0.925, S * 0.0115, MONO, 0.7);
  }
  function paintDisc(s: Slot) { if (s.disc) { drawDisc(s.disc.c, s); s.disc.t.needsUpdate = true; } }
  /** Galleta impresa: tinta plana, franja con la carátula y tipografía de sello discográfico. */
  function drawLabel(c: HTMLCanvasElement, s: Slot) {
    const { g, ink, img } = s, S = c.width, x = c.getContext("2d")!, m = S / 2, u = S / 512;
    x.fillStyle = inkCss(ink, clamp(ink.l + 0.06, 0.2, 0.42)); x.fillRect(0, 0, S, S);
    x.save(); x.beginPath(); x.rect(0, 0, S, S * 0.4); x.clip();
    if (img) { const [sx, sy, side] = crop(img, g.slug); x.drawImage(img, sx, sy + side * 0.14, side, side * 0.4, 0, 0, S, S * 0.4); }
    else { x.fillStyle = inkCss(ink, 0.5); x.fillRect(0, 0, S, S * 0.4); }
    x.restore();
    const ivory = "#f6f1e4"; x.fillStyle = ivory; x.fillRect(0, S * 0.4, S, 2 * u);
    x.textBaseline = "alphabetic"; x.font = `500 ${17 * u}px ${MONO}`;
    x.textAlign = "left"; x.fillText("SIDE A", 44 * u, m + 2 * u); x.fillText("33⅓ RPM", 36 * u, m + 24 * u);
    x.textAlign = "right"; x.fillText("STEREO", S - 36 * u, m + 2 * u); x.fillText(catalog(g), S - 36 * u, m + 24 * u);
    x.textAlign = "center"; x.font = `700 ${31 * u}px ${SANS}`; spaced(x, -0.6 * u);
    const ls = balanced(x, g.title, S * 0.68); ls.forEach((l, i) => x.fillText(l, m, (336 + i * 34) * u)); spaced(x, 0);
    x.font = `400 ${18 * u}px ${SANS}`; x.fillText(g.dev.slice(0, 30), m, (336 + ls.length * 34) * u);
    x.font = `500 ${15 * u}px ${MONO}`; x.fillText(`℗ ${g.year}`, m, (366 + ls.length * 34) * u);
    // anillo del prensado
    for (const [r, a] of [[0.33, 0.3], [0.336, -0.22], [0.975, 0.35]] as const) { x.strokeStyle = a > 0 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${-a})`; x.lineWidth = 2 * u; x.beginPath(); x.arc(m, m, m * r, 0, Math.PI * 2); x.stroke(); }
  }
  function drawSpine(c: HTMLCanvasElement, s: Slot) {
    const { g, ink, img } = s, W = c.width, H = c.height, x = c.getContext("2d")!;
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (fmt === "cd") { // tira de la contraportada: los colores de la carátula
      x.fillStyle = inkCss(ink, 0.16); x.fillRect(0, 0, W, H);
      if (img) { const [sx, sy, side] = crop(img, g.slug); // solo los colores: a este tamaño el dibujo se vería borroso y estorbaría al texto
        const wash = document.createElement("canvas"); wash.width = 1; wash.height = 7; const wx = wash.getContext("2d")!; wx.imageSmoothingQuality = "high"; wx.drawImage(img, sx, sy, side * 0.3, side, 0, 0, 1, 7);
        x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(wash, 0, 0.5, 1, 6, 0, 0, W, H); x.fillStyle = "rgba(0,0,0,.5)"; x.fillRect(0, 0, W, H); }
      x.translate(W / 2, 0); x.rotate(Math.PI / 2); x.textBaseline = "middle"; x.fillStyle = "#f6f1e4";
      const dev = g.dev.slice(0, 22); x.font = `400 ${W * 0.36}px ${SANS}`; x.textAlign = "right"; x.fillText(dev, H * 0.97, 0);
      const room = H * 0.9 - x.measureText(dev).width, wide = (t: string, k: number) => { x.font = `600 ${W * k}px ${SANS}`; return x.measureText(t).width; };
      // si no cabe se reduce un poco; si aun así no cabe, manda el subtítulo («Wrath of the Lich King»), que es lo que distingue al juego
      const cut = g.title.indexOf(": "), title = wide(g.title, 0.4) > room && cut > 0 ? g.title.slice(cut + 2) : g.title, k = clamp((0.5 * room) / wide(title, 0.5), 0.4, 0.5);
      x.font = `600 ${W * k}px ${SANS}`; x.textAlign = "left"; x.fillText(wrap(x, title, room, 1)[0], H * 0.03, 0);
      x.setTransform(1, 0, 0, 1, 0, 0); return;
    }
 x.fillStyle = inkCss(ink, ink.l * 0.85); x.fillRect(0, 0, W, H);
    x.translate(W / 2, 0); x.scale(1 / Math.sqrt(THICK), 1); x.rotate(Math.PI / 2); x.textBaseline = "middle"; x.fillStyle = "#f6f1e4";
    x.font = `600 ${W * 0.62}px ${SANS}`; x.textAlign = "left"; x.fillText(wrap(x, g.title, H * 0.6, 1)[0], H * 0.035, 0);
    x.font = `400 ${W * 0.5}px ${SANS}`; x.textAlign = "right"; x.fillText(g.dev.slice(0, 24), H * 0.965, 0);
    x.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* ---------- escena ---------- */
  const ren = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  ren.setClearColor(0x000000, 0); ren.domElement.style.zIndex = "1"; root.classList.add("stage");
  ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.setSize(innerWidth, innerHeight);
  ren.toneMapping = THREE.NeutralToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.outputColorSpace = THREE.SRGBColorSpace;
  root.appendChild(ren.domElement);
  const scene = new THREE.Scene();
  const envRT = createStudio(ren), env = envRT.texture;
  const cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 100); cam.position.set(0, 0, 13);
  const key = new THREE.DirectionalLight(0xfffaf2, 2.3); key.position.set(-6, 8, 9); scene.add(key);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = 0.012; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 32 }); key.shadow.camera.updateProjectionMatrix();
  const fill = new THREE.DirectionalLight(0xf0f4ff, 1.05); fill.position.set(8, 2, 9); scene.add(fill);
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));

  const geo = createGeometries(), grain = createPaperGrain(), grooveNoise = createGrooveNoise();
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xe4dfd2, roughness: 0.95, bumpMap: grain, bumpScale: 0.4, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.3 });
  const SLEEVE = { env: 0.32, spec: 0.55, coat: 0.38 };

  const look = (new URLSearchParams(location.search).get("case") ?? CASE) === "classic" ? CLASSIC : REAL, cdg = look.build(), dataMat = createDataMaterial(env);
  const shellMat = createGlass(env, ...look.glass), trayMat = new THREE.MeshPhysicalMaterial({ color: look.tray.color, roughness: look.tray.roughness, clearcoat: look.tray.coat, clearcoatRoughness: 0.08, specularIntensity: 1, envMap: env, envMapIntensity: look.tray.env }), mirrorMat = new THREE.MeshStandardMaterial({ color: 0xaeb2b8, metalness: 1, roughness: 0.28, envMap: env, envMapIntensity: 0.9 }), clearMat = createGlass(env, 0.1, 0.35, 1.8);
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd9d3c4, roughness: 0.9, transparent: true, envMap: env, envMapIntensity: 0.3 });
  const tintMat = new THREE.MeshPhysicalMaterial({ color: 0x07090a, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.25, envMap: env, envMapIntensity: 0.5, transparent: true });
  const backingMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.5, envMap: env, envMapIntensity: 0.4, side: THREE.BackSide }); // solo se ve por detrás: tapa el libreto
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  let slots: Slot[] = [];
  function makeSlot(g: Game): Slot {
    const grp = new THREE.Group();
    const card = () => new THREE.MeshPhysicalMaterial({ color: 0x3a3a40, roughness: 0.55, bumpMap: grain, bumpScale: 0.1, specularIntensity: SLEEVE.spec, clearcoat: SLEEVE.coat, clearcoatRoughness: 0.24, envMap: env, envMapIntensity: SLEEVE.env });
    const matte = (roughness: number) => new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness, envMap: env, envMapIntensity: SLEEVE.env });
    const sleeveMat = card(), backMat = card(), labelMat = matte(0.7), spineMat = matte(0.6), trimMat = matte(0.7);
    labelMat.bumpMap = grain; labelMat.bumpScale = 0.3;
    const { mat: vinylMat, uniforms: vinyl } = createVinylMaterial(env, grooveNoise);
    const add = (to: THREE.Group, ge: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); to.add(o); return o; };

    const rec = new THREE.Group(); rec.position.x = REST;
    add(rec, geo.disc, vinylMat).castShadow = true;
    add(rec, geo.label, labelMat, 0, 0, 0.0132).receiveShadow = true;
    add(rec, geo.label, labelMat, 0, 0, -0.0132).rotation.y = Math.PI;
    const paper = new THREE.Group();
    add(paper, geo.inner, innerMat, 0, 0, 0.0185).receiveShadow = true;
    add(paper, geo.inner, innerMat, 0, 0, -0.0185).receiveShadow = true;
    const lp = new THREE.Group();
    const front = add(lp, geo.board, sleeveMat, 0, 0, CD / 2); front.castShadow = front.receiveShadow = true;
    const back = add(lp, geo.board, backMat, 0, 0, -CD / 2); back.rotation.y = Math.PI; back.castShadow = back.receiveShadow = true;
    add(lp, geo.spine, [trimMat, spineMat, trimMat, trimMat, trimMat, trimMat], -CW / 2 + 0.005);
    add(lp, geo.seam, trimMat, 0, CH / 2 - 0.007); add(lp, geo.seam, trimMat, 0, -CH / 2 + 0.007);
    lp.add(rec, paper);

    // estuche de CD: solo la caja invisible responde al puntero; el plástico tiene miles de caras
    const cd = new THREE.Group(), lid = new THREE.Group(), cdDisc = new THREE.Group(), deaf = (m: THREE.Mesh, order = 0) => { m.raycast = () => {}; m.renderOrder = order; return m; };
    const gloss = () => new THREE.MeshPhysicalMaterial({ color: 0x3a3a40, roughness: 0.42, specularIntensity: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.16, envMap: env, envMapIntensity: 0.28 });
    const printMat = gloss(), bookMat = gloss(), pageMat = matte(0.75);
    add(cd, cdg.hit, hitMat);
    cdDisc.position.set(TRAY_X, 0, look.z.disc);
    deaf(add(cdDisc, cdg.print, printMat, 0, 0, 0.013)).castShadow = true;
    deaf(add(cdDisc, cdg.mirror, mirrorMat, 0, 0, 0.0128)); deaf(add(cdDisc, cdg.clear, clearMat), 2);
    deaf(add(cdDisc, cdg.data, dataMat, 0, 0, -0.013)).rotation.y = Math.PI;
    const tray = deaf(add(cd, cdg.tray, trayMat)); tray.receiveShadow = true; deaf(add(cd, cdg.base, shellMat), 4);
    if (look.wrap) { deaf(add(cd, cdg.strip, spineMat)); deaf(add(cd, cdg.side, innerMat)); } else {
      deaf(add(cd, cdg.strip, spineMat, -JW / 2 + 0.145, 0, look.z.stripF)); deaf(add(cd, cdg.strip, spineMat, -JW / 2 + 0.155, 0, look.z.stripB)).rotation.y = Math.PI;
      deaf(add(cd, cdg.side, spineMat, look.z.side, 0, -0.004)).rotation.y = -Math.PI / 2; }
    lid.position.set(HINGE.x, 0, HINGE.z); deaf(add(lid, cdg.lid, shellMat), 5); add(lid, cdg.lidHit, hitMat); cd.add(lid, cdDisc);
    const book = deaf(add(lid, cdg.book, [edgeMat, edgeMat, edgeMat, edgeMat, bookMat, pageMat], TRAY_X - HINGE.x, 0, look.z.book - HINGE.z));
    const inlayMat = gloss(), inlay = deaf(add(cd, cdg.inlay, inlayMat, 0.12, 0, look.z.inlay)); inlay.visible = false;
    const tint = deaf(add(cd, cdg.card, tintMat, 0, 0, look.z.tint)); tint.visible = false; tint.receiveShadow = true;
    const backing = deaf(add(cd, cdg.card, backingMat, 0, 0, look.z.backing)); backing.visible = false;
    grp.add(fmt === "cd" ? cd : lp);
    grp.scale.setScalar(0.0001);
    scene.add(grp);
    const h = hash(g.title) % 360;
    return { g, grp, lp, cd, lid, tray, cdDisc, book, tint, inlay, inlayMat, backing, printMat, bookMat, pageMat, lidA: 0, lidV: 0, rec, paper, sleeveMat, backMat, labelMat, spineMat, trimMat, vinylMat, vinyl, dim: -1, ready: false, gen: 0, ink: { h, s: 0.35, l: 0.24 }, texs: [], open: 0, openT: 0, spin: 0, inked: false, thick: 1 };
  }
  const loaded = new Map<string, HTMLImageElement>();
  function paintSpine(s: Slot) { if (s.spineCanvas && s.spineTex) { drawSpine(s.spineCanvas, s); s.spineTex.needsUpdate = true; s.dim = -1; } }
  /** El lomo se carga aparte: en «Estante» se ven decenas a la vez y no hace falta la funda entera. */
  function ensureSpine(s: Slot, thumb: boolean) {
    if (!s.spineTex) {
      const c = document.createElement("canvas"); c.width = fmt === "cd" ? 128 : 64; c.height = 1536;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      s.spineCanvas = c; s.spineTex = t; s.spineMat.map = t; s.spineMat.needsUpdate = true; paintSpine(s);
    }
    if (thumb && !s.inked && s.g.cover) {
      s.inked = true; const img = new Image(); img.crossOrigin = "anonymous";
      img.onload = () => { if (!disposed) { s.ink = dominantInk(img); paintSpine(s); } };
      img.src = s.g.cover.replace("t_cover_big_2x", "t_thumb");
    }
  }
  const artUrl = (g: Game) => `/api/cover?slug=${encodeURIComponent(g.slug)}&q=${encodeURIComponent(g.title)}&y=${g.year}&v=2`; // v: súbelo al cambiar data/art.json, o el navegador enseñará un día la imagen anterior
  function ensure(s: Slot, size = 1024) {
    if (s.ready) { if (s.sleeve && s.sleeve.c.width < size) { s.sleeve.c.width = s.sleeve.c.height = size; s.sleeve.t.dispose(); drawSleeve(s.sleeve.c, s.g, s.img ?? null); s.sleeve.t.needsUpdate = true; } return; }
    s.ready = true; const gen = ++s.gen;
    const canvas = (w: number, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
    const mk = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; s.texs.push(t); return t; };
    const sc = canvas(size), cd = fmt === "cd", lc = canvas(cd ? 1 : 512), bc = canvas(cd ? 1 : 512); if (!cd) s.backCanvas = bc; ensureSpine(s, false);
    const paint = () => { drawSleeve(sc, s.g, s.img ?? null); if (!cd) { drawLabel(lc, s); drawBack(bc, s); } if (s.page) { drawPage(s.page.c, s); s.page.t.needsUpdate = true; } if (s.disc) paintDisc(s); drawRear(s); paintSpine(s); s.dim = -1; };
    paint();
    const st = mk(sc), lt = mk(lc), bt = mk(bc); if (!cd) s.backTex = bt; s.sleeve = { c: sc, t: st };
    (cd ? ([[s.bookMat, st]] as const) : ([[s.sleeveMat, st], [s.labelMat, lt], [s.backMat, bt]] as const)).forEach(([m, t]) => { m.map = t; m.color.set(0xffffff); m.needsUpdate = true; });
    if (s.img) return;
    const apply = (img: HTMLImageElement) => {
      if (disposed) return;
      s.img = img; if (!s.inked) { s.inked = true; s.ink = dominantInk(img); }
      if (s.gen !== gen || !s.ready) return; // se descargó mientras llegaba la imagen
      paint(); [st, lt, bt].forEach((t) => (t.needsUpdate = true));
    };
    const sources = [artUrl(s.g), ...(s.g.cover ? [s.g.cover] : [])];
    const key = sources[0], have = loaded.get(key);
    if (have) { if (have.complete && have.naturalWidth) apply(have); else have.addEventListener("load", () => apply(have)); }
    else {
      const img = new Image(); img.crossOrigin = "anonymous"; loaded.set(key, img);
      let k = 0;
      img.onload = () => apply(img);
      img.onerror = () => { if (++k < sources.length) img.src = sources[k]; };
      img.src = sources[0];
    }
  }
  /** Libera la memoria de vídeo de los discos que quedan lejos. */
  function release(s: Slot) {
    s.texs.forEach((t) => t.dispose()); s.texs = []; s.page = s.disc = s.rear = undefined; s.inlay.visible = false; s.ready = false; s.dim = -1; s.backCanvas = s.backTex = s.sleeve = undefined;
    [s.sleeveMat, s.labelMat, s.backMat, s.printMat, s.bookMat, s.pageMat, s.inlayMat].forEach((m) => { m.map = null; m.color.set(0x3a3a40); m.needsUpdate = true; });
  }
  /** Contraportada a resolución completa: solo hace falta al ver un disco de cerca. */
  function sharpenBack(s: Slot) {
    if (!s.backCanvas || !s.backTex) return;
    if (s.backCanvas.width < 1024) { s.backCanvas.width = s.backCanvas.height = 1024; s.backTex.dispose(); }
    drawBack(s.backCanvas, s); s.backTex.needsUpdate = true;
  }
  let disposed = false;
  function setFormat(f: Format) {
    if (f === fmt) return; fmt = f; try { localStorage.setItem("gd-format", f); } catch { /* sin almacenamiento */ }
    slots.forEach((s) => {
      if (s.ready) release(s);
      s.spineTex?.dispose(); s.spineTex = s.spineCanvas = undefined; s.spineMat.map = null; s.spineMat.needsUpdate = true; s.dim = -1; s.open = s.openT = s.lidA = s.lidV = 0;
      s.grp.remove(s.cd, s.lp); s.grp.add(f === "cd" ? s.cd : s.lp); s.grp.scale.multiplyScalar(0.72); // el cambio se nota como un pequeño salto
    });
    showFormat(); if (detail) { const s = here(); ensure(s); sharpenBack(s); printPage(s); $("c2").textContent = openLabel(s); }
  }
  const showFormat = () => VINYL && [...$("fmt").children].forEach((b) => b.classList.toggle("on", (b as HTMLElement).dataset.f === fmt));
  const openLabel = (s: Slot) => (fmt === "cd" ? (s.openT ? "Close the case" : "Open the case") : s.openT ? "Put the record back" : "Take out the record");

  /* ---------- estado ---------- */
  let mode: "wave" | "mural" | "shelf" = "wave", detail = false, detailT = 0, sp = 0; // sp: páginas desplazadas en la ficha
  let cur = 0, target = 0, wheelT: ReturnType<typeof setTimeout> | undefined;
  let held = false; // mientras dura la entrada, el mazo espera fuera de plano
  let quiet = 0; // tras la entrada se ignora un momento la inercia de la rueda
  let picked = false, pk = 0; // «Estante»: todos de canto hasta que se elige uno
  const narrow = () => innerWidth <= 800;
  const UI = 0.9; // escala de la interfaz en escritorio; la misma que «zoom» en globals.css
  const visW = () => 7.456 * cam.aspect; // ancho visible en z = 0
  const rot = { x: 0.1, y: -0.35, vx: 0, vy: 0 };
  const N = () => slots.length;
  /* «Mural»: cuadrícula sin fin. La celda (a, b) muestra el juego a·ROWS + b (módulo N). */
  const ROWS = 10, TILT = 0.46;
  const pan = { a: 0, b: 0, ta: 0, tb: 0 };
  let panIdx = -1, panAge = 0;
  const gapOf = () => (fmt === "cd" ? (innerWidth <= 800 ? 0.24 : 0.3) : 0.15); // hueco entre cajas del mural
  const cell = () => (innerWidth <= 800 ? 1.4 : 1.8) + (fmt === "cd" ? gapOf() : 0.1);
  const mod = (v: number, n: number) => ((v % n) + n) % n;
  const cellIdx = () => mod(Math.round(pan.ta) * ROWS + Math.round(pan.tb), N());
  function nearestCell(i: number, A: number, C: number): [number, number] {
    let best: [number, number] = [0, i], bd = Infinity; const n = N(), a0 = Math.round(A), span = Math.ceil(n / ROWS / 2) + 1;
    for (let a = a0 - span; a <= a0 + span; a++) {
      const b0 = i - a * ROWS, b = b0 + n * Math.round((C - b0) / n), d2 = (a - A) ** 2 + (b - C) ** 2;
      if (d2 < bd) { bd = d2; best = [a, b]; }
    }
    return best;
  }
  function panBy(a: number, b: number, direct: boolean) {
    pan.ta += a; pan.tb += b; if (direct) { pan.a = pan.ta; pan.b = pan.tb; }
    target = panIdx = cellIdx();
  }
  const panSnap = () => { pan.ta = Math.round(pan.ta); pan.tb = Math.round(pan.tb); };
  const code = (i: number) => "ARC-" + String(i + 1).padStart(3, "0");

  function setSlots(games: Game[], focusId?: number) {
    const keepCur = slots[Math.round(cur)];
    const existing = new Map(slots.map((s) => [s.g.id, s]));
    const next = games.map((g) => existing.get(g.id) ?? makeSlot(g));
    next.sort((a, b) => a.g.year - b.g.year || a.g.title.localeCompare(b.g.title));
    slots = next; panIdx = -1;
    slots.forEach((s, i) => (s.grp.userData.idx = i));
    if (focusId !== undefined) { picked = true; target = slots.findIndex((s) => s.g.id === focusId); }
    else if (keepCur) { const i = slots.indexOf(keepCur); cur = i + (cur - Math.round(cur)); target = i; }
  }
  setSlots(initial);
  const hashSlug = decodeURIComponent(location.hash.slice(1));
  const startIdx = slots.findIndex((s) => s.g.slug === hashSlug);
  cur = target = startIdx >= 0 ? startIdx : Math.min(Math.floor(slots.length * 0.4), slots.length - 1);

  /* ---------- UI ---------- */
  const tlc = document.createElement("canvas"); $("tl").replaceChildren(tlc);
  /* La línea de años también se maneja: arrastrarla recorre los años y tocar un año salta a su primer juego. */
  const tl = { now: 0, off: 0, grab: null as null | { v: number; vel: number; t: number }, hot: null as number | null };
  function tlGeo() {
    const w = innerWidth, h = innerHeight, base = narrow() ? h - 222 : h - (Math.min(w * 0.09, 150) + 84) * UI, R = w * 3.2;
    return { w, h, R, cx: w / 2, cy: base - R, step: narrow() ? 62 : clamp(w / 16.5, 62, 104) * UI, fs: narrow() ? 12 : Math.max(11, clamp(w / 82, 12, 19) * UI) };
  }
  /** Año (con decimales) bajo el puntero, o null si no está sobre la línea. */
  function yearUnder(e: PointerEvent) {
    const { R, cx, cy, step, fs } = tlGeo(), dx = e.clientX - cx, r = Math.hypot(dx, e.clientY - cy) - R;
    if (r < -(fs + 26) || r > 36) return null;
    const v = tl.now + (Math.asin(clamp(dx / R, -1, 1)) * R) / step;
    return v < YMIN - 0.5 || v > YMAX + 0.5 ? null : v;
  }
  /** Primer juego y número de juegos del año más cercano que tenga alguno. */
  function yearRun(year: number) {
    let y = slots[0].g.year; for (const s of slots) if (Math.abs(s.g.year - year) < Math.abs(y - year)) y = s.g.year;
    const first = slots.findIndex((s) => s.g.year === y); let n = 0; while (slots[first + n]?.g.year === y) n++;
    return { y, first, n };
  }
  // arrastrando, cada año reparte su tramo entre todos sus juegos
  const yearToIdx = (v: number) => { const { y, first, n } = yearRun(Math.round(v)); return first + clamp(v - y + 0.5, 0, 1) * (n - 1); };
  const idxToYear = (i: number) => { const { y, first, n } = yearRun(slots[i].g.year); return y - 0.5 + (i - first + 0.5) / n; };
  const curYear = () => { const f = clamp(cur, 0, N() - 1), a = Math.floor(f), b = Math.min(a + 1, N() - 1); return lerp(slots[a].g.year, slots[b].g.year, f - a); };
  function tlGrab() { const v = idxToYear(clamp(Math.round(cur), 0, N() - 1)); tl.grab = { v, vel: 0, t: performance.now() }; tl.off = tl.now - v; picked = false; clearTimeout(wheelT); }
  function tlDrag(dx: number) {
    const g = tl.grab!, now = performance.now(), dv = -dx / tlGeo().step, v = clamp(g.v + dv, slots[0].g.year - 0.5, slots[N() - 1].g.year + 0.5);
    g.vel = lerp(g.vel, dv / Math.max(8, now - g.t), 0.4); g.t = now; g.v = v;
    const i = yearToIdx(v); target = mode === "mural" ? Math.round(i) : i;
  }
  function tlDrop() {
    const g = tl.grab; if (!g) return; tl.grab = null; tl.off = tl.now - curYear();
    if (performance.now() - g.t < 60) target = yearToIdx(clamp(g.v + clamp(g.vel * 220, -6, 6), YMIN, YMAX)); // con impulso sigue un poco
    target = clamp(Math.round(target), 0, N() - 1);
  }
  function drawTimeline(yc: number) {
    const dpr = Math.min(devicePixelRatio, 2), w = innerWidth, h = innerHeight;
    if (tlc.width !== Math.round(w * dpr) || tlc.height !== Math.round(h * dpr)) { tlc.width = Math.round(w * dpr); tlc.height = Math.round(h * dpr); tlc.style.width = w + "px"; tlc.style.height = h + "px"; }
    const x = tlc.getContext("2d")!; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    const { R, cx, cy, step, fs } = tlGeo(), rgb = light() ? "0,0,0" : "255,255,255";
    x.font = `400 ${fs}px ${MONO}`; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.lineWidth = 1;
    const span = w / step / 2 + 1;
    for (let v = Math.floor(yc - span); v <= Math.ceil(yc + span); v += 0.125) {
      if (v < YMIN || v > YMAX) continue;
      const th = ((v - yc) * step) / R, sx = Math.sin(th), cyy = Math.cos(th);
      const px = cx + R * sx, py = cy + R * cyy;
      const fade = clamp(1.25 - Math.abs(px - cx) / (w * 0.5), 0, 1); if (fade <= 0) continue;
      const major = Math.abs(v - Math.round(v)) < 1e-6, isCur = major && Math.abs(v - yc) < 0.5, hot = major && (isCur || v === tl.hot);
      const len = isCur ? 26 : hot ? 21 : major ? 15 : 6;
      x.strokeStyle = `rgba(${rgb},${(hot ? 1 : major ? 0.6 : 0.32) * fade})`;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + sx * len, py + cyy * len); x.stroke();
      if (major) {
        x.save(); x.translate(px - sx * 14, py - cyy * 14); x.rotate(-th);
        x.fillStyle = `rgba(${rgb},${(hot ? 1 : 0.55) * fade})`; x.fillText(String(Math.round(v)), 0, 0);
        if (isCur) { x.beginPath(); x.arc(0, -fs - 16, 3, 0, Math.PI * 2); x.fill(); }
        x.restore();
      }
    }
  }

  let shown = -1;
  let lastText = 0;
  function fitTitle() {
    const t = $("title"); t.style.fontSize = ""; let f = parseFloat(getComputedStyle(t).fontSize); const max = t.clientWidth; t.style.overflow = "visible";
    let n = 0; while (t.scrollWidth > max + 1 && n++ < 40) { f *= 0.94; t.style.fontSize = f + "px"; }
  }
  function setText(i: number) {
    const s = slots[i]; if (!s) return; const g = s.g;
    const meta = $("meta"); meta.replaceChildren();
    const add = (t: string, strong = false) => { const e = document.createElement(strong ? "b" : "span"); e.textContent = t; meta.appendChild(e); };
    add(`${String(i + 1).padStart(2, "0")} / ${N()}`); add(g.dev, true); add(code(i)); add(`${g.genre}, ${g.platform}`);
    $("title").textContent = g.title; fitTitle();
    // al pasar deprisa cada título arranca ya fundido; no llega a formarse hasta que se para
    if (!detail && !document.body.classList.contains("intro-on")) { const now = performance.now(); liquid.run($("title"), { ms: now - lastText < 350 ? 900 : 620 }); lastText = now; }
    $("desc").textContent = g.desc;
    if (!detail) { $("c1").textContent = g.genre.toLowerCase(); $("c2").textContent = `${g.platform} · ${g.year}`; }
  }
  const plates = new Map<number, GameSheet>(); // imágenes de cada juego ya abierto
  const logos = new Map<number, Promise<HTMLCanvasElement | null>>();
  /** Logotipo sin márgenes vacíos; los casi negros, en marfil. */
  async function readLogo(g: Game) {
    try {
      const r = await fetch(`${artUrl(g)}&kind=logo`); if (!r.ok) return null;
      const im = await createImageBitmap(await r.blob()), c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(im, 0, 0);
      if (r.headers.get("X-Logo-Dark")) { x.globalCompositeOperation = "source-in"; x.fillStyle = "#f3eee2"; x.fillRect(0, 0, c.width, c.height); }
      const px = x.getImageData(0, 0, c.width, c.height).data; let l = c.width, t = c.height, rt = -1, b = -1;
      for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (px[(j * c.width + i) * 4 + 3] > 24) { if (i < l) l = i; if (i > rt) rt = i; if (j < t) t = j; b = j; }
      if (rt < 0) return null; const o = document.createElement("canvas"); o.width = rt - l + 1; o.height = b - t + 1; o.getContext("2d")!.drawImage(c, l, t, o.width, o.height, 0, 0, o.width, o.height); return o;
    } catch { return null; }
  }
  /** Impresión del CD: como la del libreto, solo la del juego abierto. */
  function printDisc(s: Slot) {
    if (fmt !== "cd" || !s.ready) return;
    if (!s.disc) {
      const c = document.createElement("canvas"); c.width = c.height = 2048; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; s.texs.push(t);
      const own: NonNullable<Slot["disc"]> = { c, t, x: 0.5, duo: false, low: false }; s.disc = own; s.printMat.map = t; s.printMat.color.set(0xffffff); s.printMat.needsUpdate = true; paintDisc(s);
      logoOf(s.g).then((l) => { if (!disposed && s.disc === own) { own.logo = l; paintDisc(s); drawRear(s); } });
    }
    const d = s.disc, src = plates.get(s.g.id)?.disc;
    if (src && !d.art) { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => { if (disposed || s.disc !== d) return; d.art = im; d.x = src.x; d.duo = src.duo; d.low = src.low; paintDisc(s); }; im.src = src.url; }
  }
  /** Interior del libreto: solo se imprime el del juego abierto. */
  function printPage(s: Slot) {
    const own = plates.get(s.g.id), first = own?.shots[0] ?? own?.hero, small = !!first && first.w <= 420, shot = first?.url.replace("t_720p", small ? "t_original" : "t_1080p"); printDisc(s); printRear(s);
    if (fmt !== "cd" || !s.ready) return;
    if (!s.page) { const c = document.createElement("canvas"); c.width = c.height = 1536; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; s.texs.push(t); s.page = { c, t }; s.pageMat.map = t; s.pageMat.color.set(0xffffff); s.pageMat.needsUpdate = true; }
    const page = s.page; drawPage(page.c, s); page.t.needsUpdate = true;
    if (shot && !page.shot) { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => { if (disposed || s.page !== page) return; page.shot = im; drawPage(page.c, s); page.t.needsUpdate = true; }; im.src = shot; }
  }
  const logoOf = (g: Game) => { let l = logos.get(g.id); if (!l) logos.set(g.id, (l = readLogo(g))); return l; };
  /** ¿Casi todo blanco? En modo claro no se vería, así que se oscurece. */
  function isPale(c: HTMLCanvasElement) {
    const t = document.createElement("canvas"); t.width = t.height = 32; const x = t.getContext("2d", { willReadFrequently: true })!; x.drawImage(c, 0, 0, 32, 32);
    const p = x.getImageData(0, 0, 32, 32).data; let all = 0, pale = 0; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 90) { all++; if (Math.min(p[i], p[i + 1], p[i + 2]) > 165) pale++; }
    return pale > all * 0.75;
  }
  /** Cabecera del reproductor: el logotipo del juego; el título escrito queda mientras carga o si no lo hay. */
  function playerTitle(g: Game) {
    const h = $("p-title"); h.textContent = g.title; h.classList.remove("logo");
    logoOf(g).then((l) => {
      if (disposed || !l || !detail || here().g !== g) return;
      const k = Math.min(1, 900 / l.width), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(l.width * k)); c.height = Math.max(1, Math.round(l.height * k)); const x = c.getContext("2d")!; x.imageSmoothingQuality = "high"; x.drawImage(l, 0, 0, c.width, c.height);
      c.setAttribute("role", "img"); c.setAttribute("aria-label", g.title); c.classList.toggle("pale", isPale(c)); c.style.setProperty("--a", String(l.width / l.height)); h.replaceChildren(c); h.classList.add("logo");
    });
  }
  function fillSheet() {
    const i = Math.round(cur), s = slots[i];
    playerTitle(s.g); $("p-meta").textContent = `${s.g.dev} · ${s.g.year}`;
    pages.fill(s.g, code(i), `${artUrl(s.g)}&kind=logo`, (d) => { if (disposed) return; plates.set(s.g.id, d); if (detail && here() === s) printPage(s); });
  }
  /* Paradas de la ficha: 0 la caja, 1 el reproductor, 2 el texto. A partir de ahí el desplazamiento es libre. */
  const page = () => sheet.clientHeight || innerHeight, stop = () => Math.round(sheet.scrollTop / page());
  const toStop = (n: number) => sheet.scrollTo({ top: Math.max(0, n) * page(), behavior: calm() ? "auto" : "smooth" });
  const gesture = { last: 0, power: 0, used: false, until: 0 };
  function sheetWheel(e: WheelEvent) {
    if (!detail || ovOpen()) return;
    const now = performance.now(), d = e.deltaY * (e.deltaMode ? 30 : 1), a = Math.abs(d), g = gesture, edge = page() * 2; if (!d) return;
    // un gesto nuevo llega tras una pausa o con un empujón claro sobre la inercia del anterior
    if (now - g.last > 140 || (now > g.until && a > g.power * 1.8 + 12)) g.used = false;
    g.last = now; g.power = g.power * 0.6 + a * 0.4; const y = sheet.scrollTop;
    if (g.used || now < g.until) { e.preventDefault(); return; }
    if (y > edge + 2 || (y >= edge - 2 && d > 0)) { // dentro de la ficha: libre, con parada al volver arriba
      if (d < 0 && y + d < edge) { e.preventDefault(); sheet.scrollTop = edge; g.used = true; }
      return;
    }
    e.preventDefault(); g.used = true; g.until = now + 520; toStop(clamp(stop() + Math.sign(d), 0, 2));
  }
  sheet.addEventListener("wheel", sheetWheel, { passive: false, signal: ac.signal });
  const go = (i: number) => { picked = true; target = clamp(Math.round(i), 0, N() - 1); };
  const openOv = (id: string) => { if (playing) pauseAudio(); $(id).classList.add("open"); $("close-ov").style.display = "block"; };
  const closeOv = () => { document.querySelectorAll(".ov").forEach((o) => o.classList.remove("open")); $("close-ov").style.display = "none"; };
  const ovOpen = () => !!document.querySelector(".ov.open");

  function row(g: Game, i: number | null, onClick: () => void) {
    const r = document.createElement("div"); r.className = "row";
    [i === null ? "+" : code(i), g.title, g.dev, g.platform, String(g.year)].forEach((t) => { const sp = document.createElement("span"); sp.textContent = t; r.appendChild(sp); });
    r.onclick = onClick; return r;
  }
  function renderIndex() {
    const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), q = plain(($("ix-q") as HTMLInputElement).value).trim(); // sin tildes
    $("ix-n").textContent = String(N());
    const box = $("ix"); box.replaceChildren();
    slots.forEach((s, i) => {
      if (q && !plain(`${s.g.title} ${s.g.dev} ${s.g.genre} ${s.g.platform} ${s.g.year}`).includes(q)) return;
      box.appendChild(row(s.g, i, () => { closeOv(); go(i); }));
    });
  }
  async function searchRemote() {
    const q = ($("ix-q") as HTMLInputElement).value.trim(); const box = $("ix-remote"); box.replaceChildren(); if (q.length < 2) return;
    const h = box.appendChild(document.createElement("h3")); h.textContent = "SEARCHING IGDB…";
    try {
      const res = await fetch(`${apiUrl}/api/v2/search?q=${encodeURIComponent(q)}&limit=15`);
      const json = await res.json();
      const found: Game[] = (json?.data?.games ?? []).map(normalizeGame).filter(Boolean);
      h.textContent = found.length ? "IGDB RESULTS — click to add to the archive" : "NO RESULTS ON IGDB";
      found.forEach((g) => box.appendChild(row(g, null, () => {
        closeOv();
        if (slots.some((s) => s.g.id === g.id)) { go(slots.findIndex((s) => s.g.id === g.id)); return; }
        setSlots([...slots.map((s) => s.g), g], g.id);
      })));
    } catch { h.textContent = "SEARCH FAILED — try again"; }
  }
  const openSearch = () => { renderIndex(); openOv("ov-index"); const q = $("ix-q") as HTMLInputElement; q.focus(); q.select(); };
  $("n-index").onclick = openSearch;
  $("close-ov").onclick = closeOv;
  ($("ix-q") as HTMLInputElement).oninput = () => { renderIndex(); $("ix-remote").replaceChildren(); };
  ($("ix-q") as HTMLInputElement).onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") searchRemote(); if (e.key === "Escape") closeOv(); };
  $("prev").onclick = () => go(Math.round(target) - 1);
  $("next").onclick = () => go(Math.round(target) + 1);
  $("modes").onclick = (e) => {
    const b = (e.target as HTMLElement).closest("button"); if (!b) return;
    mode = b.dataset.m as "wave" | "mural" | "shelf"; picked = false; panIdx = -1; panAge = 0;
    document.body.classList.toggle("mural", mode === "mural"); if (mode === "wave") flow = Math.max(flow, 6); [...$("modes").children].forEach((x) => x.classList.toggle("on", x === b));
  };
  if (VINYL) $("fmt").onclick = (e) => { const b = (e.target as HTMLElement).closest("button"); if (b) setFormat(b.dataset.f as Format); };
  showFormat();
  const light = () => document.body.classList.contains("light");
  $("theme").onclick = () => { document.body.classList.toggle("light"); };

  function enter() {
    detail = true; detailT = 0; document.body.classList.add("detail-on"); rot.x = 0.06; rot.y = -0.22; rot.vx = rot.vy = 0;
    const s = here(); history.replaceState(null, "", `#${s.g.slug}`); document.title = `${s.g.title} — GAMEDISC™`; ensure(s); sharpenBack(s);
    if (s.open < 0.4) { s.rec.rotation.z = -0.14; s.spin = 0; } // la galleta sale casi derecha
    s.cdDisc.rotation.z = 0; printPage(s); fillSheet(); loadTheme(s.g);
    $("c1").textContent = "Drag to spin 360°"; $("c2").textContent = openLabel(s); $("c2").classList.add("btn");
  }
  function leave() {
    stopAudio(); el.style.opacity = ""; detail = false; sp = 0; document.body.classList.remove("detail-on", "sheet-on"); slots.forEach((s) => (s.openT = 0)); $("c2").classList.remove("btn");
    $("more").style.opacity = $("s-play").style.opacity = ""; sheet.scrollTop = 0; document.title = baseTitle; history.replaceState(null, "", location.pathname); setText(Math.round(cur));
  }
  const baseTitle = document.title;
  $("back").onclick = leave;
  $("more").onclick = () => toStop(stop() + 1);
  $("f-top").onclick = () => toStop(1);
  $("f-stack").onclick = leave;
  $("f-index").onclick = openSearch;
  $("f-disc").onclick = () => openOv("ov-disc");
  $("f-intro").onclick = () => { leave(); intro(true); };
  const toggle = () => { if (!detail) return; const s = here(); s.openT = s.openT ? 0 : 1; $("c2").textContent = openLabel(s); };
  $("c2").onclick = toggle;
  // tras pulsar un botón con el ratón se suelta el foco, para que Enter abra el juego; con el teclado se conserva
  on("click", (e) => { if (e.detail && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); });
  on("keydown", (e) => {
    if (e.key === "Escape") { if (ovOpen()) closeOv(); else if (detail) leave(); }
    if (ovOpen()) return;
    if (detail) {
      const dir = ["ArrowDown", "PageDown"].includes(e.key) ? 1 : ["ArrowUp", "PageUp"].includes(e.key) ? -1 : 0; if (!dir) return;
      e.preventDefault(); const y = sheet.scrollTop, edge = page() * 2;
      if (y > edge + 2 || (y >= edge - 2 && dir > 0)) sheet.scrollTo({ top: Math.max(edge, y + dir * page() * (e.key.startsWith("Page") ? 0.9 : 0.25)), behavior: "smooth" }); else toStop(clamp(stop() + dir, 0, 2));
      return;
    }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const d = e.key === "ArrowRight" ? 1 : -1, i = clamp(Math.round(target), 0, N() - 1), { first, n } = yearRun(slots[i].g.year);
      if (!e.shiftKey) go(i + d); else if (d > 0) { if (first + n < N()) go(first + n); } else go(first > 0 ? yearRun(slots[first - 1].g.year).first : 0); // con Mayús, de año en año
    }
    if (e.key === "Enter" && !(document.activeElement instanceof HTMLButtonElement)) { if (mode === "shelf" && !picked) picked = true; else enter(); }
  });
  on("wheel", (e) => {
    if (ovOpen() || detail || held || performance.now() < quiet) return; // en detalle se desplaza la ficha
    picked = false;
    if (mode === "mural") { panBy(e.deltaX * 0.004, e.deltaY * 0.004, false); clearTimeout(wheelT); wheelT = setTimeout(panSnap, 180); return; }
    target = clamp(target + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (mode === "shelf" ? 0.02 : 0.004), 0, N() - 1);
    clearTimeout(wheelT); wheelT = setTimeout(() => { target = Math.round(target); }, 140);
  }, { passive: true });

  /* ---------- tema principal (vídeo de YouTube o vista previa de Apple Music, vía /api/theme) ---------- */
  type Video = { id: string; title: string; by: string; kind: string; official: boolean };
  type Theme = { url: string; name: string; artist: string; album: string; link: string; video?: Video };
  const themes = new Map<number, Theme | null | "loading">();
  const audio = new Audio(); audio.preload = "none";
  let playing = false;
  const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  const here = () => slots[Math.round(cur)];
  const curTheme = () => { const v = themes.get(here().g.id); return v && v !== "loading" ? v : null; };
  function showTheme() {
    const g = here().g, t = curTheme(), v = t?.video;
    $("p-name").textContent = !themes.has(g.id) || themes.get(g.id) === "loading" ? "Finding the main theme…" : v ? v.title : t ? `${t.name} — ${t.artist}` : "No main theme";
    $("p-sub").textContent = v ? [v.by, "YouTube"].filter(Boolean).join(" · ") : t ? `${t.album} · 30 s preview` : "";
    const a = $("p-link") as HTMLAnchorElement, link = v ? `https://www.youtube.com/watch?v=${v.id}` : t?.link; a.hidden = !link; if (link) a.href = link;
    a.textContent = v ? "Watch on YouTube ↗" : "Listen on Apple Music ↗";
    $("p-kind").textContent = v ? [v.kind, v.official ? "Official" : ""].filter(Boolean).join(" · ") : "";
    $("player").classList.toggle("off", !t);
  }
  async function loadTheme(g: Game) {
    if (!themes.has(g.id)) {
      themes.set(g.id, "loading"); showTheme();
      let found: Theme | null = null, ok = false;
      try {
        const res = await fetch(`/api/theme?v=5&slug=${encodeURIComponent(g.slug)}&q=${encodeURIComponent(g.title)}`); ok = res.ok; const j = await res.json(); found = j.theme;
        if (j.video) found = { ...(found ?? { url: "", name: j.video.title, artist: j.video.by, album: "", link: "" }), video: j.video };
      } catch { /* sin música */ }
      if (ok) themes.set(g.id, found); else themes.delete(g.id);
      const sl = slots.find((x) => x.g.id === g.id); if (sl && found) { sl.theme = found.video?.title ?? found.name; if (detail && here() === sl) { sharpenBack(sl); drawRear(sl); } }
    }
    if (disposed || !detail || here().g.id !== g.id) return;
    showTheme(); openVideo(false); // se va cargando mientras la caja gira
  }

  /* YouTube: el vídeo del tema suena y se ve de fondo; si falla, se pasa al fragmento de Apple Music */
  type YTPlayer = { playVideo(): void; pauseVideo(): void; seekTo(s: number, ahead: boolean): void; getCurrentTime(): number; getDuration(): number; destroy(): void };
  type YTApi = { Player: new (el: HTMLElement, o: object) => YTPlayer };
  type YTWindow = Window & { YT?: Partial<YTApi>; onYouTubeIframeAPIReady?: () => void };
  let yt: YTPlayer | null = null, ytReady = false, ytId = "", ytWant = false, greeted = false; // greeted: ya arrancó solo en este juego
  function loadApi(): Promise<YTApi> {
    const w = window as YTWindow;
    return new Promise((ok, fail) => {
      if (w.YT?.Player) return ok(w.YT as YTApi);
      const prev = w.onYouTubeIframeAPIReady; w.onYouTubeIframeAPIReady = () => { prev?.(); ok(w.YT as YTApi); };
      if (document.getElementById("yt-api")) return;
      const s = document.createElement("script"); s.id = "yt-api"; s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => { s.remove(); fail(new Error("YouTube unavailable")); }; document.head.appendChild(s);
    });
  }
  const setPlaying = (v: boolean) => { playing = v; $("p-play").textContent = v ? "❚❚" : "▶"; };
  function closeVideo() { ytId = ""; ytReady = ytWant = false; yt?.destroy(); yt = null; $("bgv-box").replaceChildren(); document.body.classList.remove("video-on"); }
  async function openVideo(start: boolean) {
    const id = curTheme()?.video?.id; if (!id) return;
    if (ytId === id) { if (start) { ytWant = true; if (ytReady) yt?.playVideo(); } return; }
    closeVideo(); ytId = id; ytWant = start;
    const drop = () => { // ya no existe o no se deja incrustar
      if (ytId !== id) return; const go = ytWant || playing, t = curTheme(); closeVideo(); setPlaying(false);
      if (t?.video?.id === id) { if (t.url) delete t.video; else themes.set(here().g.id, null); }
      showTheme(); if (go) play();
    };
    try {
      const api = await loadApi(); if (ytId !== id || disposed) return;
      const box = document.createElement("div"); $("bgv-box").replaceChildren(box);
      yt = new api.Player(box, {
        host: "https://www.youtube-nocookie.com", videoId: id, width: "100%", height: "100%",
        playerVars: { playsinline: 1, rel: 0, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, origin: location.origin },
        events: {
          onReady: () => { if (ytId !== id) return; ytReady = true; document.querySelector("#bgv iframe")?.setAttribute("tabindex", "-1"); if (ytWant) yt?.playVideo(); },
          onStateChange: (e: { data: number }) => {
            if (ytId !== id) return;
            if (e.data === 1) { ytWant = false; setPlaying(true); document.body.classList.add("video-on"); }
            else if (e.data === 0) { yt?.seekTo(0, true); yt?.playVideo(); } // de fondo, en bucle
            else if (e.data === 2) setPlaying(false);
          },
          onError: drop,
        },
      });
    } catch { drop(); }
  }
  const media = {
    time: () => (ytId ? (ytReady && yt?.getCurrentTime()) || 0 : audio.currentTime),
    length: () => { const d = ytId ? (ytReady && yt?.getDuration()) || 0 : audio.duration; return isFinite(d) && d > 0 ? d : ytId ? 0 : 30; },
    seek: (t: number) => { if (ytId) { if (ytReady) yt?.seekTo(t, true); } else if (audio.src) audio.currentTime = t; },
  };
  function pauseAudio() { ytWant = false; if (ytReady) yt?.pauseVideo(); audio.pause(); setPlaying(false); }
  function stopAudio() { pauseAudio(); if (audio.src) audio.currentTime = 0; closeVideo(); greeted = false; }
  function play() {
    const t = curTheme(); if (!t) return;
    here().openT = 1; $("c2").textContent = openLabel(here()); // para que suene hay que sacar el disco o abrir la tapa
    if (t.video) { openVideo(true); return; }
    if (audio.src !== t.url) audio.src = t.url;
    audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }
  $("p-play").onclick = () => { greeted = true; if (playing) pauseAudio(); else play(); };
  $("p-restart").onclick = () => { media.seek(0); if (!playing) play(); };
  $("p-stop").onclick = () => { greeted = true; pauseAudio(); media.seek(0); document.body.classList.remove("video-on"); };
  audio.onended = () => setPlaying(false);
  const wave = $("p-wave") as HTMLCanvasElement;
  wave.onclick = (e) => { const r = wave.getBoundingClientRect(); media.seek(((e.clientX - r.left) / r.width) * media.length()); };
  function drawWave() {
    const dpr = Math.min(devicePixelRatio, 2), w = wave.clientWidth, h = wave.clientHeight;
    if (wave.width !== w * dpr) { wave.width = w * dpr; wave.height = h * dpr; }
    const x = wave.getContext("2d")!; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    const t = curTheme(), dur = media.length(), prog = media.time() / (dur || 1);
    const R = rnd(hash(t?.video?.title ?? t?.name ?? "x")), bars = Math.floor(w / 7); let amp = 0.5;
    const fg = light() ? "#000" : "#fff", mu = light() ? "rgba(0,0,0,.3)" : "rgba(255,255,255,.3)";
    for (let i = 0; i < bars; i++) {
      amp = clamp(amp + (R() - 0.5) * 0.5, 0.12, 1);
      const bh = Math.max(2, amp * h * (playing ? 0.85 + Math.sin(performance.now() / 120 + i) * 0.15 : 1));
      x.fillStyle = i / bars < prog ? fg : mu; x.fillRect(i * 7, (h - bh) / 2, 3, bh);
    }
    $("p-t0").textContent = mmss(media.time()); $("p-t1").textContent = mmss(dur);
  }

  /* ---------- puntero ---------- */
  const ray = new THREE.Raycaster(), mv = new THREE.Vector2();
  let down: [number, number] | null = null, dragging = false, lastX = 0, lastY = 0;
  const el = ren.domElement;
  const spot = new THREE.Vector3();
  function pick(e: PointerEvent): { idx: number; disc: boolean } | null {
    mv.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(mv, cam);
    const h = ray.intersectObjects(slots.filter((s) => s.grp.scale.x > 0.3).map((s) => s.grp), true)[0]; if (!h) return null;
    let o: THREE.Object3D | null = h.object; while (o && o.userData.idx === undefined) o = o.parent; if (!o) return null;
    const s = slots[o.userData.idx as number]; let disc = h.object.parent === s.rec;
    if (fmt === "cd" && h.object.parent === s.cd) { s.cd.worldToLocal(spot.copy(h.point)); disc = Math.hypot(spot.x - TRAY_X, spot.y) < 1.2; }
    return { idx: o.userData.idx as number, disc };
  }
  const pickIdx = (e: PointerEvent) => pick(e)?.idx ?? null;
  /** Año señalado en la línea; las cajas que pasan por delante mandan (en el mural la línea va encima). */
  const tlHit = (e: PointerEvent) => { if (detail || held) return null; const v = yearUnder(e); return v !== null && (mode === "mural" || pickIdx(e) === null) ? v : null; };
  let tapYear: number | null = null;
  /** De cerca: cerrada, se abre; abierta, el disco lleva al reproductor y la caja se cierra; fuera se vuelve al selector. */
  function tapDetail(e: PointerEvent) {
    if (sp > 0.5 || detailT < 0.9) return;
    const h = pick(e), s = here();
    if (h) { if (h.disc && s.openT) toStop(1); else toggle(); return; }
    const b = call.querySelector(".box")!.getBoundingClientRect(); // tocar la nota no cuenta como «fuera»
    if (e.clientX < b.left - 12 || e.clientX > b.right + 12 || e.clientY < b.top - 12 || e.clientY > b.bottom + 12) leave();
  }
  // en detalle la ficha cubre el lienzo: los mismos gestos se escuchan en las dos capas
  const surfaces: HTMLElement[] = [el, sheet];
  const onControl = (e: PointerEvent) => (e.target as HTMLElement).closest?.("#s-body,#player,button,a") != null;
  for (const surf of surfaces) {
  surf.addEventListener("pointerdown", (e) => { if (onControl(e) || (detail && e.offsetX > sheet.clientWidth)) return; down = [e.clientX, e.clientY]; lastX = e.clientX; lastY = e.clientY; dragging = false; tapYear = surf === el ? tlHit(e) : null; surf.setPointerCapture(e.pointerId); }, { signal: ac.signal });
  surf.addEventListener("pointermove", (e) => {
    if (!down) { const hv = surf === el ? tlHit(e) : null; tl.hot = hv === null || e.pointerType !== "mouse" ? null : Math.round(hv); if (hv !== null) el.style.cursor = "ew-resize"; else if (surf === el) el.style.cursor = !detail && pickIdx(e) !== null ? "pointer" : "grab"; else if (e.pointerType === "mouse" && sp < 1.5) sheet.style.cursor = sp < 0.5 && !onControl(e) && pickIdx(e) !== null ? "pointer" : ""; return; }
    const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) dragging = true;
    if (!dragging) return;
    if (tapYear !== null) { if (!tl.grab) tlGrab(); tl.hot = null; tlDrag(dx); return; }
    if (detail) { rot.vy = dx * 0.01; rot.vx = e.pointerType === "touch" ? 0 : dy * 0.01; /* con el dedo, la vertical es para desplazar */ rot.y += rot.vy; rot.x = clamp(rot.x + rot.vx, -1.2, 1.2); }
    else if (!detail && mode === "mural") {
      const u = 7.456 / innerHeight / cell(), c = Math.cos(TILT), s = Math.sin(TILT);
      panBy(-(c * dx - s * dy) * u, -(s * dx + c * dy) * u, true);
    } else if (!detail) { picked = false; target = clamp(target + (mode === "wave" ? -(dx + dy) / (narrow() ? 160 : 300) : (-dx * visW()) / innerWidth / PITCH()), 0, N() - 1); }
  }, { signal: ac.signal });
  surf.addEventListener("pointercancel", () => { down = null; dragging = false; tlDrop(); if (detail) rot.vx = rot.vy = 0; }, { signal: ac.signal });
  surf.addEventListener("pointerup", (e) => {
    if (!down) return; down = null;
    const was = dragging; dragging = false;
    if (tapYear !== null) { if (was) tlDrop(); else go(yearRun(Math.round(tapYear)).first); return; }
    if (was) { if (!detail) { target = Math.round(target); if (mode === "mural") panSnap(); } return; }
    if (detail) { tapDetail(e); return; }
    const i = pickIdx(e); if (i === null) return;
    if (i === Math.round(cur) && Math.abs(cur - target) < 0.05 && (mode !== "shelf" || picked)) enter(); else go(i);
  }, { signal: ac.signal });
  }
  el.addEventListener("pointerleave", () => { tl.hot = null; }, { signal: ac.signal });
  on("resize", () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); ren.setSize(innerWidth, innerHeight); fitTitle(); if (detail) pages.fitBig(); });

  /* ---------- poses ---------- */
  type Pose = { p: THREE.Vector3; q: THREE.Quaternion; s: number };
  const eul = new THREE.Euler();
  const fromEuler = (p: number[], r: number[], sc: number): Pose => ({ p: new THREE.Vector3(p[0], p[1], p[2]), q: new THREE.Quaternion().setFromEuler(eul.set(r[0], r[1], r[2], "XYZ")), s: sc });

  /* Cascada «Ola»: posición y giro (en grados) según lo lejos que está cada caja de la activa.
     e < 0: años anteriores, arriba, de lado y separados · e > 0: los siguientes, abajo y apilados. */
  const WAVE = look.wave;
  function waveAt(e: number, out: number[]) { // interpolación cúbica entre fotogramas clave
    const n = WAVE.length; let k = 0; while (k < n - 2 && e > WAVE[k + 1][0]) k++;
    const a = WAVE[k], b = WAVE[k + 1], h = b[0] - a[0], t = (e - a[0]) / h, p = WAVE[Math.max(0, k - 1)], q = WAVE[Math.min(n - 1, k + 2)];
    for (let c = 1; c < 7; c++) {
      const ma = k ? (b[c] - p[c]) / (b[0] - p[0]) : (b[c] - a[c]) / h, mb = k < n - 2 ? (q[c] - a[c]) / (q[0] - a[0]) : (b[c] - a[c]) / h;
      if (t < 0) out[c] = a[c] + ma * h * t; else if (t > 1) out[c] = b[c] + mb * h * (t - 1);
      else { const t2 = t * t, t3 = t2 * t; out[c] = (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * ma + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * h * mb; }
    }
    return out;
  }
  let flow = 15; // entrada: el mazo sube desde la esquina inferior derecha
  const RAD = Math.PI / 180, wv: number[] = [];
  function cascadePose(d: number): Pose {
    const e = d + flow, [, x, y, z, rx, ry, rz] = waveAt(e, wv), m = Math.min(1, cam.aspect * 1.5); // en móvil se reduce en torno a la caja activa
    const c = m < 1 ? [0.05, 0.75] : [0, 0], ox = m < 1 ? 0.42 : 0, oy = m < 1 ? 0.72 : 0, vis = clamp(8.5 + e, 0, 1) * clamp(14 - e, 0, 1);
    return {
      p: new THREE.Vector3((x - ox) * m + c[0], (y - oy) * m + c[1], z * m),
      q: new THREE.Quaternion().setFromEuler(eul.set(rx * RAD, clamp(ry, 0, 80) * RAD, rz * RAD, "ZXY")), s: m * vis * (fmt === "cd" ? 1.04 : 1.1),
    };
  }

  const PITCH = () => (fmt === "cd" ? look.pitch : 0.158);
  /** Hueco libre entre la barra y la línea de años: escala y centro vertical del estante. */
  function shelfBox() {
    const h = innerHeight, top = narrow() ? 88 : 88 * UI, bottom = narrow() ? h - 262 : h - (Math.min(innerWidth * 0.09, 150) + 166) * UI, u = 7.456 / h;
    return { scale: clamp(((bottom - top) * u) / CH, 0.5, 1.4), y: (h / 2 - (top + bottom) / 2) * u };
  }
  /** Cuánto está girado de frente un disco del estante: 0 de canto, 1 de frente. */
  const turnOf = (d: number) => pk * Math.max(0, 1 - Math.abs(d));
  function shelfPose(d: number): Pose {
    const { scale: SHELF, y } = shelfBox(), a = Math.abs(d), W = visW(), f = turnOf(d), face = Math.min(SHELF, (W * 0.78) / BW());
    const half = (BW() / 2) * face, gap = d < 0 || fmt === "cd" ? half + 0.16 : half + (narrow() ? 0.35 : 1.05); // a la derecha asoma el disco
    const x = d * PITCH() + Math.sign(d) * Math.min(a, 1) * gap * pk;
    const s = Math.abs(d * PITCH()) < W / 2 + 1 ? lerp(SHELF, face, f) : 0;
    // el lomo queda en z = 0; al elegirlo, el disco sale hacia delante mientras gira
    return fromEuler([x, y, lerp((-BW() / 2) * SHELF, 0.2, f)], [0, (Math.PI / 2) * (1 - f), 0], s);
  }

  const stagger = (a: number) => 0.4 * (1 - Math.abs(mod(a, 2) - 1)); // columnas alternas desplazadas
  function muralPose(i: number): Pose {
    const [a, b] = nearestCell(i, pan.a, pan.b), P = cell(), c = Math.cos(TILT), s = Math.sin(TILT);
    const x = (a - pan.a) * P, y = -(b + stagger(a) - pan.b - stagger(pan.a)) * P;
    const X = c * x - s * y, Yy = s * x + c * y + 0.6, on = Math.abs(X) < visW() / 2 + 1.7 && Math.abs(Yy) < 5.5;
    const near = Math.max(0, 1 - Math.hypot(a - pan.a, b - pan.b)); // el del centro se adelanta
    return fromEuler([X, Yy, near * 0.5], [0, 0, TILT], on ? ((P - gapOf()) / BW()) * (1 + near * 0.12) : 0);
  }

  /** Altura que ocupa el reproductor desde el borde de abajo. */
  const playerH = () => $("s-play").getBoundingClientRect().bottom - $("player").getBoundingClientRect().top;
  function pose(d: number, i: number): Pose {
    if (detail) {
      if (i !== Math.round(cur)) { // los demás salen volando por donde venían
        if (mode !== "wave") return fromEuler([d * 3, 0, -4], [0, 0, 0], 0);
        const P = cascadePose(d), dir = d < 0 ? -1 : 1; P.p.x += dir * 11; P.p.y -= dir * 5.5; if (detailT > 0.9) P.s = 0; return P;
      }
      // caja y disco (o tapa abierta) tienen que caber; al bajar, el objeto se encoge y deja sitio al reproductor
      const cd = fmt === "cd", o = slots[i].open, room = visW() * 0.8, k = smooth(clamp(sp, 0, 1)), near = 11.5 / 13, u = (7.456 * near) / innerHeight; // u: unidades por píxel a la altura de la caja (z = 1,5)
      const base = Math.min(cd ? 1.45 : 1.15, room / BW()), wide = Math.min(base, (room * near) / (cd ? JW * 2 : CW + 1.95)), big = lerp(base, wide, o);
      // en el reproductor ocupa el hueco que queda entre la barra y el título
      const top = narrow() ? 76 : 80, low = innerHeight - playerH() - (narrow() ? 20 : 34), fit = lerp(big, Math.min(big, ((low - top) * u) / (cd ? JH : CH) / 1.06), k), y1 = (innerHeight / 2 - (top + low) / 2) * u;
      const spinIn = calm() ? 0 : -Math.PI * 2 * (1 - smooth(clamp(detailT / 1.7, 0, 1)));
      return fromEuler([(cd ? JW * 0.46 * o * Math.cos(rot.y) : -0.92 * o) * fit, lerp(narrow() ? 0.35 : 0.1, y1, k), 1.5], [rot.x, rot.y + spinIn, 0], fit);
    }
    if (mode === "shelf") return shelfPose(d);
    if (mode === "mural") return muralPose(i);
    return cascadePose(d);
  }
  const tmp = new THREE.Vector3(), call = $("call"), more = $("more"), clock = new THREE.Timer(); clock.connect(document);
  const callBox = call.querySelector<HTMLElement>(".box")!; let callW = 0;
  let raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    clock.update(); const dt = Math.min(clock.getDelta(), 0.05), t = clock.getElapsed(); let budget = 2;
    cur += (target - cur) * (1 - Math.pow(0.0015, dt)); if (Math.abs(target - cur) < 0.0005) cur = target;
    const ci = clamp(Math.round(cur), 0, N() - 1);
    if (ci !== shown || slots[ci] === undefined) { shown = ci; setText(ci); }
    if (detail) { detailT += dt; sp = sheet.scrollTop / innerHeight; }
    if (detail && !dragging) { rot.y += rot.vy; rot.x += rot.vx; rot.vx *= 0.92; rot.vy *= 0.92; if (Math.abs(rot.vy) < 0.0008) {
        // en reposo se balancea de cara (o de espaldas, si se le dio la vuelta)
        rot.y += (Math.round(rot.y / Math.PI) * Math.PI - (sp > 0.5 ? 0 : 0.1) + Math.sin(t * 0.45) * 0.16 - rot.y) * (1 - Math.pow(0.35, dt)); rot.x += (0.06 + (fmt === "cd" ? 0.1 * here().open : 0) - rot.x) * (1 - Math.pow(0.35, dt));
      } }
    const k = 1 - Math.pow(0.0005, dt); pk += ((mode === "shelf" && picked && Math.abs(target - cur) < 1.2 ? 1 : 0) - pk) * (1 - Math.pow(0.004, dt)); let spines = 6;
    if (mode === "mural" && !detail) {
      if (panIdx < 0) { pan.a = pan.ta = 0; pan.b = pan.tb = target; panIdx = target; }
      else if (target !== panIdx) { [pan.ta, pan.tb] = nearestCell(target, pan.ta, pan.tb); panIdx = target; }
      pan.a += (pan.ta - pan.a) * k; pan.b += (pan.tb - pan.b) * k; panAge += dt;
    }
    if (!held) flow *= Math.pow(0.075, dt); if (flow < 0.002) flow = 0;
    slots.forEach((s, i) => {
      const d = i - cur, P = pose(d, i), c = s.grp, shelf = mode === "shelf" && !detail, mural = mode === "mural" && !detail, w = -d; // w > 0: los que quedan arriba en la «Ola»
      if (shelf && P.s > 0 && (!s.spineTex || !s.inked) && spines > 0) { spines--; ensureSpine(s, true); }
      if (shelf ? Math.abs(d) < 4 : mural ? P.s > 0 : w > -14 && w < 10) { const size = mural ? 512 : 1024; if ((!s.ready || (s.sleeve && s.sleeve.c.width < size)) && (budget > 0 || i === ci)) { budget--; ensure(s, size); } }
      else if (s.ready && !detail && (mural ? P.p.length() > 11 : w < -20 || w > 16)) release(s);
      if (mural && panAge > 1.5 && c.position.distanceTo(P.p) > 5) c.position.copy(P.p); // reaparece por el lado opuesto
      c.position.lerp(P.p, k); c.quaternion.slerp(P.q, k);
      const sc = c.scale.x + (P.s - c.scale.x) * k; s.thick += ((shelf ? fmt === "cd" ? 1 : lerp(THICK, 1, turnOf(d)) : 1) - s.thick) * k;
      const sx = Math.max(sc, 0.0001); c.scale.set(sx, sx, sx * s.thick); c.visible = sc > 0.01;
      if (!detail && Math.abs(d) < 0.5 && mode === "wave") c.position.y += Math.sin(t * 1.2) * 0.0025;
      // los alejados del foco se apagan: menos brillo acumulado en la pila y más profundidad
      const dimT = detail ? 0 : shelf ? 0.45 * pk * Math.min(Math.abs(d), 1) : mural ? (i === ci ? 0 : 0.14) : THREE.MathUtils.smoothstep(Math.abs(d), 0.8, w < 0 ? 6 : 7.5) * (w < 0 ? 0.6 : 0.45);
      if (s.spineTex && (Math.abs(dimT - s.dim) > 0.004 || (w < 0 && w > -1.2))) {
        s.dim = dimT;
        // en la pila (d<0) las fundas se ven muy de canto: el reflejo de Fresnel las blanqueaba
        const solid = w < 0 && !detail && !shelf && !mural ? THREE.MathUtils.smoothstep(-w, 0.15, 0.85) : 0;
        const refl = (1 - solid) * (1 - dimT);
        if (s.ready) for (const m of [s.sleeveMat, s.backMat]) { m.color.setScalar(1 - dimT); m.specularIntensity = SLEEVE.spec * refl; m.clearcoat = Math.max(SLEEVE.coat * refl, 0.001); m.envMapIntensity = SLEEVE.env * (1 - dimT * 0.6); }
        if (s.ready) { s.printMat.color.setScalar(1 - dimT); s.bookMat.color.setScalar(1 - dimT); }
        s.labelMat.color.setScalar(1 - dimT * 0.8); s.spineMat.color.setScalar(1 - dimT);
        s.trimMat.color.set(inkCss(s.ink, s.ink.l * 0.85)).multiplyScalar(1 - dimT);
        s.vinylMat.envMapIntensity = VINYL_ENV * (1 - dimT * 0.8);
      }
      const cd = fmt === "cd", want = cd ? s.openT : Math.max(s.openT, detail || i !== ci ? 0 : shelf ? (narrow() ? 0.12 : 0.32) * turnOf(d) : 0.32);
      s.rec.visible = s.paper.visible = detail || (shelf ? Math.abs(d) < 1.5 : mural ? i === ci || s.open > 0.02 : w > -0.6); // en la pila el disco no llega a verse
      s.open += (want - s.open) * (1 - Math.pow(0.003, dt)); s.rec.position.x = REST + s.open * 1.84; s.paper.position.x = s.open * 0.12;
      // plato con inercia: arranca y frena poco a poco hasta 33⅓ rpm
      const rpm = i !== ci ? 0 : playing ? 3.49 : detail ? 0 : 0.9;
      s.spin += (rpm - s.spin) * (1 - Math.pow(0.12, dt)); s.rec.rotation.z -= s.spin * dt;
      if (cd) {
        // la tapa: sale disparada y frena suave hasta quedar plana (muelle con amortiguación crítica, unos 0,6 s)
        const goal = s.openT * LID_OPEN, w0 = calm() ? 60 : 10.5, gap = s.lidA - goal, c1 = s.lidV + w0 * gap, dec = Math.exp(-w0 * dt);
        s.lidA = goal + (gap + c1 * dt) * dec; s.lidV = (s.lidV - w0 * c1 * dt) * dec;
        s.lid.rotation.y = -s.lidA;
        // el libreto va siempre en la tapa: la carátula con la caja cerrada, la página interior al abrirla
        const own = detail && i === ci, seen = own || s.lidA > 0.002; s.tint.visible = s.backing.visible = seen; tintMat.opacity = light() ? 0.86 : 1;
        if (playing && own) s.cdDisc.rotation.z -= s.spin * dt * 0.3; // una vuelta cada 6 s: se lee la impresión
        else { const z = s.cdDisc.rotation.z, up = Math.round(z / (Math.PI * 2)) * Math.PI * 2; s.cdDisc.rotation.z += (up - z) * (1 - Math.pow(0.02, dt)); } // en pausa vuelve a quedar derecho
        s.tray.visible = !shelf || Math.abs(d) < 2; s.cdDisc.visible = seen;
      }
      s.vinyl.uSpin.value = s.rec.rotation.z; s.vinyl.uMouth.value = CW / 2 - s.rec.position.x;
    });
    const settled = !held && flow < 0.35 && Math.abs(cur - target) < 0.03 && !dragging; document.body.classList.toggle("moving", !settled);
    tl.off *= Math.pow(0.0005, dt); tl.now = (tl.grab ? tl.grab.v : curYear()) + tl.off;
    if (!detail) drawTimeline(tl.now);
    const cg = slots[ci].grp;
    // en detalle la nota sale por el lado contrario al disco, para no taparlo
    if (detail) { if (fmt === "cd") tmp.set(TRAY_X + 0.82, 0.78, 0.1); else tmp.set(-CW * 0.4, CH * 0.36, 0.1); } else if (mode === "shelf") tmp.set(lerp(-BW() / 2, BW() * 0.36, pk), lerp(CH * 0.47, CH * 0.4, pk), 0.05); else tmp.set(BW() * 0.4, JH * 0.43, 0.1);
    cg.localToWorld(tmp); tmp.project(cam);
    const px = (tmp.x * 0.5 + 0.5) * innerWidth;
    call.classList.toggle("flip", detail && (fmt === "lp") === Math.cos(rot.y) > 0 && px > (82 + callW) * UI + 16);
    call.classList.toggle("draw", detail ? detailT > 1.75 && sp < 0.12 : settled);
    // con la caja abierta queda poco sitio a la derecha: texto corto y, si aun así no cabe, la nota entra hacia el disco
    const hint = detail ? (fmt === "cd" && here().openT ? "Spin 360°" : "Drag to spin 360°") : ""; if (hint && $("c1").textContent !== hint) { $("c1").textContent = hint; callW = callBox.offsetWidth; }
    const over = detail && !narrow() && fmt === "cd" && here().openT ? Math.max(0, px + (82 + callW) * UI + 16 - innerWidth) : 0;
    call.style.transform = `translate(${px - over}px,${(-tmp.y * 0.5 + 0.5) * innerHeight}px)`;
    // sin nota mientras el estante está cerrado, ni en móvil al explorar: se cortaría, y el dato ya sale bajo el título
    call.style.opacity = detail ? String(clamp(1 - sp * 6, 0, 1)) : narrow() ? "0" : mode !== "shelf" ? "1" : String(pk);
    if (detail) {
      document.body.classList.toggle("sheet-on", sp > 1.3); more.style.opacity = String(clamp(1 - Math.abs(sp - (sp > 0.5 ? 1 : 0)) * 4, 0, 1)); const label = sp > 0.5 ? "See the details ↓" : "Scroll for more ↓"; if (more.textContent !== label) more.textContent = label; $("s-play").style.opacity = String(clamp(sp * 2.4 - 1.2, 0, 1) * (ytId ? clamp(3.2 - sp * 2, 0, 1) : 1));
      if (sp > 0.55 && !greeted && curTheme()?.video) { greeted = true; if (!calm()) play(); } // al llegar al reproductor, arranca el tema
      el.style.opacity = ytId ? String(clamp((1.85 - sp) * 1.6, 0, 1)) : ""; // la ficha deja ver el vídeo, no la caja
      if (sp > 0.3 && sp < 2.1) drawWave(); if (sp > 1) pages.tick();
      if (sp > 2.05) return; // la ficha tapa el lienzo: no hace falta pintarlo
    }
    ren.render(scene, cam);
  }
  let stopIntro = () => {};
  function intro(again = false) {
    stopIntro(); held = true; flow = 15; mode = "wave"; document.body.classList.remove("mural"); [...$("modes").children].forEach((x) => x.classList.toggle("on", (x as HTMLElement).dataset.m === "wave"));
    const near = () => slots.filter((_, i) => i - cur > -6 && i - cur < 8);
    // la primera visita espera a que el usuario deslice; en las siguientes la frase pasa sola
    let seen = false; try { seen = !again && localStorage.getItem("gd-intro") === "1"; } catch { /* sin almacenamiento */ }
    stopIntro = runIntro({ cd: fmt === "cd", wait: !seen, liquid, ready: () => near().filter((s) => s.img).length / Math.max(1, near().length), reveal: () => { held = false; quiet = performance.now() + 900; try { localStorage.setItem("gd-intro", "1"); } catch { /* sin almacenamiento */ } setText(Math.round(cur)); } });
  }
  setText(Math.round(cur));
  // con enlace directo a un juego, o si se pide menos movimiento, se entra sin presentación
  if (startIdx >= 0 || calm()) $("intro").classList.remove("on"); else intro();
  frame();
  document.fonts.ready.then(() => { if (!disposed) fitTitle(); });

  return () => {
    disposed = true; stopIntro(); pages.dispose(); liquid.dispose(); cancelAnimationFrame(raf); ac.abort(); clearTimeout(wheelT);
    document.body.classList.remove("detail-on", "sheet-on", "mural", "moving");
    audio.pause(); audio.removeAttribute("src"); closeVideo();
    slots.forEach((s) => {
      s.texs.forEach((t) => t.dispose()); s.spineTex?.dispose();
      [s.sleeveMat, s.backMat, s.labelMat, s.spineMat, s.trimMat, s.vinylMat, s.printMat, s.bookMat, s.pageMat, s.inlayMat].forEach((m) => m.dispose());
    });
    cdg.dispose(); [dataMat, shellMat, trayMat, clearMat, mirrorMat, hitMat, edgeMat, tintMat, backingMat].forEach((m) => m.dispose());
    geo.dispose(); innerMat.dispose(); grain.dispose(); grooveNoise.dispose(); key.dispose(); clock.dispose();
    envRT.dispose(); ren.dispose(); ren.domElement.remove();
  };
}
