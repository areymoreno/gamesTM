export type SheetImage = { url: string; w: number; h: number };
export type GameSheet = {
  about: string; // descripción completa, con párrafos
  story: string; users: number; hours: number | null; platforms: number; languages: number; modes: string[];
  hero: (SheetImage & { kind: string }) | null; shots: SheetImage[];
  disc: { url: string; x: number; duo: boolean; low: boolean; y: number } | null; // lo que se imprime en el CD: ilustración (x: 0 izquierda, 1 derecha) o, con `duo`, una captura a dos tintas. `low`: logotipo abajo; `y`: altura de las caras (0 arriba, 1 abajo)
  releases: { platform: string; region: string; date: string }[];
  credits: { name: string; role: string }[];
};
