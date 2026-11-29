"use client";

import { Drawer } from "@base-ui/react/drawer";
import { ChevronLeftIcon, SearchIcon, SearchXIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { findSongs } from "@/lib/songs";
import { cn } from "@/lib/utils";

/** The row above a song: a link back to all songs, and a button that opens a drawer to search the songs. */
export function SongSearch({ slug }: { slug: string }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  // The order of the songs index: by title.
  const songs = findSongs(query).sort((a, b) => a.title.localeCompare(b.title));
  return (
    <div data-slot="song-bar" className="-mx-2 mb-4 flex items-center justify-between gap-2">
      <Link
        href="/songs"
        data-slot="song-bar-back"
        className="flex items-center gap-1 rounded-md py-1.5 pr-2.5 pl-1.5 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <ChevronLeftIcon className="size-4" />
        All songs
      </Link>
      <Drawer.Root swipeDirection="left" open={open} onOpenChange={setOpen}>
        <Drawer.Trigger
          render={
            <Button
              variant="outline"
              size="sm"
              data-slot="song-search-button"
              className="gap-1.5 font-normal text-muted-foreground"
            />
          }
        >
          <SearchIcon />
          Search songs
        </Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Backdrop
            data-slot="drawer-backdrop"
            className="fixed inset-0 z-40 bg-black/30 opacity-[calc(1-var(--drawer-swipe-progress))] transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0 dark:bg-black/60"
          />
          <Drawer.Viewport className="fixed inset-0 z-50 flex items-stretch justify-start">
            <Drawer.Popup
              data-slot="drawer"
              className="flex h-full w-80 max-w-[calc(100vw-3rem)] flex-col border-r bg-background text-foreground shadow-xl outline-none [transform:translateX(var(--drawer-swipe-movement-x))] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:[transform:translateX(-100%)] data-starting-style:[transform:translateX(-100%)] data-swiping:select-none"
            >
              <Drawer.Content className="flex min-h-0 flex-1 flex-col">
                <div data-slot="drawer-head" className="flex items-center justify-between gap-2 px-5 pt-4 pb-3">
                  <Drawer.Title className="text-base font-semibold">Songs</Drawer.Title>
                  <Drawer.Close
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Close"
                        className="text-muted-foreground hover:text-foreground"
                      />
                    }
                  >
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
                      className={cn(
                        "block w-full rounded-md px-2 py-1.5 text-sm transition-colors duration-150 hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                        s.slug === slug && "bg-muted font-medium hover:bg-muted",
                      )}
                    >
                      <span className="block">{s.title}</span>
                      <span data-slot="song-nav-artist" className="block text-xs text-muted-foreground">
                        {s.artist}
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
}
