import { NextRequest, NextResponse } from "next/server";
import { kindOf, tracks } from "@/lib/tracks";
import { youtubeId } from "@/lib/youtube";

/** Tema principal de un juego: vídeo de YouTube (data/soundtracks.json) y, si no hay o falla, vista previa de 30 s de Apple Music (iTunes Search, sin clave). */
type Hit = { trackName: string; artistName: string; collectionName?: string; previewUrl?: string; trackViewUrl?: string; trackId: number; primaryGenreName?: string; trackCount?: number };

const STOP = new Set(["the", "of", "a", "an", "and", "de", "la", "el", "for", "in", "to", "version", "edition", "remastered", "remake"]);
/** Palabras que un disco oficial puede añadir al nombre del juego sin dejar de serlo. */
const FILLER = new Set("original game video videogame soundtrack ost score music official from the of and a vol volume 1 disc single ep pc playstation nintendo edition deluxe expanded complete selections collection songs themes sound track tracks version sony microsoft xbox in game inspired by".split(" "));
const ROMAN: Record<string, string> = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", x: "10", xi: "11", xii: "12", xiii: "13", xvi: "16" };
const words = (s: string) =>
  s.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9 ]+/g, " ")
    .split(" ").filter(Boolean).map((w) => ROMAN[w] ?? w);

function score(title: string, h: Hit): number {
  const all = words(title), want = all.filter((w) => !STOP.has(w)).slice(0, 6);
  if (!want.length) return 0;
  const track = words(h.trackName), album = words(h.collectionName ?? ""), by = h.artistName.toLowerCase();
  const frac = (t: string[]) => want.filter((w) => t.includes(w)).length / want.length;
  const inAlbum = frac(album), hit = Math.max(inAlbum, frac(track));
  if (hit < 0.8) return 0;
  const text = `${h.trackName} ${h.collectionName ?? ""}`.toLowerCase(), alb = (h.collectionName ?? "").toLowerCase(), name = h.trackName.toLowerCase();
  // «Modern Warfare 2» no es «World at War»: un número que no está en el título es otra entrega
  const clean = words(text.replace(/\b(vol(ume)?|dis[ck]|cd|part|pt|no|track|chapter)\.? ?\w+/g, " "));
  if (clean.some((w) => /^([2-9]|1[0-9]|[234]d)$/.test(w) && !all.includes(w))) return 0;
  // el nombre solo en la pista no basta: «Portal 2» también es una canción de la banda sonora de otro juego
  if (inAlbum < 0.8 && !/theme|\(from|- from/.test(name)) return 0;
  // «Portal: Solver» es otro juego, no el disco de «Portal»
  const [head, tail] = (h.collectionName ?? "").split(/\s*[:–]\s*|\s+-\s+/, 2);
  if (tail && words(head).join(" ") === all.join(" ") && !FILLER.has(words(tail)[0] ?? "")) return 0;
  const official = /soundtrack|\bost\b|game music|original (game )?(score|music)|music from/.test(alb);
  // sin el nombre del juego en el disco ni señal de banda sonora, suele ser otra canción con el mismo título
  if (!official && !/theme|main|title|from [“"'‘]?/.test(text) && !/soundtrack|video game/i.test(h.primaryGenreName ?? "")) return 0;
  let s = hit * 2 + inAlbum * 1.5;
  if (official) s += 3;
  // un disco con más nombre que el juego suele ser un derivado («Portal: Solver»); uno de una sola pista, una versión
  if (inAlbum < 0.8) s -= 3; else s -= Math.min(4.5, album.filter((w) => !all.includes(w) && !FILLER.has(w)).length * 1.3);
  if ((h.trackCount ?? 0) >= 8) s += 2; else if ((h.trackCount ?? 0) <= 2 || /- (single|ep)$/.test(alb)) s -= 3;
  if (/season \d|hbo|motion picture|tv series|netflix|film|movie/.test(text)) s -= 5;
  if (words(h.trackName).join(" ") === all.join(" ")) s += 2.5;
  if (/soundtrack|video game/i.test(h.primaryGenreName ?? "")) s += 1;
  if (/main theme|title theme|main title|theme of|\btheme\b/.test(name)) s += 2; else if (/title|intro|overture|opening|prelude/.test(name)) s += 1;
  if (/remix|cover|piano|lo-?fi|tribute|karaoke|8[- ]?bit|metal|orchestral version|guitar|ringtone|music box|jazz|epic version|inspired|trap|synthwave|a cappella|ukulele|made famous|relax|sleep|study|chill|lullab|rap\b|mashup|arrang|\bmix(es)?\b|best of|compilation|classics|playlist|fitness/.test(text)) s -= 5;
  if (/tribute|karaoke|cover|8[- ]?bit|lullab|games? (music|players|hits)|music box|guitar|piano|l'orchestra|various|arcade|gaming|gamer/.test(by)) s -= 3;
  return s;
}

/** Vídeo del juego con su tema y compositor; si no están escritos, el título y el canal de YouTube. */
async function videoOf(slug: string, title: string) {
  const t = Object.hasOwn(tracks, slug) ? tracks[slug] : null, id = youtubeId(t?.url); if (!t || !id) return null;
  const extra = { kind: kindOf(t), official: !!t.oficial };
  if (t.tema && t.compositor) return { id, title: t.tema, by: t.compositor, ...extra };
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`, { signal: AbortSignal.timeout(5000) });
    if (r.ok) { const j = await r.json(); return { id, title: t.tema || String(j.title), by: t.compositor || String(j.author_name).replace(/ - Topic$/, ""), ...extra }; }
  } catch { /* sin datos: el vídeo puede funcionar igual */ }
  return { id, title: t.tema || title, by: t.compositor ?? "", ...extra };
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.slice(0, 120) ?? "";
  if (q.length < 2) return NextResponse.json({ theme: null }, { status: 400 });
  const video = videoOf(req.nextUrl.searchParams.get("slug") ?? "", q);
  const hits = new Map<number, Hit>(); let failed = 0;
  const terms = [`${q} original soundtrack`, `${q} main theme`];
  await Promise.all(terms.map(async (term) => {
    try {
      const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=50`, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) { failed++; return; }
      const j = await r.json();
      for (const h of (j.results ?? []) as Hit[]) if (h.previewUrl) hits.set(h.trackId, h);
    } catch { failed++; }
  }));
  const best = [...hits.values()].map((h) => ({ h, s: score(q, h) })).filter((x) => x.s > 3).sort((a, b) => b.s - a.s)[0]?.h;
  const res = NextResponse.json({
    video: await video,
    theme: best ? { url: best.previewUrl, name: best.trackName, artist: best.artistName, album: best.collectionName ?? "", link: best.trackViewUrl ?? "" } : null,
  });
  // si Apple no contestó (límite de peticiones), no se guarda el vacío
  res.headers.set("Cache-Control", !best && failed ? "no-store" : "public, s-maxage=604800, stale-while-revalidate=2592000");
  return res;
}
