"use client";

import { Drawer } from "@base-ui/react/drawer";
import { ChevronLeftIcon, SearchIcon, SearchXIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { memo, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Highlight, SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { byTitle, findSongs, type SongCard, sourceMatches } from "@/lib/song-cards";
import { cn } from "@/lib/utils";

/** The row above a song: a link back to all songs, and a button that opens a drawer to search the songs. Memo: the
 * page renders again at each change of the transport (Play, each beat of the count-in), and this row never changes
 * with it. */
export const SongSearch = memo(function SongSearch({ slug, songs: all }: { slug: string; songs: SongCard[] }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  // The order of the songs index: by title. Only an open drawer lists the songs.
  const songs = open ? findSongs(all, query).sort(byTitle) : [];
  return (
    <div data-slot="song-bar" className="flex items-center justify-between gap-2">
      <Link
        href="/songs"
        data-slot="song-bar-back"
        className="flex items-center gap-1 rounded-md text-sm transition-colors duration-150"
      >
        <ChevronLeftIcon className="size-4" />
        All songs
      </Link>
      <Drawer.Root swipeDirection="left" open={open} onOpenChange={setOpen}>
        <Drawer.Trigger
          render={<Button variant="outline" size="sm" data-slot="song-search-button" className="gap-1.5" />}
        >
          <SearchIcon />
          Search songs
        </Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Backdrop data-slot="drawer-backdrop" />
          <Drawer.Viewport className="fixed inset-0 z-50 flex items-stretch justify-start">
            <Drawer.Popup
              data-slot="drawer"
              className="flex h-full w-80 max-w-[calc(100vw-3rem)] flex-col border-r [transform:translateX(var(--drawer-swipe-movement-x))] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:[transform:translateX(-100%)] data-starting-style:[transform:translateX(-100%)] data-swiping:select-none"
            >
              <Drawer.Content className="flex min-h-0 flex-1 flex-col">
                <div data-slot="drawer-head" className="flex items-center justify-between gap-2">
                  <Drawer.Title>Songs</Drawer.Title>
                  <Drawer.Close render={<Button variant="ghost" size="icon" aria-label="Close" />}>
                    <XIcon />
                  </Drawer.Close>
                </div>
                <div className="px-5 pb-3">
                  <SearchInput label="Search songs" value={query} onChange={setQuery} />
                </div>
                <nav
                  aria-label="Songs"
                  data-slot="song-nav"
                  className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-5 pb-5"
                >
                  {songs.map((s) => (
                    <Link
                      key={s.slug}
                      href={`/songs/${s.slug}`}
                      aria-current={s.slug === slug ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      data-slot="song-nav-link"
                      className={cn("block w-full transition-colors duration-150", s.slug === slug && "font-medium")}
                    >
                      <span className="block">
                        <Highlight text={s.title} query={query} />
                      </span>
                      <span data-slot="song-nav-artist" className="block text-xs">
                        <Highlight text={s.artist} query={query} />
                        {/* The drawer is narrow: the source shows only when the search matches it. */}
                        {s.source && sourceMatches(s, query) && (
                          <>
                            {"\u00a0· "}
                            <Highlight text={s.source} query={query} />
                          </>
                        )}
                      </span>
                    </Link>
                  ))}
                  {!songs.length && (
                    <EmptyState icon={SearchXIcon}>
                      <p className="text-sm">No songs match.</p>
                    </EmptyState>
                  )}
                </nav>
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    </div>
  );
});
