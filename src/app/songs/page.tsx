import { Suspense } from "react";
import { SongList } from "./song-list";

export default function SongsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-6 pt-8 pb-10 md:px-10">
      <h1 className="text-4xl font-bold tracking-tight">Songs</h1>
      {/* The list reads the URL, which a prerender does not know, so it renders in the browser. */}
      <Suspense>
        <SongList />
      </Suspense>
    </main>
  );
}
