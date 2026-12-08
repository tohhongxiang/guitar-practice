"use client";

import { GuitarIcon, MoonIcon, SunIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { SlidingPill } from "@/components/sliding-pill";
import { PAGES } from "@/lib/pages";
import "@/lib/touch-clicks";

function toggleTheme() {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.theme = dark ? "dark" : "light";
  } catch {}
}

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const load = (e: React.SyntheticEvent) => {
    const href = (e.target as Element).closest("a")?.getAttribute("href");
    if (href) router.prefetch(href);
  };
  const [click, setClick] = useState<{ from: string; to: string }>();
  const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
  const target = click?.from === pathname ? click.to : pathname;
  const active = PAGES.find((p) => under(target, p.href))?.href;

  return (
    <header data-slot="nav" className="shrink-0">
      <nav className="flex items-center" onPointerOver={load} onFocus={load}>
        <Link
          href="/"
          prefetch={false}
          data-slot="nav-brand"
          aria-current={pathname === "/" ? "page" : undefined}
          onClick={() => setClick({ from: pathname, to: "/" })}
          className="shrink-0"
        >
          <GuitarIcon />
          <span data-slot="nav-wordmark" className={pathname === "/" ? "sr-only" : "max-md:sr-only"}>
            THX Guitar Practice
          </span>
        </Link>
        <div data-slot="nav-links" className="relative flex items-center">
          <SlidingPill active={active} />
          {PAGES.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              prefetch={false}
              data-slot="nav-link"
              aria-label={p.short && p.label}
              aria-current={pathname === p.href ? "page" : under(pathname, p.href) ? "true" : undefined}
              data-active={active === p.href || undefined}
              onClick={() => setClick({ from: pathname, to: p.href })}
              className="relative flex shrink-0 items-center transition-colors duration-150"
            >
              {p.short ?? p.label}
            </Link>
          ))}
        </div>
        <button
          onClick={toggleTheme}
          data-slot="theme-toggle"
          aria-label="Switch light or dark mode"
          className="shrink-0 transition-colors duration-150"
        >
          <MoonIcon className="dark:hidden" />
          <SunIcon className="hidden dark:block" />
        </button>
      </nav>
    </header>
  );
}
