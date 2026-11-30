import { type Position, STRING_NAMES } from "@/lib/music";

const X0 = 36,
  Y0 = 30,
  SX = 18,
  SY = 24,
  FRETS = 5;
const sx = (s: number) => X0 + s * SX;
const fy = (f: number) => Y0 + (f - 0.5) * SY;
const fingerColor = (finger: number) => (finger >= 1 && finger <= 4 ? `var(--finger-${finger})` : "currentColor");

const FINGERS = ["Index", "Middle", "Ring", "Pinky"];

export function ChordDiagram({ position }: { position: Position }) {
  const { frets, fingers, barres, baseFret } = position;
  return (
    <svg viewBox="0 0 150 172" data-slot="chord-diagram" className="w-[9.5rem]" aria-hidden>
      {baseFret > 1 && (
        <text x={X0 - 10} y={fy(1) + 4} fontSize="11" fontWeight="600" textAnchor="end" fill="currentColor">
          {baseFret}fr
        </text>
      )}
      {Array.from({ length: FRETS + 1 }, (_, i) => (
        <line
          key={i}
          x1={sx(0)}
          x2={sx(5)}
          y1={Y0 + i * SY}
          y2={Y0 + i * SY}
          stroke={i === 0 && baseFret === 1 ? "currentColor" : "var(--string)"}
          strokeWidth={i === 0 && baseFret === 1 ? 4 : 1.25}
          strokeLinecap="round"
        />
      ))}
      {frets.map((_, s) => (
        <line
          key={s}
          x1={sx(s)}
          x2={sx(s)}
          y1={Y0}
          y2={Y0 + FRETS * SY}
          stroke="var(--string)"
          strokeWidth={1.9 - s * 0.18}
        />
      ))}
      {frets.map((f, s) =>
        f < 0 ? (
          <path
            key={s}
            d={`M${sx(s) - 4} ${Y0 - 16}l8 8m0 -8l-8 8`}
            stroke="currentColor"
            strokeWidth={1.5}
            className="opacity-60"
          />
        ) : f === 0 ? (
          <circle key={s} cx={sx(s)} cy={Y0 - 12} r={4} fill="none" stroke="currentColor" strokeWidth={1.5} />
        ) : null,
      )}
      {barres.map((b) => {
        // Only strings held by the barring finger; the db leaves a few barred notes with finger 0.
        const finger = fingers[frets.indexOf(b)];
        const strings = frets.flatMap((f, s) => (f === b && (fingers[s] === finger || !fingers[s]) ? [s] : []));
        const first = strings[0];
        const last = strings[strings.length - 1];
        return (
          <g key={b}>
            <rect
              x={sx(first) - 8}
              y={fy(b) - 8}
              width={sx(last) - sx(first) + 16}
              height={16}
              rx={8}
              fill={fingerColor(finger)}
            />
            {finger > 0 && (
              <text
                x={(sx(first) + sx(last)) / 2}
                y={fy(b) + 3.8}
                fontSize="11"
                fontWeight="700"
                textAnchor="middle"
                fill="white"
              >
                {finger}
              </text>
            )}
          </g>
        );
      })}
      {frets.map((f, s) =>
        // The bar above already shows a barred string.
        f > 0 && !(barres.includes(f) && (fingers[s] === fingers[frets.indexOf(f)] || !fingers[s])) ? (
          <g key={s}>
            <circle
              cx={sx(s)}
              cy={fy(f)}
              r={8}
              fill={fingerColor(fingers[s] || (barres.includes(f) ? fingers[frets.indexOf(f)] : 0))}
            />
            {fingers[s] > 0 && (
              <text x={sx(s)} y={fy(f) + 3.8} fontSize="11" fontWeight="700" textAnchor="middle" fill="white">
                {fingers[s]}
              </text>
            )}
          </g>
        ) : null,
      )}
      {STRING_NAMES.map((n, s) => (
        <text
          key={s}
          x={sx(s)}
          y={Y0 + FRETS * SY + 16}
          fontSize="10"
          textAnchor="middle"
          data-slot="string-name"
          className="fill-muted-foreground"
        >
          {n.toUpperCase()}
        </text>
      ))}
    </svg>
  );
}

export function FingerLegend() {
  return (
    <ul
      data-slot="finger-legend"
      className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"
      aria-label="Finger colours"
    >
      {FINGERS.map((name, i) => (
        <li key={name} className="flex items-center gap-1.5">
          <span
            className="grid size-5 place-items-center rounded-full text-[11px] font-bold text-white"
            style={{ background: `var(--finger-${i + 1})` }}
          >
            {i + 1}
          </span>
          {name}
        </li>
      ))}
    </ul>
  );
}
