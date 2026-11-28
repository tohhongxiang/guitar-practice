"use client";

import { PanelLeftIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, ViewTransition } from "react";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { findSongs } from "@/lib/songs";
import { cn } from "@/lib/utils";

/** The song list next to a song. It shows nothing on the page that lists the songs. */
export function SongSidebar() {
  const { slug } = useParams<{ slug?: string }>();
  const [query, setQuery] = useState("");
  // null follows the screen: open from md up, closed on a phone.
  const [open, setOpen] = useState<boolean | null>(null);
  if (!slug) return null;
  const songs = findSongs(query);
  return (
    // The list enters and exits with the song list page. From song to song it stays as it is.
    <ViewTransition enter="page" exit="page" default="none">
      <aside
        className={cn(
          "flex shrink-0 flex-col border-b md:border-r md:border-b-0",
          // An open list covers the song on a phone.
          open && "max-md:absolute max-md:inset-0 max-md:z-20 max-md:bg-background",
          open === false ? "md:w-14" : "md:w-64",
        )}
      >
        <nav
          id="song-list"
          aria-label="Songs"
          className={cn(
            "min-h-0 flex-1 space-y-1 overflow-y-auto p-5 pb-2",
            open === null ? "max-md:hidden" : !open && "hidden",
          )}
        >
          <SearchInput label="Search songs" value={query} onChange={setQuery} className="mb-2" />
          {songs.map((s) => (
            <Link
              key={s.slug}
              href={`/songs/${s.slug}`}
              aria-current={s.slug === slug ? "page" : undefined}
              // A chosen song closes the list on a phone and leaves it open on a wide screen.
              onClick={() => setOpen(null)}
              className={cn(
                "block w-full rounded-md px-2 py-1.5 text-sm transition-colors duration-150 hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                s.slug === slug && "bg-muted font-medium hover:bg-muted",
              )}
            >
              {s.title}
            </Link>
          ))}
          {!songs.length && <p className="px-2 py-1.5 text-sm text-muted-foreground">No songs match.</p>}
        </nav>
        {/* The link back to all songs at the left, the button that hides the list at the right. */}
        <div className="mt-auto flex items-center justify-between gap-1 p-2.5">
          <Link
            href="/songs"
            className={cn(
              "rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              open === false && "md:hidden",
            )}
          >
            Songs
          </Link>
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label="Show or hide the song list"
            aria-expanded={open ?? undefined}
            aria-controls="song-list"
            className="text-muted-foreground hover:text-foreground"
            onClick={() => setOpen(!(open ?? window.matchMedia("(min-width: 48rem)").matches))}
          >
            <PanelLeftIcon />
          </Button>
        </div>
      </aside>
    </ViewTransition>
  );
}
