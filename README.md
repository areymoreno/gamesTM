<div align="center">

<a href="https://gamediscs.vercel.app/">
  <img src="app/opengraph-image.jpg" alt="Una fila de estuches de CD de videojuegos en 3D junto al nombre GAMEDISC" width="100%">
</a>

# GAMEDISC™

**Un archivo 3D de videojuegos, en estuches de CD.**

[**Ver la web → gamediscs.vercel.app**](https://gamediscs.vercel.app/)

</div>

Homenaje no oficial a cuatro décadas de videojuegos: 309 títulos, de 1985 a 2026, cada uno con su estuche de CD modelado en 3D, su ficha y su tema musical. Hecho con Next.js, React y three.js. La interfaz está en inglés.

## Qué se puede hacer

- **Recorrer el archivo** en tres vistas: ola (*Wave*), mural (*Mural*) y estante (*Shelf*).
- **Viajar por los años** con la línea de tiempo: se arrastra, o se toca un año para saltar a su primer juego.
- **Abrir un juego** para ver su estuche, su disco, su contraportada y una ficha con descripción y capturas.
- **Escuchar su tema principal** en el reproductor.
- **Buscar** otros juegos en la base de datos.
- **Cambiar** entre modo claro y oscuro.

| Tecla | Acción |
| --- | --- |
| <kbd>←</kbd> <kbd>→</kbd> | Juego anterior o siguiente |
| <kbd>Mayús</kbd> + <kbd>←</kbd> <kbd>→</kbd> | Cambiar de año |
| <kbd>Intro</kbd> | Abrir el juego |
| <kbd>Esc</kbd> | Cerrar o volver |

## Puesta en marcha

Requiere Node.js 20.9 o superior.

```bash
git clone https://github.com/areymoreno/gamesTM.git
cd gamesTM
npm install
npm run dev
```

La web queda en [localhost:3000](http://localhost:3000). No hace falta ninguna clave para arrancarla.

### Variables de entorno

Todas son opcionales y van en un archivo `.env`, que no se sube al repositorio.

| Variable | Para qué sirve |
| --- | --- |
| `STEAMGRIDDB_API_KEY` | Carátulas y logotipos de los juegos añadidos desde el buscador |
| `YOUTUBE_API_KEY` | Buscar temas con `npm run soundtracks`; nunca llega al navegador |
| `GAMES_API_URL` | Otro servidor de datos para las peticiones del servidor |
| `NEXT_PUBLIC_GAMES_API_URL` | Otro servidor de datos para la búsqueda en el navegador |

### Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compilación de producción |
| `npm start` | Sirve la compilación |
| `npm run lint` | Revisa el código con ESLint |
| `npm run soundtracks` | Busca los temas que falten, unas 100 búsquedas al día; no toca los ya escritos |
| `npm run soundtracks -- --check` | Comprueba los enlaces de los temas |

Los dos comandos de `soundtracks` necesitan que exista el archivo `.env`.

## Editar el archivo

Todo el contenido elegido a mano está en `data/`:

| Archivo | Contenido |
| --- | --- |
| `soundtracks.json` | **La lista de juegos.** Solo salen los que están aquí, con el tema de cada uno |
| `art.json` | Carátula y logotipo |
| `shots.json` | Ilustración principal y capturas |
| `discs.json` | Impresión del disco |
| `focus.json` | Encuadre, para que el logotipo no tape las caras |
| `crops.json` | Recorte de las portadas verticales |

Para **añadir un juego**, crea su entrada en `soundtracks.json`. En [JUEGOS-QUE-FALTAN.md](JUEGOS-QUE-FALTAN.md) hay una lista de candidatos.

<details>
<summary><strong>Referencia de los campos</strong></summary>

#### `soundtracks.json`

- `url`: enlace de YouTube del tema. Vacío, se usa la vista previa de 30 segundos de Apple Music.
- `tema` y `compositor`: se leen en el reproductor. Vacíos, salen el título y el canal del vídeo.
- `categoria` (`main-theme`, `representative-theme` o `credits-theme`) y `oficial`: etiqueta que aparece encima del tema.
- `prioridad`: nota interna para organizarse.

#### `art.json`

Relaciona cada juego (*slug*) con las URL de su carátula y su logotipo, elegidas sin marcas de consolas ni tiendas. Para cambiar una, pon otra URL de SteamGridDB. `dark: true` marca los logotipos casi negros.

#### `shots.json`

Usa identificadores de imagen de IGDB: `hero` es la ilustración principal y `shots`, las capturas. La primera captura es la del libreto. Los juegos sin entrada siguen el orden de la base de datos. Al cambiar este archivo, sube el `?v=` de `lib/sheet.ts` para saltar la caché del navegador.

#### `discs.json`

Por defecto, el disco lleva la ilustración centrada. `0` la desplaza a la izquierda, `1` a la derecha y `"flat"` usa una captura a dos tintas.

#### `focus.json`

- `y`: altura de las caras en la ilustración; encuadra la contraportada.
- `x`: desplaza la ilustración en el disco y manda sobre `discs.json`.
- `low: true`: pone el logotipo abajo. Sin entrada, va arriba.

#### `crops.json`

Parte que se aprovecha de la portada: `0` es arriba y `1`, abajo.

</details>

## Estructura del código

| Ruta | Responsabilidad |
| --- | --- |
| `app/` | Página, estilos y metadatos |
| `app/api/cover` | Carátulas de los juegos añadidos desde el buscador |
| `app/api/game/[id]` | Datos de la ficha |
| `app/api/theme` | Tema musical, de YouTube o Apple Music |
| `components/Archive.tsx` | Estructura de la interfaz |
| `lib/engine.ts` | Escena three.js, interfaz e interacción |
| `lib/games.ts` | Carga de los juegos, con caché de un día |
| `lib/cd-real.ts` | Estuche de CD actual |
| `lib/cd.ts` | Estuche fino y piezas comunes |
| `lib/vinyl.ts` | Vinilo, desactivado por ahora |
| `lib/format.ts` | Formato y estuche activos |
| `lib/sheet.ts` | Ficha del juego; oculta los apartados sin datos |
| `lib/text.ts` | Recorte y ajuste de textos |
| `lib/intro.ts` | Entrada animada |
| `lib/liquid.ts` | Efecto de texto que se funde |
| `scripts/soundtracks.mjs` | Búsqueda y comprobación de temas |

<details>
<summary><strong>Notas de desarrollo</strong></summary>

- **Estuche:** el fino se activa con `CASE = "classic"` en `lib/format.ts`, o se compara abriendo `/?case=classic`.
- **Vinilo:** `VINYL = true` en `lib/format.ts` recupera el selector de CD y vinilo.
- **Contraportada:** se pinta en `drawRear` (`lib/engine.ts`) con la ilustración, el logotipo y las capturas del juego abierto.
- **Juegos no encontrados:** los que no están entre los 60 más votados de su año se buscan por nombre. Si alguno no aparece, el servidor avisa en la consola.
- **Entrada animada:** se omite con un enlace directo a un juego o con la opción «reducir movimiento» del sistema.
- **Selección anterior:** `lib/select.ts` elegía los juegos por nota y votos. Ya no se usa.

</details>

## Créditos

- Datos: [lanzamientosdevideojuegos.es](https://lanzamientosdevideojuegos.es), a partir de [IGDB](https://www.igdb.com).
- Carátulas y logotipos: [SteamGridDB](https://www.steamgriddb.com).
- Música: YouTube y Apple Music.
- Diseño y desarrollo: [areymoreno](https://areymoreno.es).

## Aviso legal

GAMEDISC es un proyecto no oficial, sin relación con los estudios, editoras o plataformas que aparecen en él. Los juegos, sus nombres, ilustraciones y música pertenecen a sus respectivos propietarios.
