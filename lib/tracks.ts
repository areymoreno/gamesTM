import raw from "../data/soundtracks.json" with { type: "json" };

/** Lista del archivo: qué juegos salen y qué tema suena en cada uno (slug de IGDB → datos). */
export type Track = {
  juego: string; año: number; tema: string | null; compositor: string | null;
  url: string; oficial: boolean | null; categoria: string | null; prioridad: string;
};
export const tracks = raw as Record<string, Track>;

const KINDS: Record<string, string> = { "main-theme": "Main theme", "representative-theme": "Signature track", "credits-theme": "Credits theme" };
/** Nombre visible de la categoría; vacío si no hay o no se conoce. */
export const kindOf = (t: Track) => KINDS[t.categoria ?? ""] ?? "";
