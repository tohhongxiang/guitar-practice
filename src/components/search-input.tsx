"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { queryWords } from "@/lib/utils";

export function SearchInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (matchMedia("(hover: none), (pointer: coarse)").matches) return;
    input.current?.focus();
    input.current?.select();
  }, []);
  return (
    <div data-slot="search" className="relative">
      <SearchIcon className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2" />
      <input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border pr-8 text-sm [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <button
          type="button"
          data-slot="search-clear"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center transition-colors"
        >
          <XIcon className="size-4" />
        </button>
      )}
    </div>
  );
}

export function Highlight({ text, query }: { text: string; query: string }) {
  const words = queryWords(query);
  if (!words.length) return text;
  const escaped = words.sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text.split(new RegExp(`((?:${escaped.join("|")})+)`, "i")).map((part, i) =>
    i % 2 ? (
      <mark key={i} data-slot="highlight">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}
