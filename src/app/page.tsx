import Link from "next/link";
import { HEIGHT, LABEL, Neck, NoteDot, width } from "@/components/fretboard";
import { SCALES, scalePosition } from "@/lib/music";
import { PAGES } from "@/lib/pages";

const PENTATONIC = scalePosition("A", SCALES.find((s) => s.tonal === "minor pentatonic")!, 0);

export default function HomePage() {
  return (
    <main data-slot="home" className="min-h-0 flex-1 overflow-y-auto">
      <div data-slot="home-inner" className="mx-auto flex min-h-full flex-col justify-center">
        <h1 data-slot="home-title">THX Guitar Practice</h1>
        <svg
          data-slot="home-neck"
          viewBox={`${LABEL} 0 ${width(12) - LABEL} ${HEIGHT}`}
          aria-label="The A minor pentatonic scale in its first position. The roots are solid."
          role="img"
        >
          <Neck frets={12} bare={PENTATONIC.map((n) => n.fret)} />
          {PENTATONIC.map((n) => (
            <NoteDot key={`${n.string},${n.fret}`} s={n.string} f={n.fret} root={n.root} name={null} />
          ))}
        </svg>
        <p data-slot="home-neck-caption" aria-hidden>
          A minor pentatonic, 5th position
        </p>
        <ul data-slot="home-links">
          {PAGES.map((p, i) => (
            <li key={p.href} className="motion-safe:animate-rise" style={{ animationDelay: `${60 + i * 45}ms` }}>
              <Link href={p.href} data-slot="home-link">
                <span data-slot="home-link-label">{p.label}</span>
                <span data-slot="home-link-blurb">{p.blurb}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
