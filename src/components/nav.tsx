"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/chords", label: "Chords" },
  { href: "/scales", label: "Scales" },
  { href: "/finder", label: "Chord finder" },
  { href: "/songs", label: "Songs" },
];

function toggleTheme() {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.theme = dark ? "dark" : "light";
  } catch {}
}

export function Nav() {
  const pathname = usePathname();
  return (
    <header className="shrink-0 border-b">
      <nav className="flex h-14 w-full items-center gap-1 px-4">
        {LINKS.map((l) => {
          const here = pathname === l.href || pathname.startsWith(`${l.href}/`);
          return (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname === l.href ? "page" : here ? "true" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                here && "bg-muted font-medium text-foreground",
              )}
            >
              {l.label}
            </Link>
          );
        })}
        <button
          onClick={toggleTheme}
          aria-label="Switch light or dark mode"
          className="ml-auto rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <MoonIcon className="size-4 dark:hidden" />
          <SunIcon className="hidden size-4 dark:block" />
        </button>
      </nav>
    </header>
  );
}
