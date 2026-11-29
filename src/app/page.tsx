import { ArrowRightIcon, GuitarIcon } from "lucide-react";
import Link from "next/link";
import { cx, HEIGHT, LABEL, Neck, width, y } from "@/components/fretboard";
import { PAGES } from "@/lib/pages";

// The A minor pentatonic scale in its first position, as [string, fret]; string 0 is the low E. The roots are A.
const PENTATONIC = [0, 1, 2, 3, 4, 5].flatMap((s) => [
  [s, 5],
  [s, s === 0 || s === 4 || s === 5 ? 8 : 7],
]);
const ROOT = new Set(["0,5", "2,7", "5,5"]);

export default function HomePage() {
  return (
    <main data-slot="home" className="min-h-0 flex-1 overflow-y-auto">
      {/* More space below than above, so the block sits at the optical centre. */}
      <div
        data-slot="home-inner"
        className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-6 pt-10 pb-24"
      >
        <h1 data-slot="home-title" className="sr-only">
          THX Guitar Practice
        </h1>
        <GuitarIcon
          aria-hidden
          data-slot="home-mark"
          className="mx-auto size-16 stroke-[1.25] motion-safe:animate-rise"
        />
        {/* data-opt: hidden unless a design shows it. */}
        <p data-slot="home-tagline" data-opt>
          Chords, scales, a chord finder and songs to play along with.
        </p>
        {/* data-only: the neck of the chord finder, with a scale on it, in the "paper" design. */}
        <svg
          data-slot="home-neck"
          data-only="paper"
          viewBox={`${LABEL} 0 ${width(12) - LABEL} ${HEIGHT}`}
          aria-label="The A minor pentatonic scale in its first position. The roots are solid."
          role="img"
        >
          <Neck frets={12} />
          {PENTATONIC.map(([s, f]) => (
            <circle
              key={`${s},${f}`}
              data-root={ROOT.has(`${s},${f}`) || undefined}
              cx={cx(f)}
              cy={y(s)}
              r={12}
              strokeWidth={2}
              className={ROOT.has(`${s},${f}`) ? "fill-foreground stroke-foreground" : "fill-card stroke-foreground"}
            />
          ))}
        </svg>
        <ul data-slot="home-links" className="mt-8">
          {PAGES.map((p, i) => (
            <li key={p.href} className="motion-safe:animate-rise" style={{ animationDelay: `${60 + i * 45}ms` }}>
              <Link
                href={p.href}
                data-slot="home-link"
                className="group -mx-4 flex items-center gap-4 rounded-xl px-4 py-4 transition-colors duration-150 hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <p.icon className="size-5 text-muted-foreground transition-colors duration-150 group-hover:text-foreground" />
                <span
                  data-slot="home-link-label"
                  className="text-xl font-medium tracking-tight text-muted-foreground transition-colors duration-150 group-hover:text-foreground"
                >
                  {p.label}
                </span>
                <span data-slot="home-link-blurb" data-opt>
                  {p.blurb}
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
