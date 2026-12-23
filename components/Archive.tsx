"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { Game } from "@/lib/normalize";
import { initArchive } from "@/lib/engine";
import { VINYL } from "@/lib/format";
import signDark from "@/assets/areymoreno_b.png";
import signLight from "@/assets/areymoreno_w.png";

const API = process.env.NEXT_PUBLIC_GAMES_API_URL ?? "https://backend.lanzamientosdevideojuegos.es";

/** Firma del autor: la versión blanca en modo oscuro y la negra en modo claro (lo decide `body.light` en el CSS). */
const Sign = ({ id, width }: { id: string; width: number }) => (
  <a className="sign" id={id} href="https://areymoreno.es" target="_blank" rel="noopener" aria-label="areymoreno, developer and designer (opens in a new tab)">
    <Image className="on-dark" src={signLight} width={width} alt="" /><Image className="on-light" src={signDark} width={width} alt="" />
  </a>
);

export default function Archive({ games }: { games: Game[] }) {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!stage.current) return;
    return initArchive(stage.current, games, API);
  }, [games]);

  return (
    <>
      <div id="bgv" aria-hidden="true"><div id="bgv-box" /></div>
      <div ref={stage} />
      <div id="intro" className="on">
        <canvas id="i-wire" />
        <span id="i-label" className="mono" />
        <span id="i-num" />
        <p id="i-line"><span>An <em>unofficial</em> tribute</span><span>to <em>four decades of video games.</em></span></p>
        <button id="i-go" className="mono">Scroll to enter ↓</button>
      </div>
      <nav>
        <span className="logo">GAMEDISC™</span>
        <button className="link" id="n-index">Search...</button>
        <a className="badge" href="https://lanzamientosdevideojuegos.es" target="_blank" rel="noopener" aria-label="lanzamientosdevideojuegos.es (opens in a new tab)">Lanzamientos<span></span> ↗</a>
        <span className="sp" />
        <div className="seg browse" id="modes">
          <button className="on" data-m="wave">Wave</button>
          <button data-m="mural">Mural</button>
          <button data-m="shelf">Shelf</button>
        </div>
        {VINYL && (
          <div className="seg" id="fmt" role="group" aria-label="Format">
            <button data-f="cd">CD</button>
            <button data-f="lp">Vinyl</button>
          </div>
        )}
        <Sign id="n-sign" width={134} />
        <button className="round" id="theme" title="Theme">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
        </button>
      </nav>

      <div id="veil" className="browse" />
      <div id="tl" className="browse" />
      <div id="meta" className="browse" />
      <h1 id="title" className="browse" />
      <p id="desc" className="browse" />
      <div id="arrows" className="browse">
        <button className="sq" id="prev" aria-label="Previous"><svg viewBox="0 0 24 24"><path d="M20 12H4M10 6l-6 6 6 6" /></svg></button>
        <button className="sq" id="next" aria-label="Next"><svg viewBox="0 0 24 24"><path d="M4 12h16M14 6l6 6-6 6" /></svg></button>
      </div>

      <div id="call">
        <div className="dot" />
        <svg viewBox="0 0 80 60"><polyline points="0,60 28,32 74,32" fill="none" stroke="#fff" strokeWidth="1.5" /><rect x="70" y="26" width="12" height="12" fill="#fff" /></svg>
        <div className="box"><span className="hand" id="c1" /><span className="tag" id="c2" /></div>
      </div>

      <button id="back" className="detail"><svg viewBox="0 0 24 24"><path d="M20 12H4M10 6l-6 6 6 6" /></svg>Back</button>
      <div id="more" className="detail mono">Scroll for more ↓</div>

      <div id="sheet">
        <div className="s-top" />
        <div className="s-stop" />
        <section id="s-play">
          <div id="player" className="off">
            <h2 id="p-title" />
            <div id="p-meta" className="mono" />
            <div id="p-kind" className="mono" />
            <div id="p-name" className="mono" />
            <div id="p-sub" className="mono" />
            <canvas id="p-wave" />
            <div className="times mono"><span id="p-t0">0:00</span><span id="p-t1">0:30</span></div>
            <div className="ctrls">
              <button id="p-restart" aria-label="Restart">↺</button>
              <button id="p-play" className="big" aria-label="Play / pause">▶</button>
              <button id="p-stop" aria-label="Stop">■</button>
            </div>
            <a id="p-link" className="mono" target="_blank" rel="noreferrer" hidden>Listen on Apple Music ↗</a>
          </div>
        </section>
        <div id="s-body">
          <section className="s-intro">
            <p id="a-intro" />
            <div id="a-tab" />
            <div id="a-logo" hidden><canvas id="a-img" role="img" /></div>
          </section>
          <h2 id="a-big" />
          <section id="b-game" hidden>
            <div className="s-head"><h3 id="g-head">(Game)</h3><p id="g-text" /></div>
            <div id="g-nums" />
          </section>
          <section id="b-hero" hidden>
            <canvas id="h-img" />
            <div className="cap"><span className="mono">Fig. 1</span><span id="h-cap" /></div>
          </section>
          <section id="b-rel" hidden>
            <div className="cap mono"><span>(Releases)</span><span>First release on each platform</span></div>
            <div id="r-list" />
          </section>
          <section id="b-shots" hidden>
            <div className="pin">
              <h3 id="s-head">(Screenshots)</h3>
              <div id="s-ring" />
              <div id="s-dial" className="mono" />
            </div>
          </section>
          <section id="b-cred" hidden>
            <div className="s-head"><h3 id="c-head">(Credits)</h3><div id="c-list" /></div>
          </section>
          <footer>
            <div className="f-cols">
              <div><h4 className="mono">About</h4><p>A 3D archive of video games from {games[0]?.year} to {games.at(-1)?.year}, in CD cases{VINYL && " or on vinyl"}.</p></div>
              <div><h4 className="mono">Explore</h4><button id="f-stack">Back to the archive</button><button id="f-index">Search</button><button id="f-intro">Replay the intro</button></div>
              <div><h4 className="mono">Rights</h4><p>Unofficial project. Data from IGDB; images from IGDB and SteamGridDB; all works belong to their authors.</p><button id="f-disc">Read the notice</button></div>
              <Sign id="f-sign" width={230} />
            </div>
            <button id="f-top"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>Back to the player</button>
          </footer>
        </div>
      </div>

      <div className="ov" id="ov-index">
        <h2>SEARCH · <span id="ix-n" /> DISCS</h2>
        <input id="ix-q" placeholder="Type a game, or press Enter to search IGDB…" aria-label="Search for a game" autoComplete="off" />
        <div id="ix" />
        <div id="ix-remote" />
      </div>
      <div className="ov" id="ov-disc">
        <h2>NOTICE</h2>
        <p>
          Demo project. Data comes from IGDB through the lanzamientosdevideojuegos.es backend; covers and logos come from SteamGridDB and IGDB and
          belong to their respective authors. Music plays from YouTube videos or, if they fail, 30-second Apple Music previews, and belongs to its composers and labels. Not affiliated with any of the companies mentioned.
        </p>
      </div>
      <button className="link" id="close-ov">Close ✕</button>
    </>
  );
}
