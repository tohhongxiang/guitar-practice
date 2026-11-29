"use client";

import { GuitarIcon, MoonIcon, SunIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { SlidingPill } from "@/components/sliding-pill";
import { PAGES } from "@/lib/pages";
import { cn } from "@/lib/utils";

const FOCUS = "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

function toggleTheme() {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.theme = dark ? "dark" : "light";
  } catch {}
}

export function Nav() {
  const pathname = usePathname();
  // A click moves the pill at once, before the page arrives. It counts only until the path changes.
  const [click, setClick] = useState<{ from: string; to: string }>();
  const on = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const target = click?.from === pathname ? click.to : pathname;
  const active = PAGES.find((p) => target === p.href || target.startsWith(`${p.href}/`))?.href;

  return (
    <header data-slot="nav" className="shrink-0 border-b">
      <nav className="flex h-14 w-full items-center gap-0.5 overflow-x-auto px-2 sm:gap-1 sm:px-4">
        <Link
          href="/"
          data-slot="nav-brand"
          aria-current={pathname === "/" ? "page" : undefined}
          onClick={() => setClick({ from: pathname, to: "/" })}
          className={cn("shrink-0 rounded-md p-2 sm:mr-2", FOCUS)}
        >
          <GuitarIcon className="size-4" />
          <span data-slot="nav-wordmark" className="sr-only">
            THX Guitar Practice
          </span>
        </Link>
        <div data-slot="nav-links" className="relative flex items-center gap-0.5 sm:gap-1">
          <SlidingPill active={active} className="rounded-md bg-foreground/8" />
          {PAGES.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              data-slot="nav-link"
              aria-current={pathname === p.href ? "page" : on(p.href) ? "true" : undefined}
              data-active={active === p.href || undefined}
              onClick={() => setClick({ from: pathname, to: p.href })}
              className={cn(
                "relative flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground sm:px-3",
                FOCUS,
                active === p.href && "text-foreground",
              )}
            >
              <p.icon className="size-4 max-sm:hidden" />
              {p.label}
            </Link>
          ))}
        </div>
        <button
          onClick={toggleTheme}
          data-slot="theme-toggle"
          aria-label="Switch light or dark mode"
          className={cn(
            "ml-auto shrink-0 rounded-md p-2 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground",
            FOCUS,
          )}
        >
          <MoonIcon className="size-4 dark:hidden" />
          <SunIcon className="hidden size-4 dark:block" />
        </button>
      </nav>
    </header>
  );
}
