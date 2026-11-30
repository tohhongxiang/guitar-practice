// The neck of the chord finder: its sizes, and its strings, frets and inlays. The home page of the "paper" design draws it too.
export const FRETS = 15,
  LABEL = 30,
  NUT = LABEL + 48,
  FW = 65,
  TOP = 26,
  SG = 36;
const INLAYS = [3, 5, 7, 9, 15];
/** The y of a string: string 0 is the low E, at the bottom. */
export const y = (s: number) => TOP + (5 - s) * SG;
/** The x of a note on a fret: fret 0 is an open string, left of the nut. */
export const cx = (f: number) => (f === 0 ? LABEL + 24 : NUT + (f - 0.5) * FW);
export const width = (frets = FRETS) => NUT + frets * FW + 12;
export const HEIGHT = y(0) + 40;

/** The neck from the nut to the last fret, with the fret numbers under it. Notes go on top, as children of the same SVG. */
export function Neck({ frets = FRETS }: { frets?: number }) {
  return (
    <>
      {INLAYS.filter((f) => f <= frets).map((f) => (
        <circle
          key={f}
          data-slot="inlay"
          cx={cx(f)}
          cy={(y(2) + y(3)) / 2}
          r={6}
          className="fill-muted-foreground/30"
        />
      ))}
      {frets >= 12 &&
        [y(1) + SG / 2, y(4) - SG / 2].map((cy) => (
          <circle key={cy} data-slot="inlay" cx={cx(12)} cy={cy} r={6} className="fill-muted-foreground/30" />
        ))}
      {Array.from({ length: frets }, (_, i) => (
        <line
          key={i}
          x1={NUT + (i + 1) * FW}
          x2={NUT + (i + 1) * FW}
          y1={y(5)}
          y2={y(0)}
          stroke="var(--string)"
          strokeWidth={1.5}
        />
      ))}
      <line x1={NUT} x2={NUT} y1={y(5) - 1} y2={y(0) + 1} stroke="currentColor" strokeWidth={5} />
      {Array.from({ length: 6 }, (_, s) => (
        <line
          key={s}
          x1={NUT}
          x2={width(frets) - 12}
          y1={y(s)}
          y2={y(s)}
          stroke="var(--string)"
          strokeWidth={2.6 - s * 0.3}
        />
      ))}
      {Array.from({ length: frets + 1 }, (_, f) => (
        <text
          key={f}
          data-slot="fret-number"
          x={cx(f)}
          y={HEIGHT - 8}
          fontSize="14"
          textAnchor="middle"
          className="fill-muted-foreground"
        >
          {f}
        </text>
      ))}
    </>
  );
}
