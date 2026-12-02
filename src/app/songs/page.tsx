import { Suspense, ViewTransition } from "react";
import { CARDS } from "@/lib/library";
import { SongList } from "./song-list";

export default function SongsPage() {
  return (
    // The list and a song share the top-level page, so the root template does not animate between them.
    <ViewTransition enter="page" exit="page" default="none">
      {/* The whole width scrolls, so the scrollbar is at the edge of the window. */}
      <main data-slot="page" className="min-h-0 flex-1 overflow-y-auto">
        {/* The sticky toolbar paints over what reaches into it: the padding keeps the tails of the title's letters inside the title. */}
        <h1 data-slot="page-title" className="px-(--margin) pt-4 pb-[0.2em] md:pt-8">
          Songs
        </h1>
        {/* The list reads the URL, which a prerender does not know, so it renders in the browser. */}
        <Suspense>
          <SongList songs={CARDS} />
        </Suspense>
      </main>
    </ViewTransition>
  );
}
