"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { SearchInput } from "@/components/search-input";
import { findSongs } from "@/lib/songs";
import { cn } from "@/lib/utils";

export function SongSidebar() {
  const { slug } = useParams<{ slug: string }>();
  const [query, setQuery] = useState("");
  const songs = findSongs(query);
  return (
    <aside className="border-b p-5 md:w-64 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0">
      <nav aria-label="Songs" className="space-y-1">
        <Link href="/songs" className="block px-2 pb-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          Songs
        </Link>
        <SearchInput label="Search songs" value={query} onChange={setQuery} className="mb-2" />
        {songs.map((s) => (
          <Link
            key={s.slug}
            href={`/songs/${s.slug}`}
            aria-current={s.slug === slug ? "page" : undefined}
            className={cn(
              "block w-full rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              s.slug === slug && "bg-muted font-semibold",
            )}
          >
            {s.title}
          </Link>
        ))}
        {!songs.length && <p className="px-2 py-1.5 text-sm text-muted-foreground">No songs match.</p>}
      </nav>
    </aside>
  );
}
