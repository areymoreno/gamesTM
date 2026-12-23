import type { Game } from "./normalize";
import type { GameSheet } from "./sheet-data";
import { calm, type Liquid } from "./liquid";

const $ = (id: string) => document.getElementById(id)!;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/* ---------- imagen que aparece a manchas ---------- */
const NW = 192, NH = 108; let field: Float32Array | null = null;
function noise() {
  if (field) return field;
  const f = new Float32Array(NW * NH), g = new Float32Array(64 * 64).map(() => Math.random()), at = (x: number, y: number) => g[(y & 63) * 64 + (x & 63)], s = (t: number) => t * t * (3 - 2 * t);
  let lo = 9, hi = -9;
  for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) {
    let v = 0, a = 0.5;
    for (const k of [0.045, 0.1, 0.24]) { const x = i * k, y = j * k, X = Math.floor(x), Y = Math.floor(y), u = s(x - X), w = s(y - Y); v += a * ((at(X, Y) * (1 - u) + at(X + 1, Y) * u) * (1 - w) + (at(X, Y + 1) * (1 - u) + at(X + 1, Y + 1) * u) * w); a *= 0.5; }
    f[j * NW + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
  }
  for (let i = 0; i < f.length; i++) f[i] = (f[i] - lo) / (hi - lo);
  return (field = f);
}
function dissolve(cv: HTMLCanvasElement, src: CanvasImageSource, ms: number) {
  const x = cv.getContext("2d")!; if (calm()) { x.drawImage(src, 0, 0, cv.width, cv.height); return; }
  const mask = document.createElement("canvas"); mask.width = NW; mask.height = NH; const mx = mask.getContext("2d")!, im = mx.createImageData(NW, NH), f = noise(), t0 = performance.now();
  const step = () => {
    if (!cv.isConnected) return; const t = clamp((performance.now() - t0) / ms, 0, 1), p = t * 1.2;
    x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, cv.width, cv.height); x.drawImage(src, 0, 0, cv.width, cv.height);
    if (t >= 1) return;
    for (let i = 0; i < f.length; i++) im.data[i * 4 + 3] = clamp((p - f[i]) * 1600, 0, 255);
    mx.putImageData(im, 0, 0); x.globalCompositeOperation = "destination-in"; x.drawImage(mask, 0, 0, cv.width, cv.height); requestAnimationFrame(step);
  };
  step();
}

