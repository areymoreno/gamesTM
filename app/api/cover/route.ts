import { NextRequest, NextResponse } from "next/server";
import art from "@/data/art.json";

/**
 * Arte de un juego: carátula cuadrada o, con `kind=logo`, su logotipo.
 * Los del archivo están elegidos a mano en `data/art.json` (sin marcas de consolas ni tiendas);
 * los que se añaden desde el buscador se eligen al vuelo en SteamGridDB.
 * Devuelve la imagen desde nuestro dominio para poder usarla como textura WebGL sin CORS.
 * Requiere STEAMGRIDDB_API_KEY; sin ella responde 404 y el cliente usa la portada de IGDB.
 */
const API = "https://www.steamgriddb.com/api/v2";
const IMG_HOSTS = /^https:\/\/(cdn2?\.steamgriddb\.com|steamgriddb\.com|images\.igdb\.com)\//;
type Art = { cover: string; logo?: string; dark?: boolean };
type Found = { url: string; game: string; dark?: boolean };
const urlCache = new Map<string, Found | null>();

type Grid = {
  url: string; width: number; height: number; score?: number; style?: string; language?: string;
  notes?: string | null; upvotes?: number; downvotes?: number; nsfw?: boolean; humor?: boolean; epilepsy?: boolean;
};
type SGame = { id: number; name: string; release_date?: number; verified?: boolean };

const ROMAN: Record<string, string> = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", x: "10", xi: "11", xii: "12", xiii: "13" };
const EXTRA = /\b(complete|definitive|remaster(ed)?|remake|hd|goty|game of the year|edition|collection|enhanced|anniversary|deluxe|ultimate|director'?s cut|episodes?|bundle|trilogy|reloaded|classic|redux)\b/;
const tokens = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ")
    .split(" ").filter(Boolean).map((t) => ROMAN[t] ?? t).filter((t) => t !== "the");

/** Elige el juego de SteamGridDB que mejor encaja por nombre y año. */
function pickGame(title: string, year: number | null, games: SGame[]): SGame | null {
  const want = tokens(title), wantSet = new Set(want), wantStr = want.join(" ");
  let best: SGame | null = null, bestScore = 0;
  for (const g of games.slice(0, 10)) {
    const have = tokens(g.name), haveStr = have.join(" ");
    const haveSet = new Set(have);
    const inter = want.filter((t) => haveSet.has(t)).length;
    const recall = inter / want.length, precision = have.length ? have.filter((t) => wantSet.has(t)).length / have.length : 0;
    if (recall < 0.75) continue;
    let sc = recall + precision * 0.5;
    if (haveStr === wantStr) sc += 0.6;
    if (want.some((t) => /^\d+$/.test(t) && !haveSet.has(t))) sc -= 0.6; // «IV» no es «Chinatown Wars»
    if (have.some((t) => /^\d+$/.test(t) && !wantSet.has(t))) sc -= 0.6; // ni «2» es la secuela
    if (EXTRA.test(g.name.toLowerCase()) && !EXTRA.test(title.toLowerCase())) sc -= 0.1;
    if (year && g.release_date) {
      const dy = Math.abs(new Date(g.release_date * 1000).getUTCFullYear() - year);
      sc += dy <= 1 ? 0.3 : dy <= 3 ? 0 : -0.4; // las reediciones salen años después
    }
    if (g.verified) sc += 0.05;
    if (sc > bestScore) { bestScore = sc; best = g; }
  }
  return bestScore >= 1 ? best : null;
}

/** Puntúa carátulas: oficiales y limpias arriba; marcos de consola, iconos y traducciones fuera. */
const BAD_NOTES = /xbox|playstation|\bpsx\b|\bps ?[1-5p]\b|ps ?store|ps ?plus|backwards|switch|nintendo|e-?shop|steam|epic|gog|ubisoft|origin\b|icon|frame|border|banner|case|3d|vinyl|plex|tradu|translat|fan ?made|custom|minimal|concept|logo only|wallpaper|template/i;
const GOOD_NOTES = /official|box ?art|cover|original/i;
function gridScore(g: Grid): number {
  if (g.width !== g.height || g.nsfw || g.humor || g.epilepsy) return -Infinity;
  if (g.language && g.language !== "en") return -Infinity;
  const notes = g.notes ?? "";
  if (BAD_NOTES.test(notes)) return -Infinity;
  let sc = 0;
  if (g.style === "alternate") sc += 2; else if (g.style === "material") sc -= 1; else if (g.style === "blurred" || g.style === "white_logo") sc -= 2;
  if (GOOD_NOTES.test(notes)) sc += 1.5;
  if (g.width >= 1024) sc += 0.5;
  sc += ((g.upvotes ?? 0) - (g.downvotes ?? 0)) * 0.5 + (g.score ?? 0) * 0.1;
  return sc;
}

function logoScore(g: Grid): number {
  if (g.nsfw || g.humor || (g.language && g.language !== "en")) return -Infinity;
  return ({ official: 3, custom: 2, white: 0.5, black: -1 }[g.style ?? ""] ?? 0) - (BAD_NOTES.test(g.notes ?? "") ? 2.5 : 0);
}

async function sgdb<T>(path: string, key: string): Promise<T | null> {
  const r = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) return null;
  const j = await r.json();
  return j?.success ? (j.data as T) : null;
}

