/**
 * Qué juegos entran en el archivo.
 * El backend devuelve cada año ordenado por número de votos en IGDB; aquí se reordena mezclando nota y votos.
 */
export const FROM = 1985;
export const TO = 2026;
export const POOL = 40; // candidatos que se piden por año
/** Cuántos entran cada año: menos en los 80, cuando casi todo eran recreativas con pocos votos. */
export const perYear = (year: number) => (year < 1990 ? 5 : year < 1996 ? 8 : 12);

/** Entran siempre en su año, además del cupo (slug de IGDB). Varios figuran en IGDB como «edición ampliada» y el filtro los quitaría. */
export const ALWAYS = new Set<string>([
  "metroid", "mega-man-2", "final-fantasy", "street-fighter", "mortal-kombat", "warcraft-orcs-and-humans", "rayman", "worms",
  "final-fantasy-vii", "kingdom-hearts", "the-stanley-parable", "resident-evil", "tomb-raider", "halo-combat-evolved", "the-sims", "gran-turismo",
  "grand-theft-auto", "spyro-the-dragon", "resident-evil-3-nemesis", "age-of-mythology", "pokemon-ruby-version", "doom-3", "far-cry", "wii-sports",
  "resident-evil-5", "plants-vs-zombies", "super-meat-boy", "dota-2", "tom-clancys-rainbow-six-siege", "no-mans-sky", "pubg-battlegrounds", "among-us",
  "apex-legends", "valorant", "genshin-impact", "starfield", "diablo-iv", "grand-theft-auto-vi",
]);
/** Con tantos votos de jugadores entra siempre, aunque su nota media sea discreta. */
const MUST_VOTES = 900;
const MIN_VOTES = 30;
/** No entran nunca: parejas de una misma entrega y versiones que repetirían un juego. */
export const NEVER = new Set<string>([
  "pokemon-red-version", "pokemon-silver-version", "pokemon-sapphire-version", "pokemon-leafgreen-version", "pokemon-pearl-version", "pokemon-white-version",
  "pokemon-soulsilver-version", "pokemon-violet", "the-legend-of-zelda-ocarina-of-time-3d", "counter-strike-source", 
]);

/** DLC, remasterizaciones y ediciones ampliadas repiten un juego que ya tiene su año. */
const SKIP_TYPES = new Set(["Expansion", "Remaster", "Expanded Game", "Port", "Bundle", "DLC"]);
const CRITIC_WEIGHT = 10; // una crítica profesional pesa como 10 votos…
const MIN_CRITICS = 3; // …si hay al menos 3
const POPULARITY = 3; // puntos por cada vez que se duplican los votos

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

export function selectYear(pool: Raw[], n: number): Raw[] {
  // dos fichas con el mismo nombre en un año son versiones del mismo juego: vale la más votada
  const best = new Map<string, Raw>();
  for (const g of pool) { const k = String(g.name).toLowerCase(), o = best.get(k); if (!o || (g.ratings?.usersCount ?? 0) > (o.ratings?.usersCount ?? 0)) best.set(k, g); }
  const rated = pool
    .filter((g) => best.get(String(g.name).toLowerCase()) === g && !ALWAYS.has(g.slug) && !NEVER.has(g.slug) && !SKIP_TYPES.has(g.type))
    .map((g) => {
      const r = g.ratings ?? {}, votes = r.usersCount ?? 0;
      const cw = (r.criticsCount ?? 0) >= MIN_CRITICS ? r.criticsCount * CRITIC_WEIGHT : 0;
      const w = votes + cw;
      return { g, votes, w, score: w ? ((r.users ?? 0) * votes + (r.critics ?? 0) * cw) / w : 0 };
    })
    .filter((x) => x.votes >= MIN_VOTES);
  const forced = pool.filter((g) => ALWAYS.has(g.slug));
  if (!rated.length) return forced;
  const typical = rated.map((x) => x.votes).sort((a, b) => a - b)[rated.length >> 1];
  const mean = rated.reduce((a, x) => a + x.score, 0) / rated.length, prior = typical / 2;
  // con pocos votos la nota se acerca a la media del año; los votos suman, pero cada vez menos
  const value = (x: (typeof rated)[number]) => (x.score * x.votes + mean * prior) / (x.votes + prior) + POPULARITY * Math.log2(x.votes / typical);
  const order = rated.sort((a, b) => value(b) - value(a));
  return [...forced, ...order.filter((x, i) => i < n || x.votes >= MUST_VOTES).map((x) => x.g)];
}
