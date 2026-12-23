/**
 * Tema principal de cada juego en YouTube → data/soundtracks.json («url» es lo que suena; «tema» y «compositor», lo que se lee en el reproductor)
 *   npm run soundtracks             busca los juegos de la lista con la url vacía (necesita YOUTUBE_API_KEY en .env)
 *   npm run soundtracks -- --rate   vuelve a elegir con lo ya buscado, sin gastar cupo
 *   npm run soundtracks -- --check  comprueba que los enlaces existen y se dejan incrustar
 * Nunca cambia una url ya escrita. Hay unas 100 búsquedas al día; al día siguiente continúa donde lo dejó.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { youtubeId } from "../lib/youtube.ts";

const FILE = new URL("../data/soundtracks.json", import.meta.url), CACHE = new URL("../node_modules/.cache/soundtracks.json", import.meta.url);
const YT = "https://www.googleapis.com/youtube/v3/";
const read = async (f) => { try { return JSON.parse(await readFile(f, "utf8")); } catch (e) { if (e.code === "ENOENT") return {}; throw e; } };
const saved = await read(FILE), found = await read(CACHE), key = process.env.YOUTUBE_API_KEY, onlyRate = process.argv.includes("--rate"), check = process.argv.includes("--check");
if (!key && !onlyRate) { console.error("Falta YOUTUBE_API_KEY en .env (Google Cloud → YouTube Data API v3 → Credenciales)."); process.exit(1); }
const get = (url) => fetch(url, { signal: AbortSignal.timeout(15000) });
async function pooled(items, size, fn) { const out = []; for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn)))); return out; }
async function yt(path, params) {
  const r = await get(`${YT}${path}?${new URLSearchParams({ ...params, key })}`), j = await r.json();
  if (!r.ok) throw new Error(j.error?.errors?.[0]?.reason ?? `HTTP ${r.status}`, { cause: j.error?.message });
  return j.items ?? [];
}

const games = Object.entries(saved).map(([slug, v]) => ({ slug, name: v.juego, year: v.año })); // solo los de la lista: no añade juegos

if (check) {
  const rows = Object.entries(saved).filter(([, v]) => v.url), ids = [...new Set(rows.map(([, v]) => youtubeId(v.url)).filter(Boolean))], info = new Map();
  for (let i = 0; i < ids.length; i += 50) for (const v of await yt("videos", { part: "status,contentDetails", id: ids.slice(i, i + 50).join(",") })) info.set(v.id, v);
  const bad = rows.flatMap(([, v]) => {
    const id = youtubeId(v.url), x = info.get(id), rr = x?.contentDetails.regionRestriction;
    const why = !id ? "no parece un enlace de YouTube" : !x ? "el vídeo no existe o es privado" : !x.status.embeddable ? "su autor no deja incrustarlo" : x.contentDetails.contentRating?.ytRating ? "tiene restricción de edad" : rr?.blocked?.includes("ES") || (rr?.allowed && !rr.allowed.includes("ES")) ? "no se ve en España" : "";
    return why ? [`  ${v.juego} (${v.año}): ${why} → ${v.url}`] : [];
  });
  console.log(`${rows.length - bad.length} enlaces correctos · ${Object.keys(saved).length - rows.length} juegos sin enlace${bad.length ? `\n${bad.length} con problemas:\n${bad.join("\n")}` : ""}`);
  process.exit(bad.length ? 1 : 0);
}

/* ---------- búsqueda ---------- */
if (!onlyRate) {
  await mkdir(new URL(".", CACHE), { recursive: true });
  const todo = games.filter((g) => !found[g.slug] && !saved[g.slug]?.url); let stop = "", n = 0;
  await pooled(todo, 5, async (g) => {
    if (stop) return;
    try {
      const ids = (await yt("search", { part: "id", type: "video", videoEmbeddable: "true", maxResults: "20", q: `${g.name} main theme official soundtrack` })).map((i) => i.id.videoId);
      const v = ids.length ? await yt("videos", { part: "snippet,status,contentDetails,statistics", id: ids.join(",") }) : [];
      found[g.slug] = v.map((x) => ({ id: x.id, t: x.snippet.title, by: x.snippet.channelTitle, d: x.snippet.description.slice(0, 300), len: x.contentDetails.duration, views: +(x.statistics.viewCount ?? 0), ok: x.status.embeddable && x.contentDetails.contentRating?.ytRating !== "ytAgeRestricted", no: x.contentDetails.regionRestriction?.blocked?.includes("ES") || (x.contentDetails.regionRestriction?.allowed && !x.contentDetails.regionRestriction.allowed.includes("ES")) || undefined }));
      n++;
    } catch (e) { stop = `${e.message} — ${e.cause ?? ""}`; }
  });
  await writeFile(CACHE, JSON.stringify(found));
  console.log(`${n} juegos buscados${stop ? ` · se paró: ${stop}` : ""}`);
}

