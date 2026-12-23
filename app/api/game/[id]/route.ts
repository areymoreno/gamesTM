import { NextResponse } from "next/server";
import { dateLabel } from "@/lib/normalize";
import { paragraphs, sentences } from "@/lib/text";
import type { GameSheet } from "@/lib/sheet-data";
import picks from "@/data/shots.json";
import discs from "@/data/discs.json";
import focus from "@/data/focus.json";

const API_URL = process.env.GAMES_API_URL ?? "https://backend.lanzamientosdevideojuegos.es";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;
const REGION: Record<string, string> = { europe: "Europe", north_america: "North America", japan: "Japan", worldwide: "Worldwide", australia: "Australia", new_zealand: "New Zealand", china: "China", asia: "Asia", korea: "Korea", brazil: "Brazil" };
const MODE: Record<string, string> = { "single-player": "Single-player", multiplayer: "Multiplayer", "co-operative": "Co-op", "split-screen": "Split screen", "massively-multiplayer-online-mmo": "MMO", "battle-royale": "Battle royale" };

const image = (i: Raw, size: string) => ({ url: `https://images.igdb.com/igdb/image/upload/t_${size}/${i.imageId}.jpg`, w: i.width ?? 16, h: i.height ?? 9 });

/** Datos ampliados de un juego para su ficha, reducidos a lo que se muestra. */
export async function GET(_req: Request, ctx: RouteContext<"/api/game/[id]">) {
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "invalid id" }, { status: 400 });
  let g: Raw;
  try {
    const r = await fetch(`${API_URL}/api/v2/game/${id}`, { signal: AbortSignal.timeout(12000) });
    if (!r.ok) return NextResponse.json({ error: "backend" }, { status: r.status === 404 ? 404 : 502 });
    const j = await r.json(); g = j.data?.game ?? j.data;
  } catch { return NextResponse.json({ error: "backend" }, { status: 502 }); }
  if (!g?.id) return NextResponse.json({ error: "no data" }, { status: 404 });

  const wide = (l: Raw[] = []) => l.filter((i) => i.imageId && (!i.width || i.width > i.height * 1.2));
  const shots = wide(g.screenshots), arts = wide(g.artworks).sort((a, b) => (b.width ?? 0) - (a.width ?? 0)), poster = arts.find((i) => i.width && i.width < i.height * 2.4 && i.width >= 1000), hero = poster ?? shots[0]; // los logotipos muy alargados no sirven de lámina
  // selección revisada a mano: qué lámina y qué capturas se enseñan, y en qué orden (la primera va en el libreto)
  const pick = (picks as Record<string, { hero?: string; shots: string[] }>)[g.slug], find = (l: Raw[] = [], k?: string) => l.find((i) => i.imageId === k);
  const art = find(g.artworks, pick?.hero), plate = art ?? find(g.screenshots, pick?.hero) ?? hero, isArt = art ? true : plate === hero && !!poster;
  const chosen = pick?.shots.map((k) => find(g.screenshots, k)).filter(Boolean) ?? [], list = pick && (chosen.length || !pick.shots.length) ? chosen : shots;
  const seen = new Set<string>(), releases: GameSheet["releases"] = [];
  for (const r of [...(g.releaseDates ?? [])].sort((a: Raw, b: Raw) => (a.date?.timestamp ?? 9e12) - (b.date?.timestamp ?? 9e12))) {
    const platform = r.platform?.name; if (!platform || !r.date?.year || seen.has(platform)) continue;
    seen.add(platform); releases.push({ platform: platform.replace(" (Microsoft Windows)", ""), region: REGION[r.region] ?? "", date: dateLabel(r.date) });
  }
  const c = g.companies ?? {}, credits: GameSheet["credits"] = [];
  const add = (list: Raw[] | undefined, role: string, max = 2) => (list ?? []).slice(0, max).forEach((v) => v?.name && credits.push({ name: v.name, role }));
  add(c.developers, "Development", 3); add(c.publishers, "Publishing"); add(c.porting, "Porting"); add(c.supporting, "Support"); add(g.engines, "Engine", 1); add(g.collections, "Series", 1);
  const pegi = (g.ageRatings ?? []).find((a: Raw) => a.organization === "PEGI"); if (pegi?.rating) credits.push({ name: `PEGI ${pegi.rating}`, role: "Age rating" });

  const spot = (discs as Record<string, number | string>)[g.slug] ?? 0.5, full = !!plate && isArt && typeof spot === "number", still = list[1] ?? list[0] ?? (isArt ? null : plate);
  const own = (focus as Record<string, { x?: number; y: number; low?: boolean }>)[g.slug];
  const disc = full ? { url: image(plate, "1080p").url, x: own?.x ?? (spot as number), duo: false, low: !!own?.low, y: own?.y ?? 0.35 } : still ? { url: image(still, "1080p").url, x: 0.5, duo: true, low: false, y: 0.5 } : null;
  const sheet: GameSheet = {
    about: paragraphs(g.summary ?? ""),
    story: sentences(g.storyline ?? "", 700, 1600), // hay argumentos de 17.000 letras que lo cuentan todo: solo el principio
    users: g.ratings?.usersCount ?? 0,
    hours: g.timeToBeat?.normally?.hours ?? null,
    platforms: g.platforms?.length ?? 0,
    languages: g.languages?.length ?? 0,
    modes: (g.gameModes ?? []).map((m: Raw) => MODE[m.slug] ?? m.name),
    hero: plate ? { ...image(plate, "1080p"), kind: isArt ? "Artwork" : "Screenshot" } : null,
    shots: list.filter((s) => s !== plate).slice(0, 7).map((s) => image(s, "720p")),
    disc, releases: releases.slice(0, 8), credits,
  };
  return NextResponse.json(sheet, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" } });
}
