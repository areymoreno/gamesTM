import { cacheLife } from "next/cache";
import { normalizeGame, type Game } from "./normalize";
import { tracks } from "./tracks";

const POOL = 60; // los más votados que se piden de cada año; de ahí se toman los de la lista

export const API_URL = process.env.GAMES_API_URL ?? "https://backend.lanzamientosdevideojuegos.es";

async function topOfYear(year: number): Promise<Game[]> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${API_URL}/api/v2/top?year=${year}&limit=${POOL}`);
      if (res.ok) {
        const json = await res.json();
        return (json?.data?.games ?? []).filter((g: { slug: string }) => Object.hasOwn(tracks, g.slug)).map(normalizeGame).filter(Boolean) as Game[];
      }
    } catch {
      /* reintenta */
    }
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  return [];
}

/** Un juego de la lista que no está entre los más votados de su año (expansiones, estrenos recientes…): se busca por nombre. */
async function bySlug(slug: string): Promise<Game | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${API_URL}/api/v2/search?q=${encodeURIComponent(tracks[slug].juego)}&limit=20`);
      if (res.ok) {
        const json = await res.json(), list: { slug: string }[] = json?.data?.games ?? json?.data ?? [];
        return normalizeGame(list.find((g) => g.slug === slug));
      }
    } catch {
      /* reintenta */
    }
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  return null;
}

/** Los juegos de data/soundtracks.json, con sus datos del backend de Lanzamientos de Videojuegos (IGDB). */
export async function getArchiveGames(): Promise<Game[]> {
  "use cache";
  cacheLife("days");
  const years = [...new Set(Object.values(tracks).map((t) => t.año))].sort();
  const out: Game[] = [];
  for (let i = 0; i < years.length; i += 5) {
    const chunk = await Promise.all(years.slice(i, i + 5).map(topOfYear));
    out.push(...chunk.flat());
  }
  if (out.length === 0) throw new Error("El backend no devolvió juegos");
  const absent = () => { const got = new Set(out.map((g) => g.slug)); return Object.keys(tracks).filter((k) => !got.has(k)); };
  const rest = absent();
  for (let i = 0; i < rest.length; i += 5) out.push(...(await Promise.all(rest.slice(i, i + 5).map(bySlug))).filter((g) => g !== null));
  const missing = absent();
  if (missing.length) console.warn(`Sin datos en el backend: ${missing.join(", ")}`);
  const seen = new Set<number>();
  return out
    .filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true)))
    .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
}