/* ---------- elección: solo vídeos oficiales que se llamen «tema principal» o parecido y sean de ese juego ---------- */
const STOP = new Set(["the", "of", "a", "an", "and", "s"]), ROMAN = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", x: "10", xi: "11", xii: "12", xiii: "13", xv: "15", xvi: "16" };
const words = (s) => s.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, " ").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w && !STOP.has(w)).map((w) => ROMAN[w] ?? w);
const OFFICIAL = / - Topic$|VEVO$|^(Ubisoft Music|SQUARE ENIX MUSIC|Electronic Arts|PlayStation|Xbox|Nintendo of |Bethesda|CD PROJEKT|Cyberpunk 2077|The Witcher|Rockstar Games$|Mass Effect$|Treyarch|Remedy Ent|Warhorse|SEGA|KONAMI|CAPCOM|Bandai Namco|Atlus|FromSoftware|Naughty Dog|Riot|League of Legends|World of Warcraft|Blizzard|Minecraft|Supergiant|C418|Christopher Larkin|Lena Raine|Toby Fox|Mick Gordon|Inon Zur|Bear McCreary|Austin Wintory)/i;
const COVER = /cover|remix|piano|guitar|tribute|karaoke|8.?bit|lo-?fi|slowed|reverb|extended|\bhours?\b|epic version|orchestra(l)? version|metal version|reaction|trailer|teaser|gameplay|tutorial|live|medley|music box|geek music|arrange|behind the scenes|motion picture|series/i;
const FILLER = new Set("original game video videogame soundtrack ost score music official from by vol volume 1 pc deluxe expanded complete edition selections recordings main theme title song track 01 opening titles audio feat".split(" "));
const secs = (d) => { const m = /(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d); return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); };
function rate(g, v) {
  const t = v.t, s = secs(v.len), want = words(g.name), all = words(`${t} ${v.d}`), n = (w) => /^([2-9]|1[0-9])$/.test(w);
  if (!v.ok || v.no || /^(Remstage|Dr\. Hoffman)/.test(v.by) || !OFFICIAL.test(v.by) || COVER.test(`${t} ${v.by} ${v.d.split("\n").slice(0, 5).join(" ")}`) || s < 50 || s > 600) return 0;
  if (!want.every((w) => all.includes(w)) || words(`${t} ${v.d.split("\n").slice(0, 5).join(" ")}`).some((w) => n(w) && !want.includes(w))) return 0;
  // en los «Topic» manda el disco; en el resto, el título: no puede sobrar ningún nombre propio (otra entrega, un personaje…)
  const from = / - Topic$/.test(v.by) ? v.d.split("\n").filter(Boolean)[2] ?? "" : t, own = words(from);
  if (!want.every((w) => own.includes(w)) || own.some((w) => !want.includes(w) && !FILLER.has(w))) return 0;
  const named = /main theme|title theme|main title|theme (song|of|from)|opening title/i.test(t) || words(t).join(" ") === want.join(" ");
  return named ? 10 + Math.log10(v.views + 1) : /\btheme\b|title|overture|prologue|opening/i.test(t) ? 4 + Math.log10(v.views + 1) : 0;
}
let added = 0; const none = [];
for (const g of games) {
  const row = saved[g.slug]; if (row.url || !found[g.slug]) continue;
  const best = found[g.slug].map((v) => ({ v, n: rate(g, v) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)[0]?.v;
  if (!best) { none.push(g.name); continue; }
  row.url = `https://www.youtube.com/watch?v=${best.id}`; row.oficial = true; added++;
  console.log(`${g.name} → ${best.t} (${best.by})`);
}
const rows = Object.entries(saved).sort(([, a], [, b]) => a.año - b.año || a.juego.localeCompare(b.juego));
await writeFile(FILE, JSON.stringify(Object.fromEntries(rows), null, 2) + "\n");
console.log(`\n${added} elegidos solos · ${games.filter((g) => saved[g.slug].url).length} de ${games.length} con vídeo · ${games.filter((g) => !saved[g.slug].url && !found[g.slug]).length} sin buscar`);
if (none.length) console.log(`Sin vídeo oficial claro: ${none.join(", ")}`);