/** Ficha larga: se rellena al abrir un juego y anima cada bloque cuando entra en pantalla. */
export function createSheet(liquid: Liquid) {
  const root = $("sheet"), act = new WeakMap<Element, () => void>();
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); act.get(e.target)?.(); } }), { root, rootMargin: "0px 0px -8% 0px" });
  const onSeen = (e: Element, f: () => void) => { act.set(e, f); io.observe(e); };
  const melt = (e: HTMLElement, ms = 700) => { e.style.opacity = "0"; onSeen(e, () => liquid.run(e, { ms })); };
  const rows = (box: HTMLElement) => [...box.children].forEach((r, i) => { r.classList.remove("in"); (r as HTMLElement).style.transitionDelay = `${(i % 6) * 60}ms`; onSeen(r, () => r.classList.add("in")); });
  let cards: HTMLElement[] = [], marks: HTMLElement[] = [], token = 0;

  function count(e: HTMLElement, to: number, dec = 0) {
    const f = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: to >= 10000 });
    e.textContent = calm() ? f(to) : f(0); if (calm()) return;
    onSeen(e, () => { const t0 = performance.now(), my = token; const s = () => { if (my !== token) return; const t = clamp((performance.now() - t0) / 1300, 0, 1); e.textContent = f(to * (1 - (1 - t) ** 4)); if (t < 1) requestAnimationFrame(s); }; s(); });
  }
  function fitBig() {
    const b = $("a-big"); b.style.fontSize = ""; let f = parseFloat(getComputedStyle(b).fontSize), n = 0;
    while (b.scrollWidth > root.clientWidth - (innerWidth <= 800 ? 36 : 60) && n++ < 60) { f *= 0.95; b.style.fontSize = f + "px"; }
  }

  /** La descripción va entera: cuanto más larga, más pequeña la letra (de 1 a 0,5). */
  function about(t: string) { const p = $("a-intro"); p.textContent = t; p.style.setProperty("--fit", String(Math.max(0.5, Math.min(1, Math.sqrt(260 / t.length))))); }

  function fill(g: Game, arc: string, logo: string, onData: (d: GameSheet) => void) {
    const my = ++token; io.disconnect(); root.scrollTop = 0;
    about(g.desc || g.title); melt($("a-intro"));
    const tab = $("a-tab"); tab.replaceChildren();
    ([["Studio", g.dev], ["Publisher", g.publisher], ["Release", g.dateLabel], ["Platforms", g.platforms.slice(0, 3).join(", ") || g.platform], ["Genre", g.genre], ["Archive", arc]] as const).forEach(([a, b]) => { const r = tab.appendChild(el("div")); r.append(el("span", "", a), el("b", "", b)); });
    rows(tab);
    showLogo(g, logo);
    $("a-big").textContent = g.title; fitBig(); melt($("a-big"), 900);
    ["b-game", "b-hero", "b-rel", "b-shots", "b-cred"].forEach((i) => ($(i).hidden = true)); cards = []; marks = [];
    fetch(`/api/game/${g.id}?v=12`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: GameSheet) => { onData(d); if (my === token) extend(g, d); }).catch(() => {});
  }

  /** Logotipo del juego; los que son casi negros se tiñen de marfil para que se lean sobre el fondo oscuro. */
  async function showLogo(g: Game, src: string) {
    const my = token, box = $("a-logo"), cv = $("a-img") as HTMLCanvasElement; box.hidden = true;
    try {
      const r = await fetch(src); if (!r.ok) return;
      const im = await createImageBitmap(await r.blob()); if (my !== token) return;
      const x = cv.getContext("2d")!, k = Math.min(3, 900 / im.width, 700 / im.height), art = document.createElement("canvas"); cv.width = art.width = Math.round(im.width * k); cv.height = art.height = Math.round(im.height * k); x.clearRect(0, 0, cv.width, cv.height);
      const a = art.getContext("2d")!; a.imageSmoothingQuality = "high"; a.drawImage(im, 0, 0, art.width, art.height);
      if (r.headers.get("X-Logo-Dark")) { a.globalCompositeOperation = "source-in"; a.fillStyle = "#f3eee2"; a.fillRect(0, 0, art.width, art.height); }
      cv.setAttribute("aria-label", `${g.title} logo`); box.hidden = false; onSeen(cv, () => dissolve(cv, art, 1100));
    } catch { /* sin logotipo */ }
  }

  function extend(g: Game, d: GameSheet) {
    const my = token;
    if (d.about) about(d.about);
    // (Juego): cifras
    const nums = $("g-nums"); nums.replaceChildren();
    const num = (label: string, v: number | null, dec = 0, unit = "") => { if (!v) return; const b = nums.appendChild(el("div")), s = b.appendChild(el("span", "", label)), n = b.appendChild(el("strong")); void s; const t = n.appendChild(el("em")); if (unit) n.appendChild(el("small", "", unit)); count(t, v, dec); };
    num("Year", g.year); num("Average score", g.rating); num("Player ratings", d.users); num("Story length", d.hours, d.hours && d.hours % 1 ? 1 : 0, "h"); num("Platforms", d.platforms); num("Languages", d.languages);
    $("g-text").textContent = d.story || d.modes.join(" · "); $("b-game").hidden = false; melt($("g-head")); melt($("g-text")); rows(nums);
    // lámina
    if (d.hero) {
      const h = d.hero, im = new Image(); im.crossOrigin = "anonymous";
      im.onload = () => {
        if (my !== token) return; $("b-hero").hidden = false; const c = $("h-img") as HTMLCanvasElement; c.width = 1400; c.height = Math.round((1400 * im.naturalHeight) / im.naturalWidth);
        $("h-cap").textContent = `${g.title} — ${h.kind.toLowerCase()}`; onSeen(c, () => dissolve(c, im, 1500));
      };
      im.src = h.url;
    }
    // (Lanzamientos)
    if (d.releases.length) {
      const box = $("r-list"); box.replaceChildren(...d.releases.map((r, i) => { const e = el("div", "rel"); const n = el("strong"); n.appendChild(el("i", "", r.platform)); e.append(el("span", "", String(i + 1).padStart(2, "0")), n, el("span", "", r.region), el("span", "", r.date)); return e; }));
      $("b-rel").hidden = false; rows(box);
    }
    // (Capturas): carrusel que avanza con el desplazamiento
    if (d.shots.length > 1) {
      cards = d.shots.map((s, i) => { const c = el("figure", "card"), im = el("img"); im.src = s.url; im.alt = `${g.title} screenshot ${i + 1}`; im.loading = "lazy"; const k = el("figcaption"); k.append(el("span", "", `${String(i + 1).padStart(2, "0")} / ${String(d.shots.length).padStart(2, "0")}`), el("span", "", g.title)); c.append(im, k); return c; });
      marks = d.shots.map((_, i) => el("span", "", `Shot ${String(i + 1).padStart(2, "0")}`));
      $("s-ring").replaceChildren(...cards); $("s-dial").replaceChildren(...marks); $("b-shots").style.height = `${100 + (d.shots.length - 1) * 48}vh`; $("b-shots").hidden = false; melt($("s-head"));
    }
    // (Créditos)
    if (d.credits.length) {
      const box = $("c-list"); box.replaceChildren(...d.credits.map((c) => { const e = el("div"); e.append(el("b", "", c.name), el("span", "", c.role)); return e; }));
      $("b-cred").hidden = false; melt($("c-head")); rows(box);
    }
  }

  function tick() {
    const h = root.clientHeight;
    if (cards.length) {
      const sec = $("b-shots"), r = sec.getBoundingClientRect();
      if (r.top < h && r.bottom > 0) {
        const n = cards.length, q = clamp(-r.top / Math.max(1, r.height - h), 0, 1) * (n - 1), cw = cards[0].offsetWidth;
        cards.forEach((c, i) => { const t = i - q, a = Math.abs(t); c.style.transform = `translate(-50%,-50%) translateX(${t * cw * 0.94 - Math.sign(t) * Math.max(0, a - 1) * cw * 0.12}px) translateZ(${-Math.min(a, 3) * 130}px) rotateY(${clamp(-t * 24, -48, 48)}deg)`; c.style.opacity = String(clamp(1.15 - a * 0.42, 0, 1)); c.style.zIndex = String(20 - Math.round(a * 2)); c.classList.toggle("on", a < 0.5); });
        marks.forEach((m, i) => { const t = i - q; m.style.transform = `translate(${t * t * 5}px,${t * 44}px) rotate(${t * 4}deg)`; m.style.opacity = String(clamp(1 - Math.abs(t) * 0.24, 0, 1)); m.classList.toggle("on", Math.abs(t) < 0.5); });
      }
    }
  }
  return { fill, tick, fitBig, dispose() { token++; io.disconnect(); } };
}
