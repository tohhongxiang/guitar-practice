import Link from "next/link";
import { HEIGHT, LABEL, Neck, NoteDot, width } from "@/components/fretboard";
import { SCALES, scalePosition } from "@/lib/music";
import { PAGES } from "@/lib/pages";

// The A minor pentatonic scale in its first position.
const PENTATONIC = scalePosition("A", SCALES.find((s) => s.tonal === "minor pentatonic")!, 0);

export default function HomePage() {
  return (
    <main data-slot="home" className="min-h-0 flex-1 overflow-y-auto">
      {/* More space below than above, so the block sits at the optical centre. */}
      <div data-slot="home-inner" className="mx-auto flex min-h-full flex-col justify-center">
        <h1 data-slot="home-title">THX Guitar Practice</h1>
        {/* The neck of the chord finder, with a scale on it. */}
        <svg
          data-slot="home-neck"
          viewBox={`${LABEL} 0 ${width(12) - LABEL} ${HEIGHT}`}
          aria-label="The A minor pentatonic scale in its first position. The roots are solid."
          role="img"
        >
          {/* No inlay at a fret of the scale: a dot between two notes reads as a stray mark. */}
          <Neck frets={12} bare={PENTATONIC.map((n) => n.fret)} />
          {PENTATONIC.map((n) => (
            <NoteDot key={`${n.string},${n.fret}`} s={n.string} f={n.fret} root={n.root} name={null} />
          ))}
        </svg>
        {/* The neck's own label says it to a screen reader. */}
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
