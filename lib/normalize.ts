import { sentences } from "./text";

export type Game = {
  id: number;
  slug: string;
  title: string;
  year: number;
  dateLabel: string;
  dev: string;
  publisher: string;
  genre: string;
  platform: string;
  platforms: string[];
  desc: string; // resumen para el selector, en frases enteras; el texto completo es `about`, en la ficha
  cover: string | null;
  rating: number | null;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const PLATFORM_PRIORITY = ["PS1", "PS2", "DC", "SAT", "XBOX", "GC", "PC", "N64", "SNES"];

const WEAK_GENRES = new Set(["Puzzle", "Adventure", "Indie", "Arcade", "Point-and-click", "Visual Novel", "Quiz/Trivia"]);
function pickGenre(genres: Raw[] | undefined): string | undefined {
  const names: string[] = (genres ?? []).map((g) => g.name);
  return names.find((n) => !WEAK_GENRES.has(n)) ?? names[0];
}

function cleanPlatform(n?: string): string {
  return (n ?? "—").replace(/\s*\(Microsoft Windows\)/, "");
}

/** Fecha en inglés; el servidor la manda escrita en español. Respeta la precisión que se conozca (día, mes, trimestre o año). */
export function dateLabel(d: Raw): string {
  if (!d?.year) return "";
  if (d.precision === "day" && d.month && d.day) return new Date(Date.UTC(d.year, d.month - 1, d.day)).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" });
  if (d.precision === "month" && d.month) return new Date(Date.UTC(d.year, d.month - 1, 1)).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long" });
  if (d.precision === "quarter" && d.month) return `Q${Math.ceil(d.month / 3)} ${d.year}`;
  return String(d.year);
}

export function normalizeGame(raw: Raw): Game | null {
  const year = raw?.releaseDate?.year;
  if (!raw?.id || !raw?.name || typeof year !== "number") return null;
  const plats: Raw[] = raw.platforms ?? [];
  const best =
    PLATFORM_PRIORITY.map((a) => plats.find((p) => p.abbreviation === a)).find(Boolean) ?? plats[0];
  const cover: string | null = raw.cover?.url
    ? String(raw.cover.url).replace("t_cover_big", "t_cover_big_2x").replace(/^\/\//, "https://")
    : null;
  return {
    id: raw.id,
    slug: raw.slug ?? String(raw.id),
    title: raw.name,
    year,
    dateLabel: dateLabel(raw.releaseDate) || String(year),
    dev: raw.companies?.developers?.[0]?.name ?? raw.companies?.publishers?.[0]?.name ?? "—",
    publisher: raw.companies?.publishers?.[0]?.name ?? "—",
    genre: pickGenre(raw.genres) ?? raw.type ?? "Game",
    platform: cleanPlatform(best?.name),
    platforms: plats.map((p) => cleanPlatform(p.name)).slice(0, 5),
    desc: sentences(raw.summary ?? "", 230, 700),
    cover,
    rating: typeof raw.ratings?.combined === "number" ? Math.round(raw.ratings.combined) : null,
  };
}
