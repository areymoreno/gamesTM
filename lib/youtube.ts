/** Identificador de un vídeo a partir de cualquier enlace de YouTube (watch, youtu.be, shorts, embed, music…) o del propio identificador. */
export function youtubeId(url: string | null | undefined): string | null {
  const s = (url ?? "").trim();
  return /^[\w-]{11}$/.test(s) ? s : (/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live|v)\/)([\w-]{11})(?![\w-])/.exec(s)?.[1] ?? null);
}
