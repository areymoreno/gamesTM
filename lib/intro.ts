import type { Liquid } from "./liquid";

const $ = (id: string) => document.getElementById(id)!;
type P3 = [number, number, number];

/** Estuche (o funda) en alambre: cada trazo tiene su turno para dibujarse. */
function wire(cd: boolean) {
  const W = cd ? 1.42 : 1.25, H = 1.25, D = cd ? 0.13 : 0.05, cx = cd ? 0.14 : 0, lines: { p: P3[]; a: number; b: number; o: number }[] = [];
  const add = (p: P3[], a: number, b: number, o = 1) => lines.push({ p, a, b, o });
  const rect = (x0: number, x1: number, h: number, z: number): P3[] => [[x0, -h, z], [x1, -h, z], [x1, h, z], [x0, h, z], [x0, -h, z]];
  const circle = (r: number, z: number, x = cx, y = 0, n = 72): P3[] => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r, z]);
  add(rect(-W, W, H, D), 0, 0.22); add(rect(-W, W, H, -D), 0.06, 0.3); add(rect(-W + 0.04, W - 0.04, H - 0.04, D), 0.12, 0.34, 0.6);
  ([[-W, -H], [W, -H], [W, H], [-W, H]] as const).forEach(([x, y]) => add([[x, y, D], [x, y, -D]], 0.16, 0.3));
  if (cd) for (const x of [-1.14, -1.07]) add([[x, -H, D], [x, H, D]], 0.2, 0.36);
  add(circle(cd ? 1.2 : 1.19, 0), 0.26, 0.5); add(circle(cd ? 1.16 : 1.13, 0), 0.3, 0.54, 0.6); add(circle(cd ? 0.23 : 0.39, 0), 0.34, 0.5); add(circle(cd ? 0.15 : 0.03, 0), 0.36, 0.52);
  if (cd) {
    for (let i = 0; i < 60; i++) { const t = (i / 60) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); add([[cx + c * 0.26, s * 0.26, 0], [cx + c * 1.12, s * 1.12, 0]], 0.4 + (i % 7) * 0.035, 0.62 + (i % 7) * 0.035, 0.5); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) add(circle(0.26, 0, cx + x * 0.9, y * 0.88, 30), 0.55, 0.8, 0.45);
  } else for (let r = 0.5; r < 1.1; r += 0.07) add(circle(r, 0), 0.4 + r * 0.2, 0.62 + r * 0.25, 0.4);
  return lines;
}

