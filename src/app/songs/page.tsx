import { Suspense } from "react";
import { PageTransition } from "@/components/page-transition";
import { CARDS } from "@/lib/library";
import { SongList } from "./song-list";

export default function SongsPage() {
  return (
    <PageTransition>
      <main data-slot="page" className="min-h-0 flex-1 overflow-y-auto">
        <h1 data-slot="page-title" className="px-(--margin) pt-4 pb-[0.2em] md:pt-8">
          Songs
        </h1>
        <Suspense>
          <SongList songs={CARDS} />
        </Suspense>
      </main>
    </PageTransition>
  );
}
