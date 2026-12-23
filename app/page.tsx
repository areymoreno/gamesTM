import { Suspense } from "react";
import Archive from "@/components/Archive";
import { getArchiveGames } from "@/lib/games";

async function Loader() {
  let games;
  try {
    games = await getArchiveGames();
  } catch {
    return <div className="boot">Could not reach the game database. Reload in a few seconds.</div>;
  }
  return <Archive games={games} />;
}

export default function Home() {
  return (
    <Suspense fallback={<div className="boot">Modelling cases…</div>}>
      <Loader />
    </Suspense>
  );
}