async function find(q: string, year: number | null, logo: boolean, key: string): Promise<Found | null> {
  const k = `${logo ? "logo" : "cover"}|${q.toLowerCase()}|${year ?? ""}`;
  if (urlCache.has(k)) return urlCache.get(k)!;
  let found: Found | null = null;
  const games = await sgdb<SGame[]>(`/search/autocomplete/${encodeURIComponent(q)}`, key);
  const game = games ? pickGame(q, year, games) : null;
  if (game) {
    const list = await sgdb<Grid[]>(logo ? `/logos/game/${game.id}?types=static&nsfw=false&humor=false` : `/grids/game/${game.id}?dimensions=1024x1024,512x512&types=static&nsfw=false&humor=false&epilepsy=false`, key);
    const best = (list ?? []).filter((g) => IMG_HOSTS.test(g.url)).map((g) => ({ g, s: logo ? logoScore(g) : gridScore(g) })).filter((x) => x.s > -Infinity).sort((a, b) => b.s - a.s)[0];
    if (best) found = { url: logo ? small(best.g.url) : best.g.url, game: game.name, dark: best.g.style === "black" };
  }
  urlCache.set(k, found);
  return found;
}

/** Los logotipos originales llegan a 5000 px; para la ficha basta la miniatura. */
const small = (url: string) => url.replace("/logo/", "/logo_thumb/");
const none = (cache = false) => new NextResponse(null, { status: 404, headers: cache ? { "Cache-Control": "public, s-maxage=86400" } : {} });

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams, logo = p.get("kind") === "logo", slug = p.get("slug") ?? "";
  const q = p.get("q")?.slice(0, 120) ?? "", y = Number(p.get("y")) || null, key = process.env.STEAMGRIDDB_API_KEY;
  const own = Object.hasOwn(art, slug) ? (art as Record<string, Art>)[slug] : null;
  try {
    let found: Found | null = null;
    if (own) { const url = logo ? own.logo : own.cover; if (url) found = { url: logo ? small(url) : url, game: slug, dark: own.dark }; }
    else if (key && q.length >= 2) found = await find(q, y, logo, key);
    if (!found || !IMG_HOSTS.test(found.url)) return none(true);
    const img = await fetch(found.url, { signal: AbortSignal.timeout(10000) });
    if (!img.ok || !img.body) return none();
    return new NextResponse(img.body, {
      headers: {
        "Content-Type": img.headers.get("content-type") ?? "image/png",
        "X-Cover-Source": encodeURIComponent(found.game),
        ...(logo && found.dark ? { "X-Logo-Dark": "1" } : {}),
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
      },
    });
  } catch {
    return none();
  }
}
