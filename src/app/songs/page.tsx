import { Suspense, ViewTransition } from "react";
import { SongList } from "./song-list";

export default function SongsPage() {
  return (
    // The list and a song share the top-level page, so the root template does not animate between them.
    <ViewTransition enter="page" exit="page" default="none">
      {/* The whole width scrolls, so the scrollbar is at the edge of the window. */}
      <main data-slot="page" className="min-h-0 flex-1 overflow-y-auto">
        <h1
          data-slot="page-title"
          className="mx-auto w-full max-w-3xl px-6 pt-10 pb-[0.2em] text-3xl font-semibold tracking-tight md:px-10"
        >
          Songs
        </h1>
        {/* The list reads the URL, which a prerender does not know, so it renders in the browser. */}
        <Suspense>
          <SongList />
        </Suspense>
      </main>
    </ViewTransition>
  );
}
