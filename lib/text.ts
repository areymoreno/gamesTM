/** Un punto cierra frase si no es de una abreviatura («U.S.», «Dr.») y detrás empieza otra. */
const END = /(?<!\b(?:[A-Z]|Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|No|Vol))[.!?…]+["”’)]*\s+(?=["“‘(]?[A-Z0-9])/g;

/** Frases enteras hasta `max` letras. La primera va siempre completa, salvo que pase de `hard`: solo entonces se corta. */
export function sentences(text: string, max: number, hard = max * 2): string {
  const t = text.replace(/\s+/g, " ").trim(); if (t.length <= max) return t;
  let end = 0; for (const m of t.matchAll(END)) { const e = m.index + m[0].trimEnd().length; if (end && e > max) break; end = e; if (e > max) break; }
  if (end && end <= hard) return t.slice(0, end);
  return t.length <= hard ? t : t.slice(0, max).replace(/[\s,;:]+\S*$/, "") + "…";
}
/** Texto entero con sus párrafos, sin espacios de más. */
export const paragraphs = (text: string) => text.split(/\s*\n\s*/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n\n");
