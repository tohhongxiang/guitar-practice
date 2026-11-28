import { ArrowRightIcon, GuitarIcon } from "lucide-react";
import Link from "next/link";
import { PAGES } from "@/lib/pages";

export default function HomePage() {
  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      {/* More space below than above, so the block sits at the optical centre. */}
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-6 pt-10 pb-24">
        <h1 className="sr-only">THX Guitar Practice</h1>
        <GuitarIcon aria-hidden className="mx-auto size-16 stroke-[1.25] motion-safe:animate-rise" />
        <ul className="mt-8">
          {PAGES.map((p, i) => (
            <li key={p.href} className="motion-safe:animate-rise" style={{ animationDelay: `${60 + i * 45}ms` }}>
              <Link
                href={p.href}
                className="group -mx-4 flex items-center gap-4 rounded-xl px-4 py-4 transition-colors duration-150 hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <p.icon className="size-5 text-muted-foreground transition-colors duration-150 group-hover:text-foreground" />
                <span className="text-xl font-medium tracking-tight text-muted-foreground transition-colors duration-150 group-hover:text-foreground">
                  {p.label}
                </span>
                <ArrowRightIcon className="ml-auto size-4 text-muted-foreground transition-[translate,color] duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
