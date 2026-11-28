"use client";

import Link from "next/link";
import { useState } from "react";
import { SearchInput } from "@/components/search-input";
import { findSongs, tempoRange } from "@/lib/songs";

export default function SongsPage() {
  const [query, setQuery] = useState("");
  const songs = findSongs(query);
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-6 pt-8 pb-10 md:px-10">
      <h1 className="text-4xl font-bold tracking-tight">Songs</h1>
      <SearchInput label="Search by title or artist" value={query} onChange={setQuery} className="mt-6 mb-4" />
      <ul className="divide-y">
        {songs.map((s) => (
          <li key={s.slug}>
            <Link
              href={`/songs/${s.slug}`}
              className="-mx-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-md px-3 py-3 transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span>
                <span className="block font-semibold">{s.title}</span>
                <span className="text-sm text-muted-foreground">
                  {s.artist}
                  {s.source && ` · ${s.source}`}
                </span>
              </span>
              <span className="text-sm text-muted-foreground tabular-nums">
                {tempoRange(s)} · {s.parts[0].bars.length} bars{s.parts.length > 1 && ` · ${s.parts.length} parts`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!songs.length && <p className="py-3 text-muted-foreground">No songs match “{query}”.</p>}
    </main>
  );
}
