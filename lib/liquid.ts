/** Texto líquido: desplaza, desenfoca y vuelve a recortar el alfa, así las letras se funden como gotas. */
const NS = "http://www.w3.org/2000/svg";
const node = (n: string, a: Record<string, string | number>) => { const e = document.createElementNS(NS, n); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, String(v))); return e; };
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createLiquid() {
  const svg = node("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" }); document.body.appendChild(svg);
  const live = new Map<HTMLElement, () => void>(); let id = 0;
  /** `out`: deshace el texto en vez de formarlo. `size`: cuerpo del texto en px, marca la fuerza del efecto. */
  function run(el: HTMLElement, { out = false, ms = 650, delay = 0, done }: { out?: boolean; ms?: number; delay?: number; done?: () => void } = {}) {
    live.get(el)?.();
    if (calm()) { el.style.opacity = out ? "0" : ""; done?.(); return; }
    const size = parseFloat(getComputedStyle(el).fontSize) || 16, name = `liquid-${++id}`;
    const f = node("filter", { id: name, x: "-6%", y: "-35%", width: "112%", height: "170%", "color-interpolation-filters": "sRGB" });
    const noise = node("feTurbulence", { type: "fractalNoise", baseFrequency: `${(1.1 / size).toFixed(4)} ${(1.9 / size).toFixed(4)}`, numOctaves: 2, seed: id % 50, result: "n" });
    const disp = node("feDisplacementMap", { in: "SourceGraphic", in2: "n", xChannelSelector: "R", yChannelSelector: "G", scale: 0, result: "d" });
    const blur = node("feGaussianBlur", { in: "d", stdDeviation: 0, result: "b" });
    const cut = node("feColorMatrix", { in: "b", type: "matrix", values: "" });
    f.append(noise, disp, blur, cut); svg.appendChild(f);
    let raf = 0; const t0 = performance.now() + delay;
    const stop = () => { cancelAnimationFrame(raf); f.remove(); el.style.filter = ""; live.delete(el); };
    live.set(el, stop);
    const step = (now: number) => {
      const t = Math.min(Math.max((now - t0) / ms, 0), 1), p = out ? t * t : (1 - t) ** 2.2;
      disp.setAttribute("scale", String(size * 0.62 * p)); blur.setAttribute("stdDeviation", String(size * 0.11 * p));
      const k = 1 + 16 * Math.min(p * 6, 1); cut.setAttribute("values", `1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 ${k} ${0.5 - k / 2}`);
      el.style.opacity = String(out ? 1 - Math.max(0, t - 0.6) / 0.4 : Math.min(1, t * 5));
      if (t < 1) { raf = requestAnimationFrame(step); return; }
      stop(); el.style.opacity = out ? "0" : ""; done?.();
    };
    el.style.filter = `url(#${name})`; step(performance.now());
  }
  return { run, dispose() { [...live.values()].forEach((s) => s()); svg.remove(); } };
}
export type Liquid = ReturnType<typeof createLiquid>;
