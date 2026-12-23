# GAMEDISC™

Archivo 3D de videojuegos (Next.js + three.js). Los datos vienen de `https://backend.lanzamientosdevideojuegos.es` (proxy de IGDB).

- `lib/games.ts` — pide al servidor los juegos que figuran en `data/soundtracks.json` y los cachea un día (`use cache`). Los que no están entre los 60 más votados de su año se buscan por nombre; si alguno no aparece, el servidor avisa en la consola.
- `lib/select.ts` — la selección automática anterior (nota + votos). Ya no se usa: ahora manda la lista.
- `data/art.json` — carátula y logotipo de cada juego (slug → URL), elegidos a mano para que no lleven marcas de consolas ni tiendas. Para cambiar uno basta con poner otra URL de SteamGridDB. `dark: true` marca los logotipos casi negros.
- `data/shots.json` — lámina (`hero`) y capturas (`shots`) de los juegos cuya selección automática no quedaba bien, por identificador de imagen de IGDB. La primera captura es la del libreto. Los juegos que no están aquí usan el orden de la base de datos; al cambiarlo, sube el `?v=` de `lib/sheet.ts` para saltar la caché del navegador.
- `data/discs.json` — impresión del CD. Por defecto lleva la ilustración del juego centrada; `0` o `1` la desplaza a la izquierda o a la derecha (para esquivar un título ya dibujado) y `"flat"` usa una captura a dos tintas.
- `data/focus.json` — para que el logo no tape las caras: `y` es la altura de las caras en la ilustración (encuadra la contraportada), `x` desplaza la ilustración en el disco (manda sobre `discs.json`) y `low: true` pone el logo abajo. Los juegos nuevos sin entrada llevan el logo arriba; se puede añadir a mano.
- `data/crops.json` — qué parte se aprovecha de las pocas portadas verticales (0 arriba, 1 abajo).
- `app/api/theme` — tema principal: vídeo de YouTube o, si no hay, vista previa de 30 s de Apple Music.
- `data/soundtracks.json` — **la lista del archivo**: solo salen los juegos que están aquí, cada uno con el vídeo de su tema. Para cambiar el vídeo, pega su enlace de YouTube en `url`; vacío = Apple Music. `tema` y `compositor` se leen en el reproductor (vacíos = título y canal del vídeo); `categoria` (`main-theme`, `representative-theme`, `credits-theme`) y `oficial` salen como etiqueta encima del tema; `prioridad` es una nota para organizarse. `npm run soundtracks -- --check` comprueba los enlaces; `npm run soundtracks` busca los vacíos (unas 100 búsquedas al día, con `YOUTUBE_API_KEY` de `.env`, que nunca llega al navegador) y no toca los ya escritos.
- `JUEGOS-QUE-FALTAN.md` — juegos de la primera selección que no están en la lista.
- `STEAMGRIDDB_API_KEY` en `.env` — solo para los juegos que se añaden desde el buscador.
- `lib/engine.ts` — escena three.js, UI e interacción.
- Variables opcionales: `GAMES_API_URL` (servidor) y `NEXT_PUBLIC_GAMES_API_URL` (búsqueda en el navegador).

```bash
npm run dev
```

## Formatos y ficha

- `lib/cd-real.ts` — estuche de CD grueso, el que se ve ahora: lomo de papel de una pieza (`spinePaper`), paredes ahumadas (atributo `smoke` por vértice) y bandeja negra. El fino de antes sigue en `lib/cd.ts`: se vuelve a él con `CASE = "classic"` en `lib/format.ts`, o se compara abriendo `/?case=classic`.
- `lib/cd.ts` (estuche fino y piezas comunes) y `lib/vinyl.ts` (vinilo): geometría y materiales. La contraportada del CD se pinta en `drawRear` (`lib/engine.ts`) con la ilustración, el logo y las capturas del juego abierto. Ahora solo se ve el CD: con `VINYL = true` en `lib/format.ts` vuelve el selector CD / Vinilo.
- `lib/text.ts` — textos: `sentences` recorta solo en frases enteras (selector) y la descripción completa (`about`) va en la ficha, el libreto y la contraportada, que ajustan la letra para que quepa.
- `lib/intro.ts` — entrada animada; se omite con un enlace directo a un juego o con «reducir movimiento».
- `lib/liquid.ts` — texto que se funde (filtro SVG).
- `lib/sheet.ts` + `app/api/game/[id]` — ficha larga con datos del backend. Los apartados sin datos no se muestran.

## Línea de años

Arrastrarla recorre los años y tocar un año salta a su primer juego; con el teclado, Mayús + ← / →. Funciona igual en Ola, Mural y Estante.