/** Carga con contador → frase de presentación → `reveal`. Con `wait` la frase se queda hasta que el usuario desliza. `ready` da la fracción real de carátulas cargadas. */
export function runIntro(opts: { cd: boolean; wait: boolean; liquid: Liquid; ready: () => number; reveal: () => void }) {
  const root = $("intro"), cv = $("i-wire") as HTMLCanvasElement, lab = $("i-label"), num = $("i-num"), line = $("i-line");
  const x = cv.getContext("2d")!, lines = wire(opts.cd), ac = new AbortController(), timers: ReturnType<typeof setTimeout>[] = [];
  const steps = opts.cd ? ["Modelling the case", "Tracing the 120 mm disc", "Calibrating the bevels", "Setting the stage"] : ["Cutting the sleeve", "Tracing the grooves", "Printing the label", "Setting the stage"];
  num.replaceChildren(...[0, 1, 2].map(() => { const c = document.createElement("span"), r = c.appendChild(document.createElement("i")); for (let d = 0; d < 10; d++) r.appendChild(document.createElement("b")).textContent = String(d); return c; }));
  const setNum = (v: number) => String(v).padStart(3, "0").split("").forEach((d, i, all) => {
    const c = num.children[i] as HTMLElement; (c.firstChild as HTMLElement).style.transform = `translateY(${-Number(d) * 10}%)`;
    c.classList.toggle("off", i < 2 && all.slice(0, i + 1).every((q) => q === "0"));
  });
  let raf = 0, closed = false, phase: "load" | "line" = "load", p = 0, step = -1, shownN = -1, fold = 0; const t0 = performance.now(); let last = t0;
  root.classList.add("on"); root.classList.remove("bye", "say", "ask"); line.style.transform = ""; document.body.classList.add("intro-on"); line.style.opacity = "0"; setNum(0);
  const finish = () => {
    if (closed) return; closed = true; phase = "line"; ac.abort(); timers.forEach(clearTimeout); root.classList.remove("ask"); root.classList.add("bye"); document.body.classList.remove("intro-on"); opts.reveal();
    opts.liquid.run(line, { out: true, ms: 520 }); timers.push(setTimeout(() => { root.classList.remove("on"); cancelAnimationFrame(raf); }, 650));
  };
  // la frase sube con el gesto; si se deja a medias, vuelve a su sitio
  let pull = 0, lastPull = 0, touchY: number | null = null, ask = false;
  const drag = (d: number) => {
    if (!ask || closed) return; lastPull = performance.now(); pull = Math.min(1, Math.max(0, pull + d));
    line.style.transform = `translateY(${-pull * 14}vh)`; if (pull >= 1) finish();
  };
  const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void) => root.addEventListener(t, f, { signal: ac.signal });
  on("wheel", (e) => drag((e.deltaY || e.deltaX) * (e.deltaMode ? 30 : 1) / 260));
  on("touchstart", (e) => { touchY = e.touches[0].clientY; });
  on("touchmove", (e) => { const y = e.touches[0].clientY; if (touchY !== null) drag((touchY - y) / (innerHeight * 0.22)); touchY = y; });
  if (opts.wait) $("i-go").onclick = finish; else on("pointerdown", finish);
  window.addEventListener("keydown", (e) => { if (["Escape", "Enter", " ", "ArrowDown", "PageDown"].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); if (ask || !opts.wait) finish(); } }, { signal: ac.signal, capture: true });
  function draw(now: number) {
    raf = requestAnimationFrame(draw);
    const dt = Math.min((now - last) / 1000, 0.05), t = (now - t0) / 1000; last = now;
    if (phase === "load") {
      // avanza con el tiempo, pero no llega a 100 hasta tener las carátulas (con un tope de 7 s)
      const cap = t > 7 ? 1 : 0.35 + 0.65 * opts.ready(); p += (Math.min(t / 2.1, cap) - p) * Math.min(1, dt * 9);
      const n = p > 0.985 ? 100 : p > 0.72 ? 75 : p > 0.4 ? 34 : p > 0.16 ? 12 : 0, k = Math.min(3, Math.floor(p * 4));
      if (n !== shownN) { shownN = n; setNum(n); }
      if (k !== step) { step = k; lab.textContent = steps[k]; }
      if (n === 100) { phase = "line"; timers.push(setTimeout(() => { root.classList.add("say"); opts.liquid.run(line, { ms: 800 }); }, 620), setTimeout(() => { if (opts.wait) { ask = true; root.classList.add("ask"); } else finish(); }, opts.wait ? 1450 : 2500)); }
    } else fold = Math.min(1, fold + dt / 0.65);
    if (ask && !closed && pull > 0 && now - lastPull > 260) { pull = Math.max(0, pull - dt * 2.5); line.style.transform = `translateY(${-pull * 14}vh)`; }
    // al terminar, el dibujo se desvanece en el centro, acercándose un poco, hasta no dejar nada antes de la frase
    const dpr = Math.min(devicePixelRatio, 2), w = innerWidth, h = innerHeight, f = fold * fold * (3 - 2 * fold);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    if (fold >= 1) return;
    const S = Math.min(w, h) * 0.088 * (1 + 0.16 * f), X = w / 2, Y = h * 0.5, a = 0.55 - t * 1.35, ca = Math.cos(a), sa = Math.sin(a);
    const q = phase === "load" ? Math.max(p, Math.min(t / 2.4, 0.5)) : 1; x.lineWidth = 1; x.lineJoin = "round";
    const pt = ([px, py, pz]: P3): [number, number] => { const rx = px * ca + pz * sa, rz = pz * ca - px * sa, k = 5 / (5 - rz); return [X + rx * k * S, Y - (py * 0.99 - rz * 0.12) * k * S]; };
    for (const l of lines) {
      const g = Math.min(1, Math.max(0, (q - l.a) / (l.b - l.a))); if (!g) continue;
      const end = g * (l.p.length - 1), e = Math.floor(end); x.strokeStyle = `rgba(255,255,255,${l.o * 0.85 * (1 - f)})`; x.beginPath();
      for (let i = 0; i <= e; i++) { const [u, v] = pt(l.p[i]); if (i) x.lineTo(u, v); else x.moveTo(u, v); }
      if (e < l.p.length - 1) { const A = l.p[e], B = l.p[e + 1], r = end - e; x.lineTo(...pt([A[0] + (B[0] - A[0]) * r, A[1] + (B[1] - A[1]) * r, A[2] + (B[2] - A[2]) * r])); }
      x.stroke();
    }
  }
  raf = requestAnimationFrame(draw);
  return () => { closed = true; ac.abort(); cancelAnimationFrame(raf); timers.forEach(clearTimeout); root.classList.remove("on"); document.body.classList.remove("intro-on"); };
}
